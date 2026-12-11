let ctx: AudioContext | null = null;
const ac = () => (ctx ??= new (window.AudioContext || (window as any).webkitAudioContext)());
function tone(freq: number, dur = 0.07, type: OscillatorType = 'sine', vol = 0.12, when = 0) {
  try {
    const a = ac(), o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, a.currentTime + when);
    g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + when + dur);
    o.connect(g).connect(a.destination); o.start(a.currentTime + when); o.stop(a.currentTime + when + dur);
  } catch { /* audio unavailable */ }
}
export const sounds = {
  tick: (n = 1) => tone(520 + n * 90, 0.06, 'sine', 0.1),
  arm: () => { tone(660, .09); tone(990, .12, 'sine', .12, .08); },
  shutter: () => { tone(1800, .04, 'square', .15); tone(900, .09, 'square', .12, .05); tone(1400, .12, 'sine', .1, .12); },
  cycle: () => tone(780, .06, 'triangle', .12),
  success: () => { [523, 659, 784].forEach((f, i) => tone(f, .12, 'sine', .1, i * .07)); },
};
