import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useCamera } from './hooks/useCamera';
import { useHandTracking } from './hooks/useHandTracking';
import { useGestureStateMachine } from './hooks/useGestureStateMachine';
import { useSelfieCapture } from './hooks/useSelfieCapture';
import { Landing } from './components/Landing';
import { CameraScreen } from './components/CameraScreen';
import { PreviewScreen } from './components/PreviewScreen';
import { Gallery } from './components/Gallery';
import { TrainGesture } from './components/TrainGesture';
import { Settings } from './components/Settings';
import { GestureGuide } from './components/GestureGuide';
import { FILTERS } from './lib/filters';
import { sounds } from './lib/sound';
import { api, getTokens, localGallery } from './lib/api';
import type { FilterName, Settings as S } from './types';

type Screen = 'landing' | 'camera' | 'preview' | 'gallery' | 'train' | 'settings';
const loadSettings = (): S => { try { return { holdMs: 1000, sensitivity: 25, sound: true, theme: 'dark', language: 'en', showGuide: true, ...JSON.parse(localStorage.getItem('foldsnap_settings') || '{}') }; } catch { return { holdMs: 1000, sensitivity: 25, sound: true, theme: 'dark', language: 'en', showGuide: true }; } };

export default function App() {
  const [screen, setScreen] = useState<Screen>('landing');
  const [settings, setSettingsState] = useState<S>(loadSettings);
  const [guide, setGuide] = useState(false);
  const [filter, setFilter] = useState<FilterName>('Original');
  const [user, setUser] = useState<any>(null);
  const [savedMsg, setSavedMsg] = useState('');
  const [manualCount, setManualCount] = useState<number | null>(null); // accessibility countdown override
  const [lastServerId, setLastServerId] = useState<string | null>(null);
  const palmTimeRef = useRef(0);
  const thumbShownRef = useRef(false);

  const setSettings = useCallback((s: S) => { setSettingsState(s); localStorage.setItem('foldsnap_settings', JSON.stringify(s)); }, []);
  useEffect(() => { document.body.classList.toggle('light', settings.theme === 'light'); document.documentElement.lang = settings.language; }, [settings.theme, settings.language]);
  useEffect(() => { if (getTokens()) api.me().then(setUser).catch(() => {}); }, []);

  const camera = useCamera();
  const needsTracking = screen === 'camera' || screen === 'train';
  const hand = useHandTracking(camera.videoRef, needsTracking && camera.ready, settings.sensitivity);
  const capture = useSelfieCapture(camera.videoRef);

  const cycleFilter = useCallback(() => {
    setFilter(f => FILTERS[(FILTERS.indexOf(f) + 1) % FILTERS.length]);
  }, []);

  const doCapture = useCallback(async () => {
    const blob = await capture.capture(filter);
    if (blob) { setScreen('preview'); api.postEvent('capture', { filter }); }
  }, [capture, filter]);

  const saveSelfie = useCallback(async (via = 'gesture') => {
    if (!capture.photoBlob) return;
    const id = `local-${Date.now()}`, url = capture.photoUrl!;
    localGallery.add({ id, url, filter, gesture: via === 'gesture' ? hand.result.gesture : 'button', favourite: false, createdAt: new Date().toISOString() });
    if (settings.sound) sounds.success();
    if (user) {
      try { const r = await api.uploadSelfie(capture.photoBlob, filter, via); setLastServerId(r.id); setSavedMsg('✅ Saved to your backend gallery!'); }
      catch { setSavedMsg('✅ Saved locally (backend unreachable — will sync when you save while online).'); }
    } else setSavedMsg('✅ Saved to local gallery. Log in in Settings to sync to the server.');
    api.postEvent('save', { via });
  }, [capture, filter, hand.result.gesture, settings.sound, user]);

  const doRetake = useCallback(() => { capture.clear(); setLastServerId(null); setSavedMsg(''); setManualCount(null); setScreen('camera'); }, [capture]);

  // Effective gesture/count: manual accessibility buttons override the camera when used.
  const effGesture = manualCount !== null ? (manualCount === 0 ? 'fist' as const : manualCount >= 4 ? 'open_palm' as const : 'none' as const)
    : (hand.result.gesture === 'thumbs_up' && screen === 'preview' ? 'thumbs_up' as const : hand.result.gesture);
  const effCount = manualCount !== null ? manualCount : hand.result.count;

  const sm = useGestureStateMachine({
    gesture: effGesture, count: effCount, hasHand: !!hand.result.landmarks || manualCount !== null,
    holdMs: settings.holdMs, sound: settings.sound,
    onCapture: doCapture, onCycleFilter: cycleFilter, onSave: () => saveSelfie('gesture'), onRetake: doRetake,
    paused: screen !== 'camera',
  });

  // Preview-screen gestures + retake rule (palm→fist within 2s) + thumbs-up save
  useEffect(() => {
    if (screen === 'camera' && effGesture === 'open_palm') palmTimeRef.current = Date.now();
    if (screen === 'preview') {
      if (hand.result.gesture === 'peace' && !thumbShownRef.current) { thumbShownRef.current = true; cycleFilter(); setTimeout(() => thumbShownRef.current = false, 800); }
      if (hand.result.gesture === 'thumbs_up' && !thumbShownRef.current) { thumbShownRef.current = true; saveSelfie('gesture'); setTimeout(() => thumbShownRef.current = false, 1200); }
    }
    if (screen === 'camera' && effGesture === 'fist' && Date.now() - palmTimeRef.current < 2000 && palmTimeRef.current > 0 && sm.phase === 'PREVIEW') doRetake();
  }, [effGesture, hand.result.gesture, screen, cycleFilter, saveSelfie, doRetake, sm.phase]);

  const manualArm = useCallback(() => { setManualCount(5); if (settings.sound) sounds.arm(); window.setTimeout(() => setManualCount(prev => prev === 5 ? 5 : prev), 50); }, [settings.sound]);
  const manualFold = useCallback(() => { setManualCount(prev => { const n = Math.max(0, (prev ?? hand.result.count ?? 5) - 1); if (settings.sound && n > 0) sounds.tick(n); return n; }); }, [hand.result.count, settings.sound]);
  const manualCapture = useCallback(() => { if (settings.sound) sounds.shutter(); doCapture(); }, [doCapture, settings.sound]);

  // Keyboard shortcuts (accessibility fallback for every gesture)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT' || (e.target as HTMLElement)?.tagName === 'SELECT' || (e.target as HTMLElement)?.tagName === 'TEXTAREA') return;
      const k = e.key.toLowerCase();
      if (k === 'g') setGuide(g => !g);
      if (screen === 'camera') {
        if (k === 'o') manualArm();
        if (k === 'arrowdown') { e.preventDefault(); manualFold(); }
        if (k === 'c') manualCapture();
        if (k === 'f') cycleFilter();
      }
      if (screen === 'preview') {
        if (k === 's') saveSelfie('button');
        if (k === 'f') cycleFilter();
        if (k === 'r') doRetake();
      }
      if (k === 'escape' && screen === 'camera') { camera.stop(); setScreen('landing'); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, manualArm, manualFold, manualCapture, cycleFilter, saveSelfie, doRetake, camera]);

  const startCamera = async () => { setScreen('camera'); await camera.start(); };

  const download = () => { if (!capture.photoBlob) return; const a = document.createElement('a'); a.href = capture.photoUrl!; a.download = `foldsnap-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.jpg`; a.click(); };
  const share = async (): Promise<string | null> => {
    if (navigator.share && capture.photoBlob) {
      try { await navigator.share({ title: 'FoldSnap selfie', files: [new File([capture.photoBlob], 'selfie.jpg', { type: 'image/jpeg' })] }); return null; } catch { /* fall through */ }
    }
    if (lastServerId) { try { const r = await api.share(lastServerId); return r.url ?? `${api.base}${r.path ?? ''}`; } catch { return null; } }
    if (navigator.share) { try { await navigator.share({ title: 'FoldSnap', text: 'My FoldSnap selfie!' }); } catch {} }
    return null;
  };

  const modelStatus = useMemo(() => hand.loading ? 'loading model…' : hand.modelError ? 'model error' : hand.hasModel ? 'MediaPipe ✓' : 'starting…', [hand.loading, hand.modelError, hand.hasModel]);

  return (
    <>
      <AnimatePresence mode="wait">
        <motion.div key={screen} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: .25 }}>
          {screen === 'landing' && <Landing onStart={startCamera} onGuide={() => setGuide(true)} onGallery={() => setScreen('gallery')} onTrain={async () => { setScreen('train'); if (!camera.ready) await camera.start(); }} onSettings={() => setScreen('settings')} permError={camera.error} />}
          {screen === 'camera' && (
            <>
              {!camera.ready && !camera.error && <div className="fixed inset-0 flex items-center justify-center bg-black z-50"><p>{camera.requesting ? 'Requesting camera…' : 'Starting camera…'}</p></div>}
              {camera.error && !camera.ready ? (
                <main className="min-h-screen flex flex-col items-center justify-center p-6 text-center gap-4">
                  <p className="max-w-md" role="alert">{camera.error}</p>
                  <button className="btn-neon" onClick={startCamera}>Retry camera</button>
                  <button className="btn-ghost" onClick={() => setScreen('landing')}>← Back</button>
                  <p className="text-sm opacity-70">You can still use the gallery/settings, and the accessibility buttons once a camera is available.</p>
                </main>
              ) : (
                <CameraScreen videoRef={camera.videoRef} hand={hand.result} phase={sm.phase} displayCount={manualCount ?? sm.displayCount} armProgress={sm.armProgress}
                  filter={filter} setFilter={setFilter} flash={capture.flash} settings={settings}
                  onManualArm={manualArm} onManualFold={manualFold} onManualCapture={manualCapture}
                  onExit={() => { camera.stop(); setScreen('landing'); }} onGuide={() => setGuide(true)} modelStatus={modelStatus} />
              )}
            </>
          )}
          {screen === 'preview' && capture.photoUrl && <PreviewScreen url={capture.photoUrl} filter={filter} setFilter={setFilter} onDownload={download} onSave={() => saveSelfie('button')} onShare={share} onRetake={doRetake} onGallery={() => setScreen('gallery')} savedMsg={savedMsg} />}
          {screen === 'preview' && !capture.photoUrl && <main className="p-8 text-center">No photo yet. <button className="underline" onClick={() => setScreen('camera')}>Open camera</button></main>}
          {screen === 'gallery' && <Gallery onBack={() => setScreen(user ? 'landing' : 'landing')} loggedIn={!!user} />}
          {screen === 'train' && (
            <><video ref={camera.videoRef} className="fixed bottom-3 right-3 w-40 rounded-2xl -scale-x-100 z-40 border border-cyan-300/50 shadow-neon" muted playsInline aria-label="Training preview (mirrored)" />
            <TrainGesture hand={hand.result} loggedIn={!!user} onBack={() => { camera.stop(); setScreen('landing'); }} /></>
          )}
          {screen === 'settings' && <Settings settings={settings} setSettings={setSettings} user={user} setUser={setUser} onBack={() => setScreen('landing')} onGuide={() => setGuide(true)} />}
        </motion.div>
      </AnimatePresence>
      <GestureGuide open={guide} onClose={() => setGuide(false)} />
      <canvas ref={capture.canvasRef} className="hidden" aria-hidden />
    </>
  );
}
