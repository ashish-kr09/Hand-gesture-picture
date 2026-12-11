export type Vec3 = { x: number; y: number; z: number };
export type GestureName = 'none' | 'open_palm' | 'fist' | 'peace' | 'thumbs_up' | 'point';
export type Phase = 'IDLE' | 'ARMED' | 'COUNTDOWN' | 'CAPTURE' | 'PREVIEW';
export type FilterName = 'Original' | 'Neon' | 'Retro Film' | 'Anime Outline' | 'Glitch' | 'B&W';
export type FrameName = 'None' | 'Neon Border' | 'Film Strip' | 'Polaroid' | 'Holographic';
export interface Settings {
  holdMs: number; sensitivity: number; sound: boolean; theme: 'dark' | 'light';
  language: 'en' | 'es' | 'hi' | 'fr'; showGuide: boolean;
}
export interface Selfie {
  id: string; url: string; thumb?: string; filter: string; gesture: string;
  favourite: boolean; createdAt: string; frame?: string; sticker?: string;
}
export interface HandResult {
  landmarks: Vec3[] | null; landmarks3D?: Vec3[] | null; handedness?: string;
  extended: boolean[]; count: number; gesture: GestureName; palmCenter: { x: number; y: number } | null;
  fps: number;
}
export const HAND_CONNECTIONS: [number, number][] = [
  [0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],
  [9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17],
];
export const FINGERS = [
  { name: 'Thumb', tip: 4, pip: 2, mcp: 1 },
  { name: 'Index', tip: 8, pip: 6, mcp: 5 },
  { name: 'Middle', tip: 12, pip: 10, mcp: 9 },
  { name: 'Ring', tip: 16, pip: 14, mcp: 13 },
  { name: 'Pinky', tip: 20, pip: 18, mcp: 17 },
];
