import { useCallback, useRef, useState } from 'react';
import { bakeFilter } from '../lib/filters';

/** Capture current <video> frame mirrored (selfie view) to a JPEG blob + object URL. */
export function useSelfieCapture(videoRef: React.RefObject<HTMLVideoElement | null>) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoBlob, setPhotoBlob] = useState<Blob | null>(null);
  const [flash, setFlash] = useState(false);

  const capture = useCallback(async (filter = 'Original', frame = 'None', sticker = ''): Promise<Blob | null> => {
    const video = videoRef.current; if (!video || video.videoWidth === 0) return null;
    const canvas = canvasRef.current ?? document.createElement('canvas');
    canvas.width = video.videoWidth; canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d'); if (!ctx) return null;
    ctx.translate(canvas.width, 0); ctx.scale(-1, 1); // mirror
    ctx.drawImage(video, 0, 0);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    bakeFilter(canvas, filter);
    if (sticker) { ctx.font = `${Math.round(canvas.width * 0.09)}px serif`; ctx.fillText(sticker, canvas.width * 0.06, canvas.height * 0.88); }
    setFlash(true); window.setTimeout(() => setFlash(false), 220);
    return new Promise(res => canvas.toBlob(b => { if (b) { setPhotoBlob(b); setPhotoUrl(URL.createObjectURL(b)); } res(b); }, 'image/jpeg', 0.92));
  }, [videoRef]);

  const clear = useCallback(() => { if (photoUrl) URL.revokeObjectURL(photoUrl); setPhotoUrl(null); setPhotoBlob(null); }, [photoUrl]);
  return { capture, photoUrl, photoBlob, flash, clear, canvasRef };
}
