import { motion } from 'framer-motion';

export function Landing({ onStart, onGuide, onGallery, onTrain, onSettings, permError }: {
  onStart: () => void; onGuide: () => void; onGallery: () => void; onTrain: () => void; onSettings: () => void; permError?: string | null;
}) {
  return (
    <main className="min-h-screen relative flex flex-col items-center justify-center text-center px-4 py-10 overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_#164e63_0%,_#070812_55%)]" aria-hidden />
      <div className="absolute -top-24 left-1/4 w-96 h-96 rounded-full bg-cyan-500/20 blur-3xl" aria-hidden />
      <div className="absolute bottom-0 right-1/4 w-96 h-96 rounded-full bg-fuchsia-500/20 blur-3xl" aria-hidden />
      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} className="relative z-10 max-w-2xl">
        {/* Glowing hand outline */}
        <motion.svg viewBox="0 0 200 200" className="w-44 h-44 mx-auto animate-float drop-shadow-[0_0_25px_rgba(34,211,238,.7)]"
          animate={{ rotate: [0, -4, 4, 0] }} transition={{ repeat: Infinity, duration: 5 }} aria-label="Glowing hand outline">
          <path d="M100 180 L100 70 M100 70 L70 40 M100 70 L100 30 M100 70 L130 35 M100 70 L155 55 M100 100 L60 90 M100 120 L55 115"
            stroke="#22d3ee" strokeWidth="7" strokeLinecap="round" fill="none" />
          <circle cx="100" cy="180" r="10" fill="#e879f9" />
          <circle cx="70" cy="40" r="7" fill="#22d3ee" /><circle cx="100" cy="30" r="7" fill="#e879f9" />
          <circle cx="130" cy="35" r="7" fill="#22d3ee" /><circle cx="155" cy="55" r="7" fill="#e879f9" />
        </motion.svg>
        <h1 className="font-display text-5xl sm:text-6xl font-extrabold bg-gradient-to-r from-cyan-300 via-white to-fuchsia-400 bg-clip-text text-transparent">FoldSnap</h1>
        <p className="mt-3 text-lg opacity-85">Open your hand to begin — then fold your fingers to click.</p>
        <div className="glass rounded-2xl p-4 mt-6 text-left text-sm leading-relaxed">
          <strong>🔒 Private by design.</strong> FoldSnap asks for camera permission only to track your 21 hand landmarks
          with MediaPipe <em>in your browser</em>. No video is ever uploaded or stored — only a still photo you choose to save reaches the server.
        </div>
        {permError && <p className="mt-4 text-amber-300 text-sm" role="alert">{permError}</p>}
        <div className="flex flex-wrap gap-3 justify-center mt-7">
          <button className="btn-neon text-lg" onClick={onStart}>📸 Start Camera</button>
          <button className="btn-ghost" onClick={onGuide}>🖐️ Gesture Guide</button>
        </div>
        <div className="flex flex-wrap gap-2 justify-center mt-4">
          <button className="btn-ghost !py-2 text-sm" onClick={onGallery}>🖼️ Gallery</button>
          <button className="btn-ghost !py-2 text-sm" onClick={onTrain}>🎓 Train Your Gesture</button>
          <button className="btn-ghost !py-2 text-sm" onClick={onSettings}>⚙️ Settings</button>
        </div>
        <p className="mt-6 text-xs opacity-60">Keyboard: <kbd>O</kbd> arm · <kbd>↓</kbd> fold · <kbd>C</kbd> capture · <kbd>F</kbd> filter · <kbd>S</kbd> save · <kbd>R</kbd> retake · <kbd>G</kbd> guide</p>
        <p className="text-xs opacity-60 mt-1">Flow: Open palm (hold) → ARMED → fold fingers to count down → ✊ fist = capture → 👍 save</p>
      </motion.div>
    </main>
  );
}
