import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import type { HandResult } from '../types';
import { normaliseLandmarks } from '../lib/fingerLogic';
import { api } from '../lib/api';

const TARGET = 100;
const LABELS = [
  { id: 'open_palm', icon: '🖐️', hint: 'Open palm, fingers spread' },
  { id: 'fist', icon: '✊', hint: 'Closed fist' },
  { id: 'peace', icon: '✌️', hint: 'Index + middle up' },
  { id: 'thumbs_up', icon: '👍', hint: 'Thumb up, others folded' },
  { id: 'finger_count_1', icon: '☝️', hint: 'Only index up' },
  { id: 'finger_count_2', icon: '✌️', hint: 'Index + middle (peace pose)' },
  { id: 'finger_count_3', icon: '🤟', hint: 'Index, middle, ring up' },
  { id: 'finger_count_4', icon: '🖖', hint: 'Four fingers up, thumb in' },
  { id: 'finger_count_5', icon: '🖐️', hint: 'All five up' },
];

type Sample = { label: string; landmarks: number[] };

export function TrainGesture({ hand, loggedIn, onBack }: { hand: HandResult; loggedIn: boolean; onBack: () => void }) {
  const [labelIdx, setLabelIdx] = useState(0);
  const [samples, setSamples] = useState<Sample[]>(() => { try { return JSON.parse(localStorage.getItem('foldsnap_samples') || '[]'); } catch { return []; } });
  const [collecting, setCollecting] = useState(false);
  const [stats, setStats] = useState<any>(null);
  const [trainResult, setTrainResult] = useState<any>(null);
  const [liveAcc, setLiveAcc] = useState<number | null>(null);
  const timer = useRef<number | null>(null);
  const label = LABELS[labelIdx];

  useEffect(() => { localStorage.setItem('foldsnap_samples', JSON.stringify(samples.slice(-2000))); }, [samples]);
  useEffect(() => { if (loggedIn) api.gestureStats().then(setStats).catch(() => {}); }, [loggedIn, trainResult]);

  const counts = LABELS.map(l => (stats?.samples_per_label?.[l.id] ?? samples.filter(s => s.label === l.id).length));
  const totalForLabel = counts.reduce((a, b) => a + b, 0);
  const progress = Math.min(counts[labelIdx] / TARGET, 1);

  // Guided recorder: every 180ms while collecting, snapshot normalised landmarks if a hand is visible.
  useEffect(() => {
    if (!collecting) { if (timer.current) clearInterval(timer.current); return; }
    timer.current = window.setInterval(() => {
      if (hand.landmarks) {
        const lm = normaliseLandmarks(hand.landmarks);
        if (lm.length === 63) setSamples(prev => [...prev, { label: label.id, landmarks: lm }]);
      }
    }, 180);
    return () => { if (timer.current) clearInterval(timer.current); };
  }, [collecting, hand.landmarks, label.id]);

  const train = async () => {
    setLiveAcc(null);
    try {
      if (!loggedIn) throw new Error('Log in (Settings) to train on the backend.');
      if (samples.length) await api.postSamples(samples);
      setLiveAcc(0);
      const r = await api.train();
      setTrainResult(r); setLiveAcc(r.accuracy ?? null);
      // Load returned TF.js model if present (best-effort, non-blocking)
      if (r.model_url) {
        try { const tf = await import('@tensorflow/tfjs'); const m = await tf.loadLayersModel(`${api.base}${r.model_url}`); localStorage.setItem('foldsnap_model_loaded', String(Date.now())); console.info('TF.js model loaded', typeof (m as any).summary === 'function' ? 'ok' : ''); }
        catch (e) { console.warn('Could not load TF.js model in browser', e); }
      }
    } catch (e: any) { setTrainResult({ error: e.message }); }
  };

  const cm = trainResult?.confusion_matrix;

  return (
    <main className="min-h-screen px-4 py-6 max-w-4xl mx-auto">
      <div className="flex items-center gap-3 mb-4">
        <button className="btn-ghost" onClick={onBack}>← Back</button>
        <h2 className="font-display text-3xl flex-1">🎓 Train Your Gesture</h2>
      </div>
      <p className="text-sm opacity-80 mb-4">Perform each gesture <strong>100 times</strong> (we snapshot landmarks ~5×/s while you hold it — moving slightly between reps gives better data).
        Landmarks are normalised (wrist-translated, palm-scaled) and sent to the backend. Video is never uploaded.</p>

      <div className="grid sm:grid-cols-4 gap-4">
        <section className="glass rounded-3xl p-5 sm:col-span-1 text-center" aria-label="Current gesture">
          <motion.div className="text-7xl" animate={{ scale: [1, 1.12, 1] }} transition={{ repeat: Infinity, duration: 1.2 }}>{label.icon}</motion.div>
          <h3 className="font-display text-xl mt-2">{label.id}</h3>
          <p className="text-sm opacity-70">{label.hint}</p>
          <p className="mt-2 text-cyan-200" aria-live="polite">{hand.landmarks ? `Detected: ${hand.gesture} (${hand.count})` : 'Show your hand to the camera — open Start Camera first, or use the mini-preview below.'}</p>
          <div className="h-3 rounded-full bg-white/10 mt-4 overflow-hidden" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100}>
            <motion.div className="h-full bg-gradient-to-r from-cyan-300 to-fuchsia-400" animate={{ width: `${progress * 100}%` }} />
          </div>
          <p className="text-sm mt-1">{counts[labelIdx]} / {TARGET} samples {progress >= 1 ? '✅' : ''}</p>
          <button className="btn-neon w-full justify-center mt-3" onClick={() => setCollecting(c => !c)} aria-pressed={collecting}>{collecting ? '⏹ Stop recording' : '● Start recording'}</button>
          <div className="flex gap-2 mt-2">
            <button className="btn-ghost flex-1 text-sm" disabled={labelIdx === 0} onClick={() => setLabelIdx(i => i - 1)}>← Prev</button>
            <button className="btn-ghost flex-1 text-sm" disabled={labelIdx === LABELS.length - 1 || progress < 1} onClick={() => setLabelIdx(i => i + 1)}>Next →</button>
          </div>
          <button className="text-xs underline opacity-70 mt-3" onClick={() => { if (confirm(`Clear local ${label.id} samples?`)) setSamples(prev => prev.filter(s => s.label !== label.id)); }}>clear this gesture (local)</button>
        </section>

        <section className="sm:col-span-3 space-y-4">
          <div className="glass rounded-3xl p-4">
            <h3 className="font-semibold mb-2">Progress by gesture <span className="opacity-60 text-xs">(total {totalForLabel})</span></h3>
            <div className="grid grid-cols-3 gap-2">
              {LABELS.map((l, i) => (
                <button key={l.id} onClick={() => setLabelIdx(i)} aria-pressed={i === labelIdx}
                  className={`rounded-2xl p-2 text-left border ${i === labelIdx ? 'border-cyan-300 bg-cyan-300/10' : 'border-white/10 bg-white/5'}`}>
                  <span className="text-xl">{l.icon}</span> <span className="text-xs font-mono">{l.id}</span>
                  <span className="block text-xs opacity-70">{counts[i]}/100 {counts[i] >= TARGET ? '✅' : ''}</span>
                </button>
              ))}
            </div>
            {!loggedIn && <p className="text-xs text-amber-200 mt-3">⚠️ Guest mode: samples are stored locally only. Log in via Settings to send them to the backend trainer.</p>}
          </div>

          <div className="glass rounded-3xl p-4">
            <div className="flex flex-wrap gap-2 items-center">
              <button className="btn-neon" onClick={train}>🚀 Train model ({samples.length} local samples)</button>
              {liveAcc !== null && <span className="text-emerald-300" role="status">Live accuracy: <strong>{(liveAcc * 100).toFixed(1)}%</strong></span>}
              {stats?.latest_accuracy != null && <span className="opacity-80 text-sm">Last backend accuracy: {(stats.latest_accuracy * 100).toFixed(1)}%</span>}
            </div>
            {trainResult?.error && <p className="text-red-300 text-sm mt-2" role="alert">{trainResult.error}</p>}
            {trainResult?.accuracy != null && (
              <div className="mt-3 text-sm">
                <p>✅ Trained <strong>{trainResult.model_type ?? 'MLP'}</strong> · accuracy <strong>{(trainResult.accuracy * 100).toFixed(1)}%</strong> · n={trainResult.n_samples} · {trainResult.labels?.join(', ')}</p>
                {cm && <div className="overflow-x-auto mt-2"><table className="text-xs font-mono"><thead><tr><th className="p-1">true\\pred</th>{trainResult.labels.map((l: string) => <th key={l} className="p-1">{l.slice(0, 8)}</th>)}</tr></thead>
                  <tbody>{cm.map((row: number[], r: number) => <tr key={r}><th className="p-1 text-left">{trainResult.labels[r].slice(0, 8)}</th>{row.map((v, c) => <td key={c} className={`p-1 text-center ${r === c ? 'bg-emerald-400/30' : 'bg-red-400/20'}`}>{v}</td>)}</tr>)}</tbody></table></div>}
                <p className="opacity-70 mt-1">Model exported as TF.js (+ ONNX) — <a className="underline text-cyan-300" href={`${api.base}${trainResult.model_url ?? '/gestures/model/latest'}`}>download latest</a>. The app tries to load it via TensorFlow.js; rule-based gestures keep working regardless.</p>
              </div>
            )}
            {stats?.history?.length > 0 && <p className="text-xs opacity-70 mt-2">History: {stats.history.map((h: any) => `${new Date(h.created_at).toLocaleDateString()} ${(h.accuracy * 100).toFixed(0)}% ${h.model_type}`).join(' · ')}</p>}
          </div>
        </section>
      </div>
    </main>
  );
}
