import { useCallback, useEffect, useRef, useState } from 'react';

export interface VideoRecorderCallbacks {
  onStarted?: (withAudio: boolean) => void;
  onSaved?: () => void;
  onUnsupported?: () => void;
  onError?: () => void;
}

function pickSupportedMimeType(withAudio: boolean): { mimeType: string; ext: string } | null {
  if (typeof MediaRecorder === 'undefined') return null;

  const candidates = withAudio
    ? [
        { mimeType: 'video/webm;codecs=vp9,opus', ext: 'webm' },
        { mimeType: 'video/webm;codecs=vp8,opus', ext: 'webm' },
        { mimeType: 'video/webm', ext: 'webm' },
        { mimeType: 'video/mp4;codecs=avc1,mp4a.40.2', ext: 'mp4' },
        { mimeType: 'video/mp4', ext: 'mp4' },
      ]
    : [
        { mimeType: 'video/webm;codecs=vp9', ext: 'webm' },
        { mimeType: 'video/webm;codecs=vp8', ext: 'webm' },
        { mimeType: 'video/webm', ext: 'webm' },
        { mimeType: 'video/mp4', ext: 'mp4' },
      ];

  for (const c of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(c.mimeType)) {
        return c;
      }
    } catch {
      // continue checking
    }
  }
  return { mimeType: '', ext: 'webm' };
}

export function formatDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function useVideoRecorder(
  getCanvas: () => HTMLCanvasElement | null,
  callbacks: VideoRecorderCallbacks = {}
) {
  const [isRecording, setIsRecording] = useState(false);
  const [isMicEnabled, setIsMicEnabled] = useState(true);
  const [isAudioActive, setIsAudioActive] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamsRef = useRef<MediaStream[]>([]);
  const audioTracksRef = useRef<MediaStreamTrack[]>([]);
  const isMicEnabledRef = useRef(true);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const isStartingRef = useRef(false);
  const unmountedRef = useRef(false);
  const callbacksRef = useRef(callbacks);
  callbacksRef.current = callbacks;

  const cleanupStreams = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    for (const s of streamsRef.current) {
      for (const track of s.getTracks()) {
        try {
          track.stop();
        } catch {
          // ignore
        }
      }
    }
    streamsRef.current = [];
    audioTracksRef.current = [];
    recorderRef.current = null;
    isStartingRef.current = false;
  }, []);

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
      const rec = recorderRef.current;
      if (rec) {
        rec.ondataavailable = null;
        rec.onstop = null;
        rec.onerror = null;
        if (rec.state !== 'inactive') {
          try {
            rec.stop();
          } catch {
            // ignore
          }
        }
      }
      chunksRef.current = [];
      cleanupStreams();
    };
  }, [cleanupStreams]);

  const startRecording = useCallback(async () => {
    if (isStartingRef.current) return;
    if (recorderRef.current && recorderRef.current.state === 'recording') return;

    const canvas = getCanvas();
    if (!canvas || typeof canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
      callbacksRef.current.onUnsupported?.();
      return;
    }

    isStartingRef.current = true;

    // Try to capture microphone audio when Mic is enabled; gracefully fall back to video-only if denied/unavailable
    let audioStream: MediaStream | null = null;
    if (
      isMicEnabledRef.current &&
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === 'function'
    ) {
      try {
        audioStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
          video: false,
        });
      } catch {
        audioStream = null;
      }
    }

    // Component may have unmounted while waiting for mic permission prompt
    if (unmountedRef.current) {
      if (audioStream) {
        for (const t of audioStream.getTracks()) t.stop();
      }
      isStartingRef.current = false;
      return;
    }

    const withAudio = Boolean(audioStream && audioStream.getAudioTracks().length > 0);
    const picked = pickSupportedMimeType(withAudio);
    if (!picked) {
      if (audioStream) {
        for (const t of audioStream.getTracks()) t.stop();
      }
      isStartingRef.current = false;
      callbacksRef.current.onUnsupported?.();
      return;
    }

    try {
      const canvasStream = canvas.captureStream(30);
      const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];
      if (audioStream) {
        const aTracks = audioStream.getAudioTracks();
        for (const t of aTracks) t.enabled = isMicEnabledRef.current;
        audioTracksRef.current = aTracks;
        tracks.push(...aTracks);
      } else {
        audioTracksRef.current = [];
      }
      const combinedStream = new MediaStream(tracks);
      streamsRef.current = audioStream
        ? [combinedStream, canvasStream, audioStream]
        : [combinedStream, canvasStream];

      const options: MediaRecorderOptions = {
        videoBitsPerSecond: 5_000_000,
        ...(withAudio ? { audioBitsPerSecond: 128_000 } : {}),
        ...(picked.mimeType ? { mimeType: picked.mimeType } : {}),
      };

      const recorder = new MediaRecorder(combinedStream, options);
      chunksRef.current = [];
      recorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        const mime = recorder.mimeType || picked.mimeType || 'video/webm';
        const ext = mime.toLowerCase().includes('mp4') ? 'mp4' : picked.ext;
        const blob = new Blob(chunksRef.current, { type: mime });
        chunksRef.current = [];
        cleanupStreams();
        setIsRecording(false);
        setIsAudioActive(false);
        setElapsedSeconds(0);

        if (blob.size > 0) {
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
          link.href = url;
          link.download = `sandtray-video-${stamp}.${ext}`;
          link.rel = 'noopener';
          document.body.appendChild(link);
          link.click();
          link.remove();
          // Keep blob URL alive longer so iOS Safari finishes handing off large MP4 downloads
          window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
          callbacksRef.current.onSaved?.();
        }
      };

      recorder.onerror = () => {
        cleanupStreams();
        setIsRecording(false);
        setIsAudioActive(false);
        setElapsedSeconds(0);
        callbacksRef.current.onError?.();
      };

      // iOS Safari MP4 recordings are more reliable without a small timeslice
      if (picked.ext === 'mp4') {
        recorder.start();
      } else {
        recorder.start(250);
      }
      isStartingRef.current = false;
      setIsRecording(true);
      setIsAudioActive(withAudio);
      setElapsedSeconds(0);
      timerRef.current = window.setInterval(() => {
        setElapsedSeconds((s) => s + 1);
      }, 1000);
      callbacksRef.current.onStarted?.(withAudio);
    } catch {
      cleanupStreams();
      setIsRecording(false);
      setIsAudioActive(false);
      setElapsedSeconds(0);
      callbacksRef.current.onError?.();
    }
  }, [cleanupStreams, getCanvas]);

  const stopRecording = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state === 'recording') {
      recorderRef.current.stop();
    }
  }, []);

  const toggleMic = useCallback(() => {
    const next = !isMicEnabledRef.current;
    isMicEnabledRef.current = next;
    setIsMicEnabled(next);
    // Live mute/unmute active audio track during recording
    for (const track of audioTracksRef.current) {
      track.enabled = next;
    }
    if (recorderRef.current && recorderRef.current.state === 'recording') {
      setIsAudioActive(next && audioTracksRef.current.length > 0);
    }
  }, []);

  const toggleRecording = useCallback(() => {
    if (isRecording) {
      stopRecording();
    } else {
      void startRecording();
    }
  }, [isRecording, startRecording, stopRecording]);

  return {
    isRecording,
    isMicEnabled,
    isAudioActive,
    elapsedSeconds,
    startRecording,
    stopRecording,
    toggleRecording,
    toggleMic,
  };
}
