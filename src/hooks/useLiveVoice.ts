import { useCallback, useEffect, useRef, useState } from 'react';
import type { LiveVoiceSignalMessage } from '../utils/liveCodec';

const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.cloudflare.com:3478' },
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

interface PeerEntry {
  pc: RTCPeerConnection;
  audioEl: HTMLAudioElement;
  pendingCandidates: RTCIceCandidateInit[];
  remoteDescSet: boolean;
}

interface UseLiveVoiceOptions {
  isInRoom: boolean;
  isConnected: boolean;
  sendVoiceSignal: (payload: unknown) => void;
  registerVoiceSignalHandler: (handler: ((msg: LiveVoiceSignalMessage) => void) | null) => void;
  onMicDenied?: () => void;
  onVoiceUnsupported?: () => void;
}

/**
 * Two-way peer-to-peer WebRTC voice chat signaled over the active Live Session WebSocket.
 * Both Host and Viewers can join voice, mute/unmute, and talk to each other in real time.
 */
export function useLiveVoice({
  isInRoom,
  isConnected,
  sendVoiceSignal,
  registerVoiceSignalHandler,
  onMicDenied,
  onVoiceUnsupported,
}: UseLiveVoiceOptions) {
  const [isVoiceJoined, setIsVoiceJoined] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [connectedPeers, setConnectedPeers] = useState(0);

  const localStreamRef = useRef<MediaStream | null>(null);
  const localPeerIdRef = useRef<string>('');
  const peersRef = useRef<Map<string, PeerEntry>>(new Map());
  const earlyIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const isVoiceJoinedRef = useRef(false);
  const isMutedRef = useRef(false);
  const isJoiningRef = useRef(false);
  const unlockAudioCtxRef = useRef<AudioContext | null>(null);

  const sendSignalRef = useRef(sendVoiceSignal);
  sendSignalRef.current = sendVoiceSignal;
  const onMicDeniedRef = useRef(onMicDenied);
  onMicDeniedRef.current = onMicDenied;
  const onVoiceUnsupportedRef = useRef(onVoiceUnsupported);
  onVoiceUnsupportedRef.current = onVoiceUnsupported;

  const syncPeerCount = useCallback(() => {
    let active = 0;
    for (const entry of peersRef.current.values()) {
      const ice = entry.pc.iceConnectionState;
      const conn = entry.pc.connectionState;
      if (
        ice === 'connected' ||
        ice === 'completed' ||
        conn === 'connected' ||
        entry.audioEl.srcObject !== null
      ) {
        active++;
      }
    }
    setConnectedPeers(active);
  }, []);

  const tryPlayAllAudio = useCallback(() => {
    for (const entry of peersRef.current.values()) {
      if (entry.audioEl.srcObject && entry.audioEl.paused) {
        entry.audioEl.play().catch(() => {
          // Will retry on next user interaction
        });
      }
    }
  }, []);

  const closePeer = useCallback(
    (peerId: string) => {
      earlyIceRef.current.delete(peerId);
      const entry = peersRef.current.get(peerId);
      if (!entry) return;
      peersRef.current.delete(peerId);
      try {
        entry.pc.onicecandidate = null;
        entry.pc.ontrack = null;
        entry.pc.onconnectionstatechange = null;
        entry.pc.oniceconnectionstatechange = null;
        entry.pc.close();
      } catch {
        // ignore
      }
      try {
        entry.audioEl.pause();
        entry.audioEl.srcObject = null;
        entry.audioEl.remove();
      } catch {
        // ignore
      }
      syncPeerCount();
    },
    [syncPeerCount]
  );

  const closeAllPeers = useCallback(() => {
    earlyIceRef.current.clear();
    for (const peerId of Array.from(peersRef.current.keys())) {
      closePeer(peerId);
    }
  }, [closePeer]);

  const flushPendingCandidates = useCallback(async (entry: PeerEntry) => {
    if (!entry.remoteDescSet || entry.pendingCandidates.length === 0) return;
    const queued = entry.pendingCandidates.splice(0, entry.pendingCandidates.length);
    for (const cand of queued) {
      try {
        await entry.pc.addIceCandidate(new RTCIceCandidate(cand));
      } catch {
        // ignore stale/duplicate candidate
      }
    }
  }, []);

  const createPeerConnection = useCallback(
    (remotePeerId: string): PeerEntry => {
      closePeer(remotePeerId);

      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      const audioEl = document.createElement('audio');
      audioEl.autoplay = true;
      audioEl.muted = false;
      audioEl.volume = 1.0;
      audioEl.setAttribute('playsinline', 'true');
      audioEl.style.display = 'none';
      document.body.appendChild(audioEl);

      const early = earlyIceRef.current.get(remotePeerId) ?? [];
      earlyIceRef.current.delete(remotePeerId);

      const entry: PeerEntry = {
        pc,
        audioEl,
        pendingCandidates: early,
        remoteDescSet: false,
      };

      // Attach local mic tracks so the remote peer hears us
      const localStream = localStreamRef.current;
      if (localStream) {
        for (const track of localStream.getAudioTracks()) {
          pc.addTrack(track, localStream);
        }
      }

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          sendSignalRef.current({
            type: 'rtc_ice',
            to: remotePeerId,
            payload: ev.candidate.toJSON(),
          });
        }
      };

      pc.ontrack = (ev) => {
        const stream = ev.streams[0] ?? new MediaStream([ev.track]);
        audioEl.srcObject = stream;
        audioEl.muted = false;
        audioEl.volume = 1.0;
        audioEl.play().catch(() => {
          // If browser blocked autoplay (remote peer joined later), unlock on next interaction
          const resume = () => {
            audioEl.play().catch(() => {});
            window.removeEventListener('pointerdown', resume, true);
            window.removeEventListener('touchstart', resume, true);
            window.removeEventListener('keydown', resume, true);
          };
          window.addEventListener('pointerdown', resume, true);
          window.addEventListener('touchstart', resume, true);
          window.addEventListener('keydown', resume, true);
        });
        syncPeerCount();
      };

      pc.oniceconnectionstatechange = () => {
        syncPeerCount();
        if (pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'closed') {
          closePeer(remotePeerId);
        }
      };

      pc.onconnectionstatechange = () => {
        syncPeerCount();
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          closePeer(remotePeerId);
        }
      };

      peersRef.current.set(remotePeerId, entry);
      syncPeerCount();
      return entry;
    },
    [closePeer, syncPeerCount]
  );

  const leaveVoice = useCallback(
    (notifyServer = true) => {
      if (notifyServer && isVoiceJoinedRef.current) {
        sendSignalRef.current({ type: 'voice_leave' });
      }
      isVoiceJoinedRef.current = false;
      isMutedRef.current = false;
      isJoiningRef.current = false;
      setIsVoiceJoined(false);
      setIsMuted(false);

      closeAllPeers();
      if (localStreamRef.current) {
        for (const track of localStreamRef.current.getTracks()) {
          try {
            track.stop();
          } catch {
            // ignore
          }
        }
        localStreamRef.current = null;
      }
    },
    [closeAllPeers]
  );

  const joinVoice = useCallback(async () => {
    if (!isInRoom || isVoiceJoinedRef.current || isJoiningRef.current) return;

    if (
      typeof RTCPeerConnection === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      onVoiceUnsupportedRef.current?.();
      return;
    }

    // Unlock browser audio playback immediately inside the click gesture
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        if (!unlockAudioCtxRef.current) {
          unlockAudioCtxRef.current = new AudioCtx();
        }
        if (unlockAudioCtxRef.current.state === 'suspended') {
          void unlockAudioCtxRef.current.resume();
        }
      }
    } catch {
      // ignore
    }

    isJoiningRef.current = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });

      localStreamRef.current = stream;
      isVoiceJoinedRef.current = true;
      isMutedRef.current = false;
      isJoiningRef.current = false;
      setIsVoiceJoined(true);
      setIsMuted(false);

      // Announce to all peers currently in voice so they initiate WebRTC offers to us
      sendSignalRef.current({ type: 'voice_join' });
    } catch {
      isJoiningRef.current = false;
      onMicDeniedRef.current?.();
    }
  }, [isInRoom]);

  const toggleMute = useCallback(() => {
    if (!isVoiceJoinedRef.current || !localStreamRef.current) return;
    const nextMuted = !isMutedRef.current;
    isMutedRef.current = nextMuted;
    for (const track of localStreamRef.current.getAudioTracks()) {
      track.enabled = !nextMuted;
    }
    setIsMuted(nextMuted);
    tryPlayAllAudio();
  }, [tryPlayAllAudio]);

  // Register WebRTC signaling handler on the active Live Session WebSocket
  useEffect(() => {
    const handleSignal = async (msg: LiveVoiceSignalMessage) => {
      if (msg.type === 'welcome') {
        localPeerIdRef.current = msg.peerId;
        // If we reconnected while already in voice, re-announce voice_join
        if (isVoiceJoinedRef.current) {
          closeAllPeers();
          sendSignalRef.current({ type: 'voice_join' });
        }
        return;
      }

      if (msg.type === 'voice_leave') {
        closePeer(msg.from);
        return;
      }

      if (!isVoiceJoinedRef.current) return;

      if (msg.type === 'voice_join') {
        // Existing voice participant sends an SDP offer to the newly joined peer
        try {
          const entry = createPeerConnection(msg.from);
          const offer = await entry.pc.createOffer({ offerToReceiveAudio: true });
          await entry.pc.setLocalDescription(offer);
          sendSignalRef.current({
            type: 'rtc_offer',
            to: msg.from,
            payload: offer,
          });
        } catch {
          closePeer(msg.from);
        }
        return;
      }

      if (msg.type === 'rtc_offer') {
        try {
          const existing = peersRef.current.get(msg.from);
          // Handle simultaneous offer glare deterministically using peerId ordering
          if (
            existing &&
            existing.pc.signalingState === 'have-local-offer' &&
            localPeerIdRef.current &&
            localPeerIdRef.current > msg.from
          ) {
            // Impolite peer keeps its own offer and ignores colliding offer
            return;
          }

          const entry = createPeerConnection(msg.from);
          await entry.pc.setRemoteDescription(new RTCSessionDescription(msg.payload));
          entry.remoteDescSet = true;
          await flushPendingCandidates(entry);

          const answer = await entry.pc.createAnswer();
          await entry.pc.setLocalDescription(answer);
          sendSignalRef.current({
            type: 'rtc_answer',
            to: msg.from,
            payload: answer,
          });
        } catch {
          closePeer(msg.from);
        }
        return;
      }

      if (msg.type === 'rtc_answer') {
        const entry = peersRef.current.get(msg.from);
        if (!entry) return;
        try {
          if (entry.pc.signalingState === 'have-local-offer') {
            await entry.pc.setRemoteDescription(new RTCSessionDescription(msg.payload));
            entry.remoteDescSet = true;
            await flushPendingCandidates(entry);
          }
        } catch {
          // ignore stale answer
        }
        return;
      }

      if (msg.type === 'rtc_ice') {
        const entry = peersRef.current.get(msg.from);
        if (!entry) {
          // Buffer ICE candidates that arrive slightly before rtc_offer creates the PeerConnection
          const list = earlyIceRef.current.get(msg.from) ?? [];
          list.push(msg.payload);
          earlyIceRef.current.set(msg.from, list);
          return;
        }
        if (!entry.remoteDescSet) {
          entry.pendingCandidates.push(msg.payload);
          return;
        }
        try {
          await entry.pc.addIceCandidate(new RTCIceCandidate(msg.payload));
        } catch {
          // ignore candidate errors on closed pc
        }
      }
    };

    registerVoiceSignalHandler((msg) => {
      void handleSignal(msg);
    });
    return () => {
      registerVoiceSignalHandler(null);
    };
  }, [
    closeAllPeers,
    closePeer,
    createPeerConnection,
    flushPendingCandidates,
    registerVoiceSignalHandler,
  ]);

  // Auto-clean voice when leaving the Live room
  useEffect(() => {
    if (!isInRoom && isVoiceJoinedRef.current) {
      leaveVoice(false);
    }
  }, [isInRoom, leaveVoice]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      leaveVoice(false);
    };
  }, [leaveVoice]);

  // If WS reconnects while already in voice, peers get refreshed via `welcome`
  void isConnected;

  return {
    isVoiceJoined,
    isMuted,
    connectedPeers,
    joinVoice,
    leaveVoice,
    toggleMute,
  };
}
