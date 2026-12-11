import { useEffect, useRef, useState } from 'react';
import type { HandResult } from '../types';
import { analyseHand, Smoother } from '../lib/fingerLogic';

const empty: HandResult = { landmarks: null, extended: [false,false,false,false,false], count: 0, gesture: 'none', palmCenter: null, fps: 0 };

/**
 * MediaPipe HandLandmarker via GPU delegate, throttled to ~30fps with rAF
 * (UI stays at 60fps). Landmarks are moving-average smoothed.
 * NOTE: detection runs on the main thread here for simplicity and to share
 * the <video> element; src/workers/handWorker.ts is the Web-Worker variant
 * (post frames via OffscreenCanvas / ImageBitmap) — swap `run` to postMessage
 * if profiling shows main-thread jank on low-end devices.
 */
export function useHandTracking(videoRef: React.RefObject<HTMLVideoElement | null>, enabled: boolean, sensitivity: number) {
  const [result, setResult] = useState<HandResult>(empty);
  const [modelError, setModelError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const landmarkerRef = useRef<any>(null);
  const smootherRef = useRef(new Smoother(4));
  const resultRef = useRef<HandResult>(empty);
  const sensRef = useRef(sensitivity); sensRef.current = sensitivity;

  useEffect(() => {
    if (!enabled || landmarkerRef.current) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision');
        const vision = await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm');
        const lm = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
            delegate: 'GPU',
          },
          runningMode: 'VIDEO', numHands: 1,
          minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5,
        });
        if (!cancelled) landmarkerRef.current = lm;
      } catch (e: any) {
        if (!cancelled) setModelError(`Hand model failed to load (${e?.message ?? e}). Check connection — accessibility buttons still work.`);
      } finally { if (!cancelled) setLoading(false); }
    })();
    return () => { cancelled = true; };
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    let raf = 0, last = 0, lastVideoTime = -1, frames = 0, fpsAt = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 33) return; // ~30fps inference
      last = now;
      const video = videoRef.current, lm = landmarkerRef.current;
      if (!video || !lm || video.readyState < 2 || video.currentTime === lastVideoTime) return;
      lastVideoTime = video.currentTime;
      try {
        const out = lm.detectForVideo(video, now);
        const raw = out?.landmarks?.[0] ?? null;
        const smoothed = smootherRef.current.push(raw);
        const a = analyseHand(smoothed, sensRef.current);
        frames++;
        if (now - fpsAt >= 1000) { resultRef.current = { ...resultRef.current, fps: frames }; frames = 0; fpsAt = now; }
        const next: HandResult = {
          landmarks: smoothed, extended: a.extended, count: a.count, gesture: a.gesture,
          palmCenter: smoothed ? { x: smoothed[9].x, y: smoothed[9].y } : null, fps: resultRef.current.fps,
        };
        resultRef.current = next; setResult(next);
      } catch { /* transient frame errors are ignored */ }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [enabled, videoRef]);

  return { result, loading, modelError, hasModel: !!landmarkerRef.current };
}
