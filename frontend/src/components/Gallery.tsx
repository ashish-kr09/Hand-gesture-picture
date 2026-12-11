import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { api, localGallery } from '../lib/api';
import { filterClass } from '../lib/filters';
import type { Selfie } from '../types';

const toSelfie = (s: any): Selfie => ({
  id: String(s.id), url: s.url ?? s.image_url ?? s.localUrl, thumb: s.thumb_url, filter: s.filter_name ?? s.filter ?? 'Original',
  gesture: s.gesture_used ?? s.gesture ?? '', favourite: !!s.favourite, createdAt: s.created_at ?? s.createdAt ?? '',
});

export function Gallery({ onBack, loggedIn }: { onBack: () => void; loggedIn: boolean }) {
  const [items, setItems] = useState<Selfie[]>([]);
  const [favOnly, setFavOnly] = useState(false);
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      if (loggedIn) { const r = await api.listSelfies(favOnly); setItems((r.items ?? r).map(toSelfie)); }
      else { const all = localGallery.all().map(toSelfie); setItems(favOnly ? all.filter(i => i.favourite) : all); }
    } catch { setItems(localGallery.all().map(toSelfie)); setMsg('Backend unreachable — showing local gallery.'); }
    finally { setLoading(false); }
  }, [favOnly, loggedIn]);
  useEffect(() => { load(); }, [load]);

  const toggleFav = async (s: Selfie) => {
    setItems(prev => prev.map(i => i.id === s.id ? { ...i, favourite: !i.favourite } : i));
    if (loggedIn) await api.setFavourite(s.id, !s.favourite).catch(() => localGallery.toggleFav(s.id)); else localGallery.toggleFav(s.id);
  };
  const del = async (s: Selfie) => {
    if (!confirm('Delete this selfie permanently?')) return;
    setItems(prev => prev.filter(i => i.id !== s.id));
    if (loggedIn) await api.deleteSelfie(s.id).catch(() => {}); localGallery.remove(s.id);
  };
  const enhance = async (s: Selfie) => {
    setMsg('Enhancing…');
    try { const r = await api.enhance(s.id, ['denoise', 'auto_brightness', 'background_blur']); setItems(prev => prev.map(i => i.id === s.id ? { ...i, url: r.image_url ?? r.url ?? i.url } : i)); setMsg('✨ Enhanced: denoise + brightness + background blur'); }
    catch { setMsg('Enhance needs a saved (server) selfie — log in and save first.'); }
  };

  return (
    <main className="min-h-screen px-4 py-6 max-w-6xl mx-auto">
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <button className="btn-ghost" onClick={onBack}>← Back</button>
        <h2 className="font-display text-3xl flex-1">🖼️ Gallery</h2>
        <label className="glass rounded-full px-3 py-2 text-sm flex gap-2 items-center cursor-pointer">
          <input type="checkbox" checked={favOnly} onChange={e => setFavOnly(e.target.checked)} /> ♥ Favourites only
        </label>
        <button className="btn-ghost text-sm" onClick={load}>↻ Refresh</button>
      </div>
      {msg && <p className="text-sm text-cyan-200 mb-3" role="status">{msg}</p>}
      {!loggedIn && <p className="text-xs opacity-70 mb-3">Guest mode: photos live in this browser (localStorage). Log in from Settings to sync to the backend gallery.</p>}
      {loading ? <p>Loading…</p> : items.length === 0 ? (
        <div className="glass rounded-3xl p-10 text-center">No selfies yet. <button className="underline text-cyan-300" onClick={onBack}>Take one →</button></div>
      ) : (
        <div className="columns-2 md:columns-3 lg:columns-4 gap-4 [&>*]:mb-4">
          {items.map((s, i) => (
            <motion.figure key={s.id} className="break-inside-avoid glass rounded-2xl overflow-hidden" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * .04 }}>
              <img src={s.thumb ?? s.url} alt={`Selfie saved ${s.createdAt}`} className={`w-full ${filterClass(s.filter)}`} loading="lazy" />
              <figcaption className="p-2 text-xs flex flex-wrap gap-1 items-center justify-between">
                <span className="opacity-80">{s.filter}{s.gesture ? ` · via ${s.gesture}` : ''}<br />{new Date(s.createdAt).toLocaleString()}</span>
                <span className="flex gap-1">
                  <button onClick={() => toggleFav(s)} aria-label="Toggle favourite" className="rounded-full bg-white/10 px-2 py-1">{s.favourite ? '♥' : '🤍'}</button>
                  <button onClick={() => enhance(s)} aria-label="Enhance with OpenCV" className="rounded-full bg-white/10 px-2 py-1">✨</button>
                  <a href={s.url} download="foldsnap.jpg" aria-label="Download" className="rounded-full bg-white/10 px-2 py-1">⬇️</a>
                  <button onClick={() => del(s)} aria-label="Delete" className="rounded-full bg-white/10 px-2 py-1">🗑️</button>
                </span>
              </figcaption>
            </motion.figure>
          ))}
        </div>
      )}
    </main>
  );
}
