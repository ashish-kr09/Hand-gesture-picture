import { useEffect, useState } from 'react';
import { api, getTokens, setTokens } from '../lib/api';
import type { Settings as S } from '../types';

export function Settings({ settings, setSettings, user, setUser, onBack, onGuide }: {
  settings: S; setSettings: (s: S) => void; user: any; setUser: (u: any) => void; onBack: () => void; onGuide: () => void;
}) {
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [msg, setMsg] = useState('');
  const up = (patch: Partial<S>) => { const n = { ...settings, ...patch }; setSettings(n); if (user) api.putSettings(n as any).catch(() => {}); };
  useEffect(() => { if (user) api.getSettings().then(r => { if (r && !r.error) setSettings({ ...settings, ...r }); }).catch(() => {}); // eslint-disable-next-line
  }, [user]);

  const auth = async (mode: 'login' | 'register') => {
    try {
      const r: any = mode === 'login' ? await api.login(email, password) : await api.register(email, password);
      setTokens(r); const me = await api.me().catch(() => r.user ?? { email }); setUser(me); setMsg(`✅ Signed in as ${me.email}`);
    } catch (e: any) { setMsg(`❌ ${e.message} — is the backend running at VITE_API_URL?`); }
  };
  const wipe = async () => {
    if (!confirm('Delete ALL your selfies, gestures, samples and account data? This cannot be undone.')) return;
    try { if (user) await api.deleteAllData(); localStorage.removeItem('foldsnap_gallery_local'); localStorage.removeItem('foldsnap_samples'); setMsg('🗑️ All data deleted.'); }
    catch (e: any) { setMsg(`❌ ${e.message}`); }
  };

  return (
    <main className="min-h-screen px-4 py-6 max-w-2xl mx-auto">
      <div className="flex items-center gap-3 mb-4"><button className="btn-ghost" onClick={onBack}>← Back</button><h2 className="font-display text-3xl">⚙️ Settings</h2></div>

      <section className="glass rounded-3xl p-5 space-y-5">
        <div>
          <label className="font-semibold text-sm" htmlFor="hold">Open-palm hold time: {settings.holdMs}ms</label>
          <input id="hold" type="range" min={300} max={3000} step={100} value={settings.holdMs} onChange={e => up({ holdMs: +e.target.value })} className="w-full" />
          <span className="text-xs opacity-60">How long to hold an open palm before ARMED (default 1000ms).</span>
        </div>
        <div>
          <label className="font-semibold text-sm" htmlFor="sens">Sensitivity: {settings.sensitivity}</label>
          <input id="sens" type="range" min={0} max={100} value={settings.sensitivity} onChange={e => up({ sensitivity: +e.target.value })} className="w-full" />
          <span className="text-xs opacity-60">Higher = stricter finger detection · lower = forgiving (small hands / far camera).</span>
        </div>
        <div className="flex flex-wrap gap-4">
          <label className="flex gap-2 items-center"><input type="checkbox" checked={settings.sound} onChange={e => up({ sound: e.target.checked })} /> 🔊 Sound</label>
          <label className="flex gap-2 items-center">Theme
            <select aria-label="Theme" className="bg-slate-800 rounded-full px-3 py-1" value={settings.theme} onChange={e => up({ theme: e.target.value as S['theme'] })}>
              <option value="dark">🌙 Dark</option><option value="light">☀️ Light</option></select></label>
          <label className="flex gap-2 items-center">Language
            <select aria-label="Language" className="bg-slate-800 rounded-full px-3 py-1" value={settings.language} onChange={e => up({ language: e.target.value as S['language'] })}>
              <option value="en">English</option><option value="es">Español</option><option value="hi">हिन्दी</option><option value="fr">Français</option></select></label>
          <label className="flex gap-2 items-center"><input type="checkbox" checked={settings.showGuide} onChange={e => up({ showGuide: e.target.checked })} /> Show gesture guide</label>
        </div>
        <button className="btn-ghost" onClick={onGuide}>🖐️ Open gesture cheat sheet</button>
      </section>

      <section className="glass rounded-3xl p-5 mt-4" aria-label="Account">
        <h3 className="font-display text-xl mb-2">Account {user ? `(signed in as ${user.email})` : '(guest)'}</h3>
        {user ? (
          <div className="flex gap-2 flex-wrap">
            <button className="btn-ghost" onClick={async () => { const a = await api.analytics().catch(() => null); setMsg(a ? `📊 Top gestures: ${JSON.stringify(a.most_used_gestures ?? {})} · selfies/day: ${JSON.stringify(a.selfies_per_day ?? {})} · avg countdown ${(a.average_countdown_ms ?? 0).toFixed(0)}ms` : 'Analytics unavailable'); }}>📊 My analytics</button>
            <button className="btn-ghost" onClick={() => { setTokens(null); setUser(null); setMsg('Signed out (local gallery kept).'); }}>Sign out</button>
          </div>
        ) : (
          <form className="flex flex-wrap gap-2" onSubmit={e => e.preventDefault()}>
            <label className="sr-only" htmlFor="em">Email</label><input id="em" type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" className="bg-black/40 rounded-full px-4 py-2 flex-1 min-w-[180px]" />
            <label className="sr-only" htmlFor="pw">Password</label><input id="pw" type="password" required minLength={8} value={password} onChange={e => setPassword(e.target.value)} placeholder="Password (8+ chars)" className="bg-black/40 rounded-full px-4 py-2 flex-1 min-w-[180px]" />
            <button className="btn-neon !py-2" onClick={() => auth('login')}>Log in</button>
            <button className="btn-ghost" onClick={() => auth('register')}>Register</button>
          </form>
        )}
        {msg && <p className="text-sm mt-3 break-words" role="status">{msg}</p>}
        <p className="text-xs opacity-60 mt-2">Guest mode works fully offline: photos &amp; training samples stay in your browser.</p>
      </section>

      <section className="rounded-3xl p-5 mt-4 border border-red-400/40 bg-red-500/10">
        <h3 className="font-semibold text-red-200">Danger zone</h3>
        <p className="text-sm opacity-80">Delete all my data — selfies, gesture samples, models, settings and (server) account.</p>
        <button className="btn-ghost mt-2 !border-red-300 text-red-200" onClick={wipe}>🗑️ Delete all my data</button>
      </section>
      <p className="text-xs opacity-50 mt-4">{getTokens() ? 'Backend token present.' : 'No backend token — guest mode.'} Settings persist locally and sync when signed in.</p>
    </main>
  );
}
