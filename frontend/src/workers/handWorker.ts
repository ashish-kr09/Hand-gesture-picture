/**
 * Web Worker variant of hand tracking (swap-in for low-end devices).
 * The main thread posts ImageBitmap frames; this worker would run
 * HandLandmarker (@mediapipe/tasks-vision supports WASM in workers) and
 * post back smoothed landmarks. Kept as a typed shim so the Vite worker
 * bundle builds; useHandTracking currently runs inline (see its NOTE).
 */
self.onmessage = (e: MessageEvent) => {
  const { type, bitmap } = e.data ?? {};
  if (type === 'frame' && bitmap) {
    // Placeholder: echo dimensions back. Replace with HandLandmarker.detect(bitmap).
    (self as unknown as Worker).postMessage({ type: 'landmarks', landmarks: null, width: bitmap.width, height: bitmap.height });
    bitmap.close?.();
  }
};
export {};
