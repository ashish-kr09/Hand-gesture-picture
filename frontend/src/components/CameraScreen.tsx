import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { HandResult, FilterName, Settings } from '../types';
import { HAND_CONNECTIONS } from '../types';
import { FILTERS, filterClass } from '../lib/filters';
import { ParticleBurst } from './ParticleBurst';
import { sounds } from '../lib/sound';

interface Props {
  videoRef: { current: HTMLVideoElement | null };
  hand: HandResult;
  phase: string; displayCount: number; armProgress: number;
  filter: FilterName; setFilter: (f: FilterName) => void;
  flash: boolean; settings: Settings;
  onManualArm: () => void; onManualFold: () => void; onManualCapture: () => void;
  onExit: () => void; onGuide: () => void; modelStatus: string;
}

export function CameraScreen({ videoRef, hand, phase, displayCount, armProgress, filter, setFilter, flash, settings, onManualArm, onManualFold, onManualCapture, onExit, onGuide, modelStatus }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [burst, setBurst] = useState(false);
  const prevPhase = useRef(phase);
  useEffect(() => { if (phase === 'CAPTURE' && prevPhase.current !== 'CAPTURE') { setBurst(true); const t = setTimeout(() => setBurst(false), 900); return () => clearTimeout(t); } prevPhase.current = phase; }, [phase]);

  // Neon skeleton overlay (mirrored to match selfie view)
  useEffect(() => {
    const canvas = canvasRef.current, video = videoRef.current; if (!canvas || !video) return;
    const ctx = canvas.getContext('2d'); if (!ctx) return;
    canvas.width = video.videoWidth || 640; canvas.height = video.videoHeight || 480;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const lm = hand.landmarks; if (!lm) return;
    const X = (x: number) => (1 - x) * canvas.width, Y = (y: number) => y * canvas.height;
    ctx.lineWidth = Math.max(2, canvas.width / 320); ctx.strokeStyle = '#22d3ee'; ctx.shadowColor = '#e879f9'; ctx.shadowBlur = 12;
    HAND_CONNECTIONS.forEach(([a, b]) => { ctx.beginPath(); ctx.moveTo(X(lm[a].x), Y(lm[a].y)); ctx.lineTo(X(lm[b].x), Y(lm[b].y)); ctx.stroke(); });
    ctx.shadowBlur = 0;
    lm.forEach((p, i) => {
      const isTip = [4, 8, 12, 16, 20].includes(i);
      ctx.fillStyle = isTip ? (hand.extended[[4,8,12,16,20].indexOf(i)] ? '#e879f9' : '#64748b') : '#22d3ee';
      ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), isTip ? 7 : 4, 0, Math.PI * 2); ctx.fill();
    });
  }, [hand, videoRef]);

  const ringR = 44, circ = 2 * Math.PI * ringR;
  return (
    <div className="fixed inset-0 bg-black overflow-hidden select-none">
      <video ref={videoRef} autoPlay playsInline muted className={`absolute inset-0 w-full h-full object-cover -scale-x-100 ${filterClass(filter)}`} aria-label="Camera feed (mirrored)" />
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden />
      <AnimatePresence>{flash && <motion.div className="absolute inset-0 bg-white z-40" initial={{ opacity: 1 }} animate={{ opacity: 0 }} exit={{ opacity: 0 }} transition={{ duration: .25 }} />}</AnimatePresence>
      <ParticleBurst active={burst} />

      {/* Top bar */}
      <div className="absolute top-0 inset-x-0 z-20 flex items-center justify-between p-3 sm:p-4">
        <button className="btn-ghost !px-3" onClick={onExit} aria-label="Exit camera">← Exit</button>
        <div className="glass rounded-full px-3 py-1 text-xs flex gap-2 items-center">
          <span className={hand.landmarks ? 'text-emerald-300' : 'text-amber-300'}>● {hand.landmarks ? `${hand.gesture} · ${hand.count} fingers` : 'No hand'}</span>
          <span className="opacity-60">{hand.fps} fps · {modelStatus}</span>
        </div>
        <button className="btn-ghost !px-3" onClick={onGuide}>🖐️ Guide</button>
      </div>

      {/* Centre: arm ring + countdown number */}
      <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none">
        <div className="relative w-36 h-36 flex items-center justify-center">
          <svg className="absolute inset-0 -rotate-90" viewBox="0 0 100 100" aria-hidden>
            <circle cx="50" cy="50" r={ringR} fill="none" stroke="rgba(255,255,255,.2)" strokeWidth="5" />
            <circle cx="50" cy="50" r={ringR} fill="none" stroke="#22d3ee" strokeWidth="5" strokeLinecap="round"
              strokeDasharray={circ} strokeDashoffset={circ * (1 - (phase === 'COUNTDOWN' ? 1 : armProgress))} style={{ filter: 'drop-shadow(0 0 8px #22d3ee)' }} />
          </svg>
          <AnimatePresence mode="popLayout">
            {phase === 'COUNTDOWN' ? (
              <motion.span key={displayCount} className="font-display text-7xl font-extrabold text-white drop-shadow-[0_0_20px_#e879f9]"
                initial={{ scale: 1.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: .6, opacity: 0 }}
                transition={{ type: 'spring', stiffness: 500, damping: 18 }} aria-live="polite" aria-label={`Countdown ${displayCount}`}>{displayCount}</motion.span>
            ) : phase === 'CAPTURE' ? (
              <motion.span key="cap" className="text-5xl" initial={{ scale: .5 }} animate={{ scale: 1.4 }}>📸</motion.span>
            ) : (
              <motion.span key="hint" className="text-center text-sm px-4" animate={{ opacity: [0.6, 1, 0.6] }} transition={{ repeat: Infinity, duration: 1.4 }}>
                {phase === 'ARMED' ? 'Hold open palm…' : '🖐️ Open palm to arm'}
              </motion.span>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Bottom: filter chips + accessibility fallback buttons */}
      <div className="absolute bottom-0 inset-x-0 z-20 p-3 sm:p-5 bg-gradient-to-t from-black/80 to-transparent">
        <div className="flex gap-2 overflow-x-auto pb-2 justify-start sm:justify-center" role="radiogroup" aria-label="Filter">
          {FILTERS.map(f => (
            <button key={f} role="radio" aria-checked={filter === f} onClick={() => { setFilter(f); if (settings.sound) sounds.cycle(); }}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold border transition ${filter === f ? 'bg-cyan-300 text-black border-cyan-300' : 'glass'}`}>{f}</button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2 justify-center mt-1" aria-label="Accessibility gesture buttons">
          <button className="btn-ghost text-sm" onClick={onManualArm}>🖐️ Arm (O)</button>
          <button className="btn-ghost text-sm" onClick={onManualFold}>🤟 Fold −1 (↓)</button>
          <button className="btn-neon text-sm !px-4 !py-2" onClick={onManualCapture}>✊ Capture (C)</button>
        </div>
        <p className="text-center text-[11px] opacity-70 mt-2">Peace cycles filters · then close your fist to snap · {phase}</p>
      </div>
    </div>
  );
}
