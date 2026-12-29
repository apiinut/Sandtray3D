import { useCallback, useEffect, useRef, useState } from 'react';
import type { DirtyRegion } from '../utils/heightmap';
import {
  encodeHeightmapB64,
  encodeSparseWater,
  encodeTerrainPatchB64,
  generateHostToken,
  generateRoomCode,
  resolveLiveEndpoints,
  type LiveCameraState,
  type LiveCursorState,
  type LiveDragPreview,
  type LiveFullStateMessage,
  type LiveIncomingMessage,
  type LiveVoiceSignalMessage,
} from '../utils/liveCodec';
import type { PlacedObject, SandThemeId, TrayShapeId } from '../types/sandtray';

export type LiveRole = 'none' | 'host' | 'viewer';
export type LiveConnectionStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'error';

export interface HostSceneGetterResult {
  heightmap: Float32Array;
  waterMap: Float32Array;
  objects: PlacedObject[];
  sandTheme: SandThemeId;
  trayShape: TrayShapeId;
  trayColor: string;
  trayInnerColor: string;
  trayFloorColor: string;
  camera?: LiveCameraState;
}

export interface LiveViewerCallbacks {
  onFullState: (msg: LiveFullStateMessage) => void;
  onTerrainPatch: (
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    heightsB64: string
  ) => void;
  onObjects: (objects: PlacedObject[], dragPreview: LiveDragPreview | null) => void;
  onWater: (wetCells: number[]) => void;
  onStyle: (style: {
    sandTheme: SandThemeId;
    trayShape: TrayShapeId;
    trayColor: string;
    trayInnerColor: string;
    trayFloorColor: string;
  }) => void;
  onCamera: (cam: LiveCameraState) => void;
  onCursor: (cursor: LiveCursorState) => void;
  onRoomClosed: () => void;
  onRoomNotFound: () => void;
  onNotConfigured: () => void;
}

const HOST_SESSION_STORAGE_KEY = 'sandtray3d:live_host:v1';

export function useLiveSession(
  getHostScene: () => HostSceneGetterResult,
  viewerCallbacks: LiveViewerCallbacks
) {
  const [role, setRole] = useState<LiveRole>('none');
  const [roomCode, setRoomCode] = useState<string>('');
  const [status, setStatus] = useState<LiveConnectionStatus>('idle');
  const [viewerCount, setViewerCount] = useState<number>(0);
  const [hostOnline, setHostOnline] = useState<boolean>(false);

  const wsRef = useRef<WebSocket | null>(null);
  const roleRef = useRef<LiveRole>('none');
  const roomCodeRef = useRef<string>('');
  const hostTokenRef = useRef<string>('');
  const connectSeqRef = useRef<number>(0);
  const reconnectTimerRef = useRef<number | null>(null);
  const pingTimerRef = useRef<number | null>(null);
  const snapshotFlushTimerRef = useRef<number | null>(null);
  const initialStateTimerRef = useRef<number | null>(null);
  const intentionalCloseRef = useRef<boolean>(false);

  // Throttling buffers for smooth ~22-25 FPS real-time streaming
  const pendingDirtyRef = useRef<DirtyRegion | null>(null);
  const terrainTimerRef = useRef<number | null>(null);
  const objectsTimerRef = useRef<number | null>(null);
  const pendingObjectsRef = useRef<{
    objects: PlacedObject[];
    dragPreview: LiveDragPreview | null;
  } | null>(null);
  const cameraTimerRef = useRef<number | null>(null);
  const pendingCameraRef = useRef<LiveCameraState | null>(null);
  const cursorTimerRef = useRef<number | null>(null);
  const pendingCursorRef = useRef<LiveCursorState | null>(null);

  const getHostSceneRef = useRef(getHostScene);
  getHostSceneRef.current = getHostScene;
  const callbacksRef = useRef(viewerCallbacks);
  callbacksRef.current = viewerCallbacks;
  const voiceSignalHandlerRef = useRef<((msg: LiveVoiceSignalMessage) => void) | null>(null);

  const registerVoiceSignalHandler = useCallback(
    (handler: ((msg: LiveVoiceSignalMessage) => void) | null) => {
      voiceSignalHandlerRef.current = handler;
    },
    []
  );

  const clearTimers = useCallback(() => {
    for (const ref of [
      reconnectTimerRef,
      pingTimerRef,
      snapshotFlushTimerRef,
      initialStateTimerRef,
      terrainTimerRef,
      objectsTimerRef,
      cameraTimerRef,
      cursorTimerRef,
    ]) {
      if (ref.current !== null) {
        window.clearTimeout(ref.current);
        window.clearInterval(ref.current);
        ref.current = null;
      }
    }
    pendingDirtyRef.current = null;
    pendingObjectsRef.current = null;
    pendingCameraRef.current = null;
    pendingCursorRef.current = null;
  }, []);

  const sendRaw = useCallback((payload: unknown) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    try {
      ws.send(JSON.stringify(payload));
    } catch {
      // ignore send errors on closing socket
    }
  }, []);

  const sendFullStateNow = useCallback(() => {
    if (roleRef.current !== 'host') return;
    const s = getHostSceneRef.current();
    const msg: LiveFullStateMessage = {
      type: 'full_state',
      sandTheme: s.sandTheme,
      trayShape: s.trayShape,
      trayColor: s.trayColor,
      trayInnerColor: s.trayInnerColor,
      trayFloorColor: s.trayFloorColor,
      heightmapB64: encodeHeightmapB64(s.heightmap),
      wetCells: encodeSparseWater(s.waterMap),
      objects: s.objects,
      camera: s.camera,
    };
    sendRaw(msg);
  }, [sendRaw]);

  const schedulePersistedSnapshot = useCallback(() => {
    if (roleRef.current !== 'host') return;
    if (snapshotFlushTimerRef.current !== null) {
      window.clearTimeout(snapshotFlushTimerRef.current);
    }
    snapshotFlushTimerRef.current = window.setTimeout(() => {
      snapshotFlushTimerRef.current = null;
      sendFullStateNow();
    }, 2500);
  }, [sendFullStateNow]);

  const connectSocket = useCallback(
    (targetRole: 'host' | 'viewer', code: string, token?: string, attempt = 0) => {
      const seq = ++connectSeqRef.current;

      if (wsRef.current) {
        try {
          wsRef.current.onclose = null;
          wsRef.current.close();
        } catch {
          // ignore
        }
        wsRef.current = null;
      }

      intentionalCloseRef.current = false;
      setStatus(attempt === 0 ? 'connecting' : 'reconnecting');

      const { wsUrl, infoUrl } = resolveLiveEndpoints(code, targetRole, token);

      const isStale = () =>
        connectSeqRef.current !== seq ||
        intentionalCloseRef.current ||
        roleRef.current !== targetRole ||
        roomCodeRef.current !== code;

      const openWs = () => {
        if (isStale()) return;

        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          if (isStale()) {
            try {
              ws.onclose = null;
              ws.close();
            } catch {
              // ignore
            }
            return;
          }
          setStatus('connected');
          if (targetRole === 'host') {
            setHostOnline(true);
            sendFullStateNow();
          } else {
            // Server pushes persisted snapshot on connect; only request if it hasn't arrived shortly
            if (initialStateTimerRef.current !== null) {
              window.clearTimeout(initialStateTimerRef.current);
            }
            initialStateTimerRef.current = window.setTimeout(() => {
              initialStateTimerRef.current = null;
              if (!isStale()) {
                sendRaw({ type: 'request_full_state' });
              }
            }, 600);
          }

          if (pingTimerRef.current !== null) window.clearInterval(pingTimerRef.current);
          pingTimerRef.current = window.setInterval(() => {
            sendRaw({ type: 'ping' });
          }, 25000);
        };

        ws.onmessage = (ev) => {
          if (typeof ev.data !== 'string') return;
          let msg: LiveIncomingMessage;
          try {
            msg = JSON.parse(ev.data) as LiveIncomingMessage;
          } catch {
            return;
          }

          if (msg.type === 'room_status') {
            setViewerCount(msg.viewerCount);
            setHostOnline(msg.hostOnline);
            return;
          }

          if (
            msg.type === 'welcome' ||
            msg.type === 'voice_join' ||
            msg.type === 'voice_leave' ||
            msg.type === 'voice_audio' ||
            msg.type === 'rtc_offer' ||
            msg.type === 'rtc_answer' ||
            msg.type === 'rtc_ice'
          ) {
            voiceSignalHandlerRef.current?.(msg);
            return;
          }

          if (targetRole === 'host') {
            if (msg.type === 'request_full_state') {
              sendFullStateNow();
            }
            return;
          }

          // Viewer message handlers
          switch (msg.type) {
            case 'full_state':
              if (initialStateTimerRef.current !== null) {
                window.clearTimeout(initialStateTimerRef.current);
                initialStateTimerRef.current = null;
              }
              callbacksRef.current.onFullState(msg);
              break;
            case 'terrain_patch':
              callbacksRef.current.onTerrainPatch(
                msg.minX,
                msg.maxX,
                msg.minZ,
                msg.maxZ,
                msg.heightsB64
              );
              break;
            case 'objects':
              callbacksRef.current.onObjects(msg.objects, msg.dragPreview);
              break;
            case 'water':
              callbacksRef.current.onWater(msg.wetCells);
              break;
            case 'style':
              callbacksRef.current.onStyle(msg);
              break;
            case 'camera':
              callbacksRef.current.onCamera({ pos: msg.pos, target: msg.target });
              break;
            case 'cursor':
              callbacksRef.current.onCursor(msg.cursor);
              break;
            case 'room_closed':
              intentionalCloseRef.current = true;
              callbacksRef.current.onRoomClosed();
              break;
          }
        };

        ws.onclose = () => {
          if (pingTimerRef.current !== null) {
            window.clearInterval(pingTimerRef.current);
            pingTimerRef.current = null;
          }
          if (initialStateTimerRef.current !== null) {
            window.clearTimeout(initialStateTimerRef.current);
            initialStateTimerRef.current = null;
          }
          if (isStale()) {
            return;
          }
          const delay = Math.min(6000, 800 * Math.pow(1.6, Math.min(attempt, 5)));
          setStatus('reconnecting');
          reconnectTimerRef.current = window.setTimeout(() => {
            if (!isStale()) {
              connectSocket(targetRole, code, token, attempt + 1);
            }
          }, delay);
        };

        ws.onerror = () => {
          // onclose handles retry or error reporting
        };
      };

      // Pre-check endpoint availability / room existence on first attempt for clear user feedback
      if (attempt === 0) {
        fetch(infoUrl)
          .then(async (res) => {
            if (isStale()) return;
            if (res.status === 503) {
              intentionalCloseRef.current = true;
              setStatus('error');
              setRole('none');
              roleRef.current = 'none';
              callbacksRef.current.onNotConfigured();
              return;
            }
            if (targetRole === 'viewer' && res.ok) {
              const info = (await res.json().catch(() => null)) as { exists?: boolean } | null;
              if (isStale()) return;
              if (info && info.exists === false) {
                intentionalCloseRef.current = true;
                setStatus('error');
                setRole('none');
                roleRef.current = 'none';
                callbacksRef.current.onRoomNotFound();
                return;
              }
            }
            openWs();
          })
          .catch(() => {
            if (!isStale()) {
              openWs();
            }
          });
      } else {
        openWs();
      }
    },
    [sendFullStateNow, sendRaw]
  );

  const startHosting = useCallback(() => {
    clearTimers();
    let code = generateRoomCode();
    let token = generateHostToken();
    try {
      const savedRaw = window.sessionStorage.getItem(HOST_SESSION_STORAGE_KEY);
      if (savedRaw) {
        const saved = JSON.parse(savedRaw) as { code?: string; token?: string };
        if (saved.code && /^\d{6}$/.test(saved.code) && saved.token && saved.token.length >= 16) {
          code = saved.code;
          token = saved.token;
        }
      }
      window.sessionStorage.setItem(HOST_SESSION_STORAGE_KEY, JSON.stringify({ code, token }));
    } catch {
      // ignore storage errors
    }

    roleRef.current = 'host';
    roomCodeRef.current = code;
    hostTokenRef.current = token;
    setRole('host');
    setRoomCode(code);
    setViewerCount(0);
    connectSocket('host', code, token, 0);
    return code;
  }, [clearTimers, connectSocket]);

  const joinRoom = useCallback(
    (rawCode: string): boolean => {
      const cleaned = rawCode.replace(/\D/g, '').slice(0, 6);
      if (!/^\d{6}$/.test(cleaned)) return false;

      clearTimers();
      roleRef.current = 'viewer';
      roomCodeRef.current = cleaned;
      hostTokenRef.current = '';
      setRole('viewer');
      setRoomCode(cleaned);
      setViewerCount(0);
      connectSocket('viewer', cleaned, undefined, 0);
      return true;
    },
    [clearTimers, connectSocket]
  );

  const leaveSession = useCallback(() => {
    const wasHost = roleRef.current === 'host';
    connectSeqRef.current++;
    intentionalCloseRef.current = true;
    clearTimers();

    if (wasHost) {
      sendRaw({ type: 'close_room' });
      try {
        window.sessionStorage.removeItem(HOST_SESSION_STORAGE_KEY);
      } catch {
        // ignore
      }
    }

    if (wsRef.current) {
      try {
        wsRef.current.onclose = null;
        wsRef.current.close(1000, 'Left session');
      } catch {
        // ignore
      }
      wsRef.current = null;
    }

    roleRef.current = 'none';
    roomCodeRef.current = '';
    hostTokenRef.current = '';
    setRole('none');
    setRoomCode('');
    setStatus('idle');
    setViewerCount(0);
    setHostOnline(false);

    // Clean `?join=...` from URL bar if present
    const url = new URL(window.location.href);
    if (url.searchParams.has('join')) {
      url.searchParams.delete('join');
      window.history.replaceState({}, '', url.toString());
    }
  }, [clearTimers, sendRaw]);

  useEffect(() => {
    return () => {
      connectSeqRef.current++;
      intentionalCloseRef.current = true;
      clearTimers();
      if (wsRef.current) {
        try {
          wsRef.current.onclose = null;
          wsRef.current.close();
        } catch {
          // ignore
        }
      }
    };
  }, [clearTimers]);

  // ==================== HOST REAL-TIME STREAMING METHODS ====================
  const broadcastTerrainPatch = useCallback(
    (dirty: DirtyRegion) => {
      if (roleRef.current !== 'host') return;
      const prev = pendingDirtyRef.current;
      pendingDirtyRef.current = prev
        ? {
            minX: Math.min(prev.minX, dirty.minX),
            maxX: Math.max(prev.maxX, dirty.maxX),
            minZ: Math.min(prev.minZ, dirty.minZ),
            maxZ: Math.max(prev.maxZ, dirty.maxZ),
          }
        : { ...dirty };

      if (terrainTimerRef.current === null) {
        terrainTimerRef.current = window.setTimeout(() => {
          terrainTimerRef.current = null;
          const region = pendingDirtyRef.current;
          pendingDirtyRef.current = null;
          if (!region || roleRef.current !== 'host') return;
          const s = getHostSceneRef.current();
          sendRaw({
            type: 'terrain_patch',
            minX: region.minX,
            maxX: region.maxX,
            minZ: region.minZ,
            maxZ: region.maxZ,
            heightsB64: encodeTerrainPatchB64(
              s.heightmap,
              region.minX,
              region.maxX,
              region.minZ,
              region.maxZ
            ),
          });
        }, 45);
      }
      schedulePersistedSnapshot();
    },
    [schedulePersistedSnapshot, sendRaw]
  );

  const broadcastObjects = useCallback(
    (objects: PlacedObject[], dragPreview: LiveDragPreview | null) => {
      if (roleRef.current !== 'host') return;
      pendingObjectsRef.current = { objects, dragPreview };
      if (objectsTimerRef.current === null) {
        objectsTimerRef.current = window.setTimeout(() => {
          objectsTimerRef.current = null;
          const pending = pendingObjectsRef.current;
          pendingObjectsRef.current = null;
          if (!pending || roleRef.current !== 'host') return;
          sendRaw({
            type: 'objects',
            objects: pending.objects,
            dragPreview: pending.dragPreview,
          });
        }, 38);
      }
      if (!dragPreview) {
        schedulePersistedSnapshot();
      }
    },
    [schedulePersistedSnapshot, sendRaw]
  );

  const broadcastWater = useCallback(() => {
    if (roleRef.current !== 'host') return;
    const s = getHostSceneRef.current();
    sendRaw({
      type: 'water',
      wetCells: encodeSparseWater(s.waterMap),
    });
    schedulePersistedSnapshot();
  }, [schedulePersistedSnapshot, sendRaw]);

  const broadcastStyle = useCallback(
    (style: {
      sandTheme: SandThemeId;
      trayShape: TrayShapeId;
      trayColor: string;
      trayInnerColor: string;
      trayFloorColor: string;
    }) => {
      if (roleRef.current !== 'host') return;
      sendRaw({ type: 'style', ...style });
      schedulePersistedSnapshot();
    },
    [schedulePersistedSnapshot, sendRaw]
  );

  const broadcastCamera = useCallback(
    (cam: LiveCameraState) => {
      if (roleRef.current !== 'host') return;
      pendingCameraRef.current = cam;
      if (cameraTimerRef.current === null) {
        cameraTimerRef.current = window.setTimeout(() => {
          cameraTimerRef.current = null;
          const c = pendingCameraRef.current;
          pendingCameraRef.current = null;
          if (!c || roleRef.current !== 'host') return;
          sendRaw({ type: 'camera', pos: c.pos, target: c.target });
        }, 70);
      }
    },
    [sendRaw]
  );

  const broadcastCursor = useCallback(
    (cursor: LiveCursorState) => {
      if (roleRef.current !== 'host') return;
      pendingCursorRef.current = cursor;
      if (cursorTimerRef.current === null) {
        cursorTimerRef.current = window.setTimeout(() => {
          cursorTimerRef.current = null;
          const c = pendingCursorRef.current;
          pendingCursorRef.current = null;
          if (!c || roleRef.current !== 'host') return;
          sendRaw({ type: 'cursor', cursor: c });
        }, 50);
      }
    },
    [sendRaw]
  );

  return {
    role,
    roomCode,
    status,
    viewerCount,
    hostOnline,
    startHosting,
    joinRoom,
    leaveSession,
    sendFullStateNow,
    broadcastTerrainPatch,
    broadcastObjects,
    broadcastWater,
    broadcastStyle,
    broadcastCamera,
    broadcastCursor,
    sendVoiceSignal: sendRaw,
    registerVoiceSignalHandler,
  };
}
