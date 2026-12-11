import type { Vec3, GestureName } from '../types';
import { FINGERS } from '../types';

const dist = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** Normalised landmarks for ML: translate to wrist, scale by palm size (wrist→middle_mcp). */
export function normaliseLandmarks(pts: Vec3[]): number[] {
  if (pts.length < 21) return [];
  const w = pts[0];
  const translated = pts.map(p => ({ x: p.x - w.x, y: p.y - w.y, z: (p.z ?? 0) - (w.z ?? 0) }));
  const scale = dist(translated[0], translated[9]) || 1e-6;
  return translated.flatMap(p => [p.x / scale, p.y / scale, p.z / scale]);
}

/**
 * Finger-extended logic.
 * Non-thumb: tip farther from wrist than PIP (scaled by sensitivity threshold).
 * Thumb: handled separately — tip farther from pinky MCP and from index MCP than thumb IP.
 * `sensitivity` 0..1 maps to a ratio threshold (lower = more forgiving).
 */
export function analyseHand(pts: Vec3[] | null, sensitivity = 25): { extended: boolean[]; count: number; gesture: GestureName } {
  if (!pts || pts.length < 21) return { extended: [false,false,false,false,false], count: 0, gesture: 'none' };
  const wrist = pts[0];
  const t = 1.02 + (sensitivity / 100) * 0.25; // 1.02 (very sensitive) .. 1.275 (strict)
  const ext: boolean[] = FINGERS.map((f, i) => {
    if (i === 0) {
      const dTipPinky = dist(pts[4], pts[17]);
      const dIpPinky = dist(pts[2], pts[17]);
      const dTipIndex = dist(pts[4], pts[5]);
      return dTipPinky > dIpPinky * (t - 0.08) && dTipIndex > dist(pts[4], pts[0]) * 0.32;
    }
    return dist(pts[f.tip], wrist) > dist(pts[f.pip], wrist) * t;
  });
  const count = ext.filter(Boolean).length;
  const [thumb, index, middle, ring, pinky] = ext;
  let gesture: GestureName = 'none';
  if (count >= 4) gesture = 'open_palm';
  else if (count === 0) gesture = 'fist';
  else if (!thumb && index && middle && !ring && !pinky) gesture = 'peace';
  else if (thumb && !index && !middle && !ring && !pinky && pts[4].y < pts[2].y) gesture = 'thumbs_up';
  else if (!thumb && index && !middle && !ring && !pinky) gesture = 'point';
  return { extended: ext, count, gesture };
}

/** Simple moving-average smoother to kill MediaPipe jitter. */
export class Smoother {
  private buf: Vec3[][] = [];
  constructor(private window = 4) {}
  push(pts: Vec3[] | null): Vec3[] | null {
    if (!pts) { this.buf = []; return null; }
    this.buf.push(pts.map(p => ({ ...p })));
    if (this.buf.length > this.window) this.buf.shift();
    return pts.map((_, i) => ({
      x: this.buf.reduce((s, f) => s + f[i].x, 0) / this.buf.length,
      y: this.buf.reduce((s, f) => s + f[i].y, 0) / this.buf.length,
      z: this.buf.reduce((s, f) => s + (f[i].z ?? 0), 0) / this.buf.length,
    }));
  }
  reset() { this.buf = []; }
}
