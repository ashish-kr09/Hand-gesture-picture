import { useCallback, useEffect, useRef, useState } from 'react';

export function useCamera() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requesting, setRequesting] = useState(false);

  const start = useCallback(async () => {
    setRequesting(true); setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false,
      });
      streamRef.current = stream;
      // The <video> mounts after the screen switch — poll briefly for it.
      for (let i = 0; i < 40 && !videoRef.current; i++) await new Promise(r => setTimeout(r, 50));
      if (videoRef.current) { videoRef.current.srcObject = stream; await videoRef.current.play().catch(() => {}); }
      setReady(true);
    } catch (e: any) {
      setError(e?.name === 'NotAllowedError'
        ? 'Camera permission was denied. Allow camera access in your browser settings, or use the accessibility buttons below.'
        : 'No camera available. You can still explore the gallery, training notes and all buttons manually.');
    } finally { setRequesting(false); }
  }, []);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null; setReady(false);
  }, []);

  useEffect(() => () => stop(), [stop]);
  return { videoRef, ready, error, requesting, start, stop };
}
