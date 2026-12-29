import { useCallback, useEffect, useRef, useState } from 'react';
import type { LiveVoiceSignalMessage } from '../utils/liveCodec';

const TARGET_SAMPLE_RATE = 16000; // 16 kHz wideband voice (crisp speech, ~16 KB/s mu-law)
const CHUNK_SAMPLES = 1600; // 100 ms per chunk
const SILENCE_RMS_THRESHOLD = 0.0025; // skip sending silent background noise

// ===== G.711 mu-law 8-bit telephony codec (zero dependencies, 100% cross-browser) =====
const MULAW_BIAS = 0x84;
const MULAW_MAX = 0x7fff;

function linearToMuLaw(sample: number): number {
  const clamped = Math.max(-1, Math.min(1, sample));
  let pcm = Math.round(clamped * MULAW_MAX);
  let sign = 0;
  if (pcm < 0) {
    sign = 0x80;
    pcm = -pcm;
  }
  if (pcm > MULAW_MAX - MULAW_BIAS) pcm = MULAW_MAX - MULAW_BIAS;
  pcm += MULAW_BIAS;

  let exponent = 7;
  for (let expMask = 0x4000; (pcm & expMask) === 0 && exponent > 0; exponent--, expMask >>= 1) {
    // find highest set bit
  }
  const mantissa = (pcm >> (exponent + 3)) & 0x0f;
  return ~(sign | (exponent << 4) | mantissa) & 0xff;
}

const MULAW_DECODE_TABLE = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const mu = ~i & 0xff;
  const sign = mu & 0x80;
  const exponent = (mu >> 4) & 0x07;
  const mantissa = mu & 0x0f;
  let sample = ((mantissa << 3) + MULAW_BIAS) << exponent;
  sample -= MULAW_BIAS;
  MULAW_DECODE_TABLE[i] = (sign ? -sample : sample) / 32768;
}

function uint8ToB64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function b64ToUint8(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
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
 * Reliable two-way Live Session voice chat streamed directly over the active
 * Cloudflare Durable Object WebSocket using G.711 mu-law 16 kHz audio chunks.
 * Works across mobile 4G/5G CGNAT, Wi-Fi, firewalls, iOS Safari, Android Chrome, and Desktop
 * without requiring STUN/TURN relays.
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
  const captureCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const playbackCtxRef = useRef<AudioContext | null>(null);
  const peerNextTimeRef = useRef<Map<string, number>>(new Map());
  const voicePeersRef = useRef<Set<string>>(new Set());

  const isVoiceJoinedRef = useRef(false);
  const isMutedRef = useRef(false);
  const isJoiningRef = useRef(false);

  const sendSignalRef = useRef(sendVoiceSignal);
  sendSignalRef.current = sendVoiceSignal;
  const onMicDeniedRef = useRef(onMicDenied);
  onMicDeniedRef.current = onMicDenied;
  const onVoiceUnsupportedRef = useRef(onVoiceUnsupported);
  onVoiceUnsupportedRef.current = onVoiceUnsupported;

  const ensurePlaybackCtx = useCallback((): AudioContext | null => {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!playbackCtxRef.current || playbackCtxRef.current.state === 'closed') {
      playbackCtxRef.current = new AudioCtx();
    }
    if (playbackCtxRef.current.state === 'suspended') {
      void playbackCtxRef.current.resume().catch(() => {});
    }
    return playbackCtxRef.current;
  }, []);

  // Unlock playback AudioContext automatically on the user's first tap/click inside a Live room
  // so Viewers can hear the Host speaking even before turning on their own microphone.
  useEffect(() => {
    if (!isInRoom) return;
    const unlock = () => {
      ensurePlaybackCtx();
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('touchstart', unlock);
    };
  }, [isInRoom, ensurePlaybackCtx]);

  const stopCapture = useCallback(() => {
    if (processorRef.current) {
      try {
        processorRef.current.onaudioprocess = null;
        processorRef.current.disconnect();
      } catch {
        // ignore
      }
      processorRef.current = null;
    }
    if (captureCtxRef.current) {
      try {
        void captureCtxRef.current.close();
      } catch {
        // ignore
      }
      captureCtxRef.current = null;
    }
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
  }, []);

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
      stopCapture();
    },
    [stopCapture]
  );

  const joinVoice = useCallback(async () => {
    if (!isInRoom || isVoiceJoinedRef.current || isJoiningRef.current) return;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

    if (
      !AudioCtx ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      onVoiceUnsupportedRef.current?.();
      return;
    }

    // Unlock playback immediately inside click gesture
    ensurePlaybackCtx();

    isJoiningRef.current = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
        video: false,
      });

      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }

      const source = ctx.createMediaStreamSource(stream);
      const processor = ctx.createScriptProcessor(2048, 1, 1);
      const silentGain = ctx.createGain();
      silentGain.gain.value = 0;

      const inputRate = ctx.sampleRate || 48000;
      const ratio = inputRate / TARGET_SAMPLE_RATE;
      const outBuf = new Uint8Array(CHUNK_SAMPLES);
      let outIdx = 0;
      let sumSq = 0;
      let phase = 0;

      processor.onaudioprocess = (ev) => {
        if (!isVoiceJoinedRef.current || isMutedRef.current) {
          outIdx = 0;
          sumSq = 0;
          return;
        }
        const input = ev.inputBuffer.getChannelData(0);
        while (phase < input.length) {
          const i0 = Math.floor(phase);
          const i1 = Math.min(input.length - 1, i0 + 1);
          const frac = phase - i0;
          const sample = input[i0] + (input[i1] - input[i0]) * frac;
          sumSq += sample * sample;
          outBuf[outIdx++] = linearToMuLaw(sample);
          phase += ratio;

          if (outIdx >= CHUNK_SAMPLES) {
            const rms = Math.sqrt(sumSq / CHUNK_SAMPLES);
            if (rms >= SILENCE_RMS_THRESHOLD) {
              sendSignalRef.current({
                type: 'voice_audio',
                sr: TARGET_SAMPLE_RATE,
                pcm: uint8ToB64(outBuf),
              });
            }
            outIdx = 0;
            sumSq = 0;
          }
        }
        phase -= input.length;
      };

      source.connect(processor);
      processor.connect(silentGain);
      silentGain.connect(ctx.destination);

      localStreamRef.current = stream;
      captureCtxRef.current = ctx;
      processorRef.current = processor;

      isVoiceJoinedRef.current = true;
      isMutedRef.current = false;
      isJoiningRef.current = false;
      setIsVoiceJoined(true);
      setIsMuted(false);

      sendSignalRef.current({ type: 'voice_join' });
    } catch {
      isJoiningRef.current = false;
      stopCapture();
      onMicDeniedRef.current?.();
    }
  }, [isInRoom, ensurePlaybackCtx, stopCapture]);

  const toggleMute = useCallback(() => {
    if (!isVoiceJoinedRef.current) return;
    const nextMuted = !isMutedRef.current;
    isMutedRef.current = nextMuted;
    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getAudioTracks()) {
        track.enabled = !nextMuted;
      }
    }
    setIsMuted(nextMuted);
    ensurePlaybackCtx();
  }, [ensurePlaybackCtx]);

  // Receive and play incoming voice_audio chunks over the Live Session WebSocket
  useEffect(() => {
    const handleSignal = (msg: LiveVoiceSignalMessage) => {
      if (msg.type === 'welcome') {
        if (isVoiceJoinedRef.current) {
          sendSignalRef.current({ type: 'voice_join' });
        }
        return;
      }

      if (msg.type === 'voice_join') {
        voicePeersRef.current.add(msg.from);
        setConnectedPeers(voicePeersRef.current.size);
        return;
      }

      if (msg.type === 'voice_leave') {
        voicePeersRef.current.delete(msg.from);
        peerNextTimeRef.current.delete(msg.from);
        setConnectedPeers(voicePeersRef.current.size);
        return;
      }

      if (msg.type === 'voice_audio') {
        if (!voicePeersRef.current.has(msg.from)) {
          voicePeersRef.current.add(msg.from);
          setConnectedPeers(voicePeersRef.current.size);
        }

        const ctx = ensurePlaybackCtx();
        if (!ctx || ctx.state !== 'running') return;

        try {
          const encoded = b64ToUint8(msg.pcm);
          if (encoded.length === 0) return;

          const sr = Math.max(8000, Math.min(48000, Math.round(msg.sr || TARGET_SAMPLE_RATE)));
          const audioBuf = ctx.createBuffer(1, encoded.length, sr);
          const channel = audioBuf.getChannelData(0);
          for (let i = 0; i < encoded.length; i++) {
            channel[i] = MULAW_DECODE_TABLE[encoded[i]];
          }

          const src = ctx.createBufferSource();
          src.buffer = audioBuf;
          src.connect(ctx.destination);

          const now = ctx.currentTime;
          let playAt = peerNextTimeRef.current.get(msg.from) ?? now + 0.03;
          // Reset jitter cursor if it fell behind or drifted too far ahead
          if (playAt < now + 0.005 || playAt > now + 0.4) {
            playAt = now + 0.03;
          }
          src.start(playAt);
          peerNextTimeRef.current.set(msg.from, playAt + audioBuf.duration);
        } catch {
          // ignore malformed audio chunk
        }
      }
    };

    registerVoiceSignalHandler(handleSignal);
    return () => {
      registerVoiceSignalHandler(null);
    };
  }, [ensurePlaybackCtx, registerVoiceSignalHandler]);

  // Auto-clean voice when leaving the Live room
  useEffect(() => {
    if (!isInRoom) {
      voicePeersRef.current.clear();
      peerNextTimeRef.current.clear();
      setConnectedPeers(0);
      if (isVoiceJoinedRef.current) {
        leaveVoice(false);
      }
      if (playbackCtxRef.current) {
        try {
          void playbackCtxRef.current.close();
        } catch {
          // ignore
        }
        playbackCtxRef.current = null;
      }
    }
  }, [isInRoom, leaveVoice]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      leaveVoice(false);
      if (playbackCtxRef.current) {
        try {
          void playbackCtxRef.current.close();
        } catch {
          // ignore
        }
        playbackCtxRef.current = null;
      }
    };
  }, [leaveVoice]);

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
