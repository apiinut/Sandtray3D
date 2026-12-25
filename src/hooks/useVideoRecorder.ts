import { useCallback, useEffect, useRef, useState } from 'react';

export interface VideoRecorderCallbacks {
  onStarted?: () => void;
  onSaved?: () => void;
  onUnsupported?: () => void;
  onError?: () => void;
}

function pickSupportedMimeType(): { mimeType: string; ext: string } | null {
  if (typeof MediaRecorder === 'undefined') return null;

  const candidates = [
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
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const callbacksRef = useRef(callbacks);
  callbacksRef.current = callbacks;

  const cleanupStream = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    recorderRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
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
      cleanupStream();
    };
  }, [cleanupStream]);

  const startRecording = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state === 'recording') return;

    const canvas = getCanvas();
    if (!canvas || typeof canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
      callbacksRef.current.onUnsupported?.();
      return;
    }

    const picked = pickSupportedMimeType();
    if (!picked) {
      callbacksRef.current.onUnsupported?.();
      return;
    }

    try {
      const stream = canvas.captureStream(30);
      const options: MediaRecorderOptions = picked.mimeType
        ? { mimeType: picked.mimeType, videoBitsPerSecond: 5_000_000 }
        : { videoBitsPerSecond: 5_000_000 };

      const recorder = new MediaRecorder(stream, options);
      chunksRef.current = [];
      streamRef.current = stream;
      recorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        const mime = picked.mimeType || 'video/webm';
        const blob = new Blob(chunksRef.current, { type: mime });
        chunksRef.current = [];
        cleanupStream();
        setIsRecording(false);
        setElapsedSeconds(0);

        if (blob.size > 0) {
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
          link.href = url;
          link.download = `sandtray-video-${stamp}.${picked.ext}`;
          link.click();
          window.setTimeout(() => URL.revokeObjectURL(url), 1000);
          callbacksRef.current.onSaved?.();
        }
      };

      recorder.onerror = () => {
        cleanupStream();
        setIsRecording(false);
        setElapsedSeconds(0);
        callbacksRef.current.onError?.();
      };

      recorder.start(250);
      setIsRecording(true);
      setElapsedSeconds(0);
      timerRef.current = window.setInterval(() => {
        setElapsedSeconds((s) => s + 1);
      }, 1000);
      callbacksRef.current.onStarted?.();
    } catch {
      cleanupStream();
      setIsRecording(false);
      setElapsedSeconds(0);
      callbacksRef.current.onError?.();
    }
  }, [cleanupStream, getCanvas]);

  const stopRecording = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state === 'recording') {
      recorderRef.current.stop();
    }
  }, []);

  const toggleRecording = useCallback(() => {
    if (isRecording) {
      stopRecording();
    } else {
      startRecording();
    }
  }, [isRecording, startRecording, stopRecording]);

  return {
    isRecording,
    elapsedSeconds,
    startRecording,
    stopRecording,
    toggleRecording,
  };
}
