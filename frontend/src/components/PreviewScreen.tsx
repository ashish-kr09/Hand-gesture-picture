import { useState } from 'react';
import { motion } from 'framer-motion';
import { FILTERS, FRAMES, STICKERS, filterClass, frameClass } from '../lib/filters';
import type { FilterName, FrameName } from '../types';

export function PreviewScreen({ url, filter, setFilter, onDownload, onSave, onShare, onRetake, onGallery, savedMsg }: {
  url: string; filter: FilterName; setFilter: (f: FilterName) => void;
  onDownload: () => void; onSave: () => void; onShare: () => Promise<string | null>; onRetake: () => void; onGallery: () => void; savedMsg: string;
}) {
  const [frame, setFrame] = useState<FrameName>('None');
  const [sticker, setSticker] = useState('');
  const [shareLink, setShareLink] = useState('');
  return (
    <main className="min-h-screen bg-[radial-gradient(ellipse_at_top,_#2e1065,#070812_60%)] px-4 py-6 flex flex-col items-center">
      <h2 className="font-display text-3xl mb-1">✨ Got it!</h2>
      <p className="text-sm opacity-70 mb-4">👍 thumbs up = save · ✌️ peace = next filter · palm→fist = retake</p>
      <motion.div initial={{ scale: .85, opacity: 0, rotate: -2 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 180, damping: 18 }}
        className={`relative max-w-sm w-full overflow-hidden ${frameClass(frame)}`}>
        <img src={url} alt="Captured selfie preview" className={`w-full ${filterClass(filter)}`} />
        {sticker && <span className="absolute bottom-3 left-3 text-5xl drop-shadow-lg" aria-hidden>{sticker}</span>}
        {filter === 'Glitch' && <span className="absolute inset-0 mix-blend-screen opacity-30 bg-[linear-gradient(180deg,#f0f_0%,transparent_30%,#0ff_70%,transparent)]" aria-hidden />}
      </motion.div>

      <section className="glass rounded-3xl p-4 mt-5 w-full max-w-xl" aria-label="Filter options">
        <h3 className="font-semibold mb-2 text-sm">Filter</h3>
        <div className="flex flex-wrap gap-2">
          {FILTERS.map(f => <button key={f} onClick={() => setFilter(f)} aria-pressed={filter === f}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold ${filter === f ? 'bg-cyan-300 text-black' : 'bg-white/10'}`}>{f}</button>)}
        </div>
        <h3 className="font-semibold mt-4 mb-2 text-sm">Frame</h3>
        <div className="flex flex-wrap gap-2">
          {FRAMES.map(f => <button key={f} onClick={() => setFrame(f)} aria-pressed={frame === f}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold ${frame === f ? 'bg-fuchsia-400 text-black' : 'bg-white/10'}`}>{f}</button>)}
        </div>
        <h3 className="font-semibold mt-4 mb-2 text-sm">Sticker</h3>
        <div className="flex gap-2 flex-wrap">
          {STICKERS.map(s => <button key={s} onClick={() => setSticker(s === sticker ? '' : s)} aria-label={`Sticker ${s}`} className={`text-2xl rounded-xl p-1.5 ${sticker === s ? 'bg-cyan-300/40 ring-2 ring-cyan-300' : 'bg-white/5'}`}>{s}</button>)}
          <button onClick={() => setSticker('')} className="text-xs glass rounded-full px-3">None</button>
        </div>
      </section>

      {savedMsg && <p className="mt-3 text-emerald-300 text-sm" role="status">{savedMsg}</p>}
      {shareLink && <p className="mt-3 text-sm break-all glass rounded-full px-4 py-2">🔗 <a className="underline text-cyan-300" href={shareLink} target="_blank" rel="noreferrer">{shareLink}</a> <button onClick={() => { navigator.clipboard?.writeText(shareLink); }} className="underline ml-1">copy</button></p>}

      <div className="flex flex-wrap gap-2 justify-center mt-5">
        <button className="btn-neon" onClick={onSave}>👍 Save to Gallery (S)</button>
        <button className="btn-ghost" onClick={onDownload}>⬇️ Download</button>
        <button className="btn-ghost" onClick={async () => { const l = await onShare(); if (l) setShareLink(l); }}>🔗 Share</button>
        <button className="btn-ghost" onClick={onRetake}>↩️ Retake (R)</button>
        <button className="btn-ghost" onClick={onGallery}>🖼️ Gallery</button>
      </div>
      <p className="text-xs opacity-60 mt-3">Buttons mirror every gesture — no hand needed.</p>
    </main>
  );
}
