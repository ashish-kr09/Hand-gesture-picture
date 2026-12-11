import { motion, AnimatePresence } from 'framer-motion';

const ITEMS = [
  { icon: '🖐️', label: 'Open palm', desc: 'Hold 1s to arm', key: 'O' },
  { icon: '🤟', label: 'Fold fingers', desc: 'Countdown drops', key: '↓' },
  { icon: '✊', label: 'Fist', desc: 'Capture!', key: 'C' },
  { icon: '✌️', label: 'Peace', desc: 'Cycle filter', key: 'F' },
  { icon: '👍', label: 'Thumbs up', desc: 'Save selfie', key: 'S' },
  { icon: '↩️', label: 'Palm → Fist <2s', desc: 'Retake', key: 'R' },
];

export function GestureGuide({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} role="dialog" aria-modal="true" aria-label="Gesture guide">
          <motion.div className="glass rounded-3xl p-6 max-w-lg w-full" initial={{ scale: .9, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: .95 }}>
            <div className="flex justify-between items-center mb-4">
              <h2 className="font-display text-xl">Gesture Guide</h2>
              <button onClick={onClose} className="btn-ghost !px-3 !py-1" aria-label="Close guide">✕</button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {ITEMS.map((g, i) => (
                <motion.div key={g.label} className="rounded-2xl bg-white/5 border border-white/10 p-3 text-center"
                  initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * .07 }}>
                  <motion.div className="text-4xl" animate={{ y: [0, -6, 0] }} transition={{ repeat: Infinity, duration: 1.6, delay: i * .15 }}>{g.icon}</motion.div>
                  <div className="font-semibold text-sm mt-1">{g.label}</div>
                  <div className="text-xs opacity-70">{g.desc}</div>
                  <kbd className="text-[10px] opacity-50">key: {g.key}</kbd>
                </motion.div>
              ))}
            </div>
            <p className="text-xs opacity-70 mt-4">No camera? Every gesture has a button / keyboard shortcut on the camera screen. Video never leaves your browser.</p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
