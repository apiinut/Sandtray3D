import { useCallback, useEffect, useRef, useState } from 'react';
import type { LiveVoiceSignalMessage } from '../utils/liveCodec';

const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

interface PeerEntry {
  pc: RTCPeerConnection;
  audioEl: HTMLAudioElement;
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
  const peersRef = useRef<Map<string, PeerEntry>>(new Map());
  const isVoiceJoinedRef = useRef(false);
  const isMutedRef = useRef(false);
  const isJoiningRef = useRef(false);

  const sendSignalRef = useRef(sendVoiceSignal);
  sendSignalRef.current = sendVoiceSignal;
  const onMicDeniedRef = useRef(onMicDenied);
  onMicDeniedRef.current = onMicDenied;
  const onVoiceUnsupportedRef = useRef(onVoiceUnsupported);
  onVoiceUnsupportedRef.current = onVoiceUnsupported;

  const syncPeerCount = useCallback(() => {
    setConnectedPeers(peersRef.current.size);
  }, []);

  const closePeer = useCallback(
    (peerId: string) => {
      const entry = peersRef.current.get(peerId);
      if (!entry) return;
      peersRef.current.delete(peerId);
      try {
        entry.pc.onicecandidate = null;
        entry.pc.ontrack = null;
        entry.pc.onconnectionstatechange = null;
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
    for (const peerId of Array.from(peersRef.current.keys())) {
      closePeer(peerId);
    }
  }, [closePeer]);

  const createPeerConnection = useCallback(
    (remotePeerId: string): RTCPeerConnection => {
      closePeer(remotePeerId);

      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      const audioEl = document.createElement('audio');
      audioEl.autoplay = true;
      audioEl.setAttribute('playsinline', 'true');
      audioEl.style.display = 'none';
      document.body.appendChild(audioEl);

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
        audioEl.play().catch(() => {
          // Autoplay should succeed because user clicked "Join Voice"
        });
      };

      pc.onconnectionstatechange = () => {
        if (
          pc.connectionState === 'failed' ||
          pc.connectionState === 'closed' ||
          pc.connectionState === 'disconnected'
        ) {
          if (pc.connectionState !== 'disconnected') {
            closePeer(remotePeerId);
          }
        }
      };

      peersRef.current.set(remotePeerId, { pc, audioEl });
      syncPeerCount();
      return pc;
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
  }, []);

  // Register WebRTC signaling handler on the active Live Session WebSocket
  useEffect(() => {
    const handleSignal = async (msg: LiveVoiceSignalMessage) => {
      if (msg.type === 'welcome') {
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
          const pc = createPeerConnection(msg.from);
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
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
          const pc = createPeerConnection(msg.from);
          await pc.setRemoteDescription(new RTCSessionDescription(msg.payload));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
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
          }
        } catch {
          // ignore stale answer
        }
        return;
      }

      if (msg.type === 'rtc_ice') {
        const entry = peersRef.current.get(msg.from);
        if (!entry) return;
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
  }, [closeAllPeers, closePeer, createPeerConnection, registerVoiceSignalHandler]);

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
