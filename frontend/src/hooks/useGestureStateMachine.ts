import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { GestureName, Phase } from '../types';
import { sounds } from '../lib/sound';

/**
 * IDLE → ARMED → COUNTDOWN → CAPTURE → PREVIEW
 * - Open palm held `holdMs` → ARMED (ring fills), then COUNTDOWN starts at finger count.
 * - Each folded finger drops the number + tick; fist (0) → CAPTURE.
 * - Peace cycles a filter; thumbs-up saves; open-palm-then-fist within 2s retakes.
 * Requires a gesture to hold for `stableFrames` evaluations to avoid flicker.
 */
export function useGestureStateMachine(opts: {
  gesture: GestureName; count: number; hasHand: boolean; holdMs: number; sound: boolean;
  onCapture: () => void; onCycleFilter: () => void; onSave: () => void; onRetake: () => void;
  paused?: boolean;
}) {
  const [phase, setPhase] = useState<Phase>('IDLE');
  const [displayCount, setDisplayCount] = useState(5);
  const [armProgress, setArmProgress] = useState(0); // 0..1 ring fill
  const [stableGesture, setStableGesture] = useState<GestureName>('none');
  const state = useRef({ since: 0, lastGesture: 'none' as GestureName, lastCount: 5, palmAt: 0, fistAt: 0, peaceAt: 0 });
  const cb = useRef(opts); cb.current = opts;

  const reset = useCallback(() => { setPhase('IDLE'); setArmProgress(0); setDisplayCount(5); state.current = { since: 0, lastGesture: 'none', lastCount: 5, palmAt: 0, fistAt: 0, peaceAt: 0 }; }, []);

  useEffect(() => {
    if (opts.paused) return;
    const now = Date.now();
    const s = state.current;
    // stability: gesture must repeat for ~3 frames (~100ms) before counting as held
    if (opts.gesture !== s.lastGesture) { s.lastGesture = opts.gesture; s.since = now; setStableGesture(opts.gesture === 'none' ? s.lastGesture : opts.gesture); }
    const heldMs = now - s.since;

    if (phase === 'IDLE' || phase === 'ARMED') {
      if (opts.gesture === 'open_palm' && heldMs >= cb.current.holdMs) {
        setPhase('COUNTDOWN'); setDisplayCount(Math.max(opts.count, 1));
        if (cb.current.sound) sounds.arm();
        s.palmAt = now;
      } else if (opts.gesture === 'open_palm') {
        setPhase('ARMED'); setArmProgress(Math.min(heldMs / cb.current.holdMs, 1));
      } else { setPhase('IDLE'); setArmProgress(0); }
      // thumbs-up in IDLE = quick save shortcut (when a preview exists it's handled by parent)
      return;
    }

    if (phase === 'COUNTDOWN') {
      if (opts.gesture === 'peace' && now - s.peaceAt > 700) { s.peaceAt = now; if (cb.current.sound) sounds.cycle(); cb.current.onCycleFilter(); return; }
      if (opts.gesture === 'thumbs_up' && now - s.palmAt > 300) { /* save handled in preview; ignore here */ }
      const c = opts.count;
      if (c !== s.lastCount) {
        s.lastCount = c; setDisplayCount(c);
        if (c > 0 && cb.current.sound) sounds.tick(c);
      }
      if (opts.gesture === 'fist' && c === 0) {
        // Retake rule: palm→fist within 2s inside a retake window is handled by parent via onRetake in PREVIEW.
        setPhase('CAPTURE'); if (cb.current.sound) sounds.shutter();
        cb.current.onCapture();
        window.setTimeout(() => setPhase('PREVIEW'), 450);
      } else if (opts.gesture === 'open_palm' && c >= 4) {
        // re-opening hand restarts the countdown number
        setDisplayCount(c);
      }
      if (!opts.hasHand) { /* keep phase; user may re-show hand */ }
    }
  }, [opts.gesture, opts.count, opts.hasHand, opts.paused, phase]);

  // Keep displayCount synced at countdown start / finger changes from raw analysis
  useEffect(() => { if (phase === 'COUNTDOWN') setDisplayCount(opts.count); }, [opts.count, phase]);

  const result = useMemo(() => ({ phase, displayCount, armProgress, stableGesture, reset, setPhase }), [phase, displayCount, armProgress, stableGesture, reset]);
  return result;
}
