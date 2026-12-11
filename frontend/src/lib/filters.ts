import type { FilterName, FrameName } from '../types';
export const FILTERS: FilterName[] = ['Original', 'Neon', 'Retro Film', 'Anime Outline', 'Glitch', 'B&W'];
export const FRAMES: FrameName[] = ['None', 'Neon Border', 'Film Strip', 'Polaroid', 'Holographic'];
export const STICKERS = ['✨', '🖐️', '⭐', '🫧', '💜', '📸', '🦋', '🔥'];
export const filterClass = (f: string) =>
  f === 'Neon' ? 'filter-neon' : f === 'Retro Film' ? 'filter-retro' : f === 'Anime Outline' ? 'filter-anime'
  : f === 'Glitch' ? 'filter-glitch' : f === 'B&W' ? 'filter-bw' : '';
export const frameClass = (f: string) =>
  f === 'Neon Border' ? 'ring-8 ring-cyan-300 shadow-neon rounded-[2rem]'
  : f === 'Film Strip' ? 'border-y-[18px] border-black rounded-sm'
  : f === 'Polaroid' ? 'bg-white p-4 pb-14 rounded-sm shadow-2xl'
  : f === 'Holographic' ? 'ring-8 ring-fuchsia-400/70 bg-gradient-to-tr from-cyan-400/20 via-transparent to-fuchsia-400/20 rounded-[2rem]'
  : '';
/** Bake CSS filter onto canvas so downloads look like the preview. */
export function bakeFilter(canvas: HTMLCanvasElement, filter: string) {
  const ctx = canvas.getContext('2d'); if (!ctx) return;
  const map: Record<string, string> = {
    'Neon': 'saturate(1.8) contrast(1.25) brightness(1.08)', 'Retro Film': 'sepia(.55) saturate(1.2)',
    'Anime Outline': 'contrast(1.6) saturate(2.2) brightness(1.12)', 'B&W': 'grayscale(1) contrast(1.2)',
    'Glitch': 'saturate(2) contrast(1.3)',
  };
  if (map[filter]) { ctx.filter = map[filter]; ctx.drawImage(canvas, 0, 0); ctx.filter = 'none'; }
  if (filter === 'Glitch') {
    for (let i = 0; i < 5; i++) { const y = Math.random() * canvas.height, h = 8 + Math.random() * 24;
      ctx.drawImage(canvas, 0, y, canvas.width, h, (Math.random() - .5) * 30, y, canvas.width, h); }
  }
}
