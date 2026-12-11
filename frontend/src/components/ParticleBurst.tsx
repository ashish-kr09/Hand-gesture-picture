import { useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

export function ParticleBurst({ active }: { active: boolean }) {
  const parts = useMemo(() => Array.from({ length: 28 }, (_, i) => {
    const a = (i / 28) * Math.PI * 2;
    return { x: Math.cos(a) * (90 + Math.random() * 120), y: Math.sin(a) * (90 + Math.random() * 120), c: ['#22d3ee', '#e879f9', '#facc15'][i % 3], s: 4 + Math.random() * 6 };
  }), []);
  return (
    <AnimatePresence>
      {active && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-30" aria-hidden>
          {parts.map((p, i) => (
            <motion.span key={i} className="absolute rounded-full" style={{ width: p.s, height: p.s, background: p.c }}
              initial={{ x: 0, y: 0, opacity: 1, scale: 1 }} animate={{ x: p.x, y: p.y, opacity: 0, scale: .3 }} exit={{ opacity: 0 }} transition={{ duration: .8, ease: 'easeOut' }} />
          ))}
        </div>
      )}
    </AnimatePresence>
  );
}
