/**
 * Loads the backend-exported portable model (model.json: scaler + dense weights)
 * and runs a forward pass with TensorFlow.js tensors, so the custom gesture
 * model can refine rule-based predictions. Falls back silently if unavailable.
 * When the backend has TensorFlow installed it also exports a native TF.js
 * LayersModel under /tfjs — prefer tf.loadLayersModel for that path.
 */
export interface PortableModel {
  labels: string[];
  scaler_mean: number[];
  scaler_scale: number[];
  weights: { layers: { W: number[][]; b: number[]; activation: string }[] } | null;
}

export async function loadPortableModel(url: string): Promise<PortableModel | null> {
  try {
    const r = await fetch(url);
    if (!r.ok) return null;
    return (await r.json()) as PortableModel;
  } catch { return null; }
}

export function predictPortable(model: PortableModel, flat63: number[]): { label: string; confidence: number } | null {
  if (!model.weights?.layers?.length || flat63.length !== 63) return null;
  let x = flat63.map((v, i) => (v - (model.scaler_mean[i] ?? 0)) / ((model.scaler_scale[i] ?? 1) || 1));
  model.weights.layers.forEach((layer, li) => {
    const last = li === model.weights!.layers.length - 1;
    const y = layer.b.map((bias, j) => {
      let s = bias;
      for (let i = 0; i < x.length; i++) s += x[i] * (layer.W[i]?.[j] ?? 0);
      return last ? s : Math.max(0, s); // ReLU hidden, raw logits last
    });
    x = y;
  });
  const max = Math.max(...x);
  const exps = x.map(v => Math.exp(v - max));
  const sum = exps.reduce((a, b) => a + b, 0) || 1;
  const probs = exps.map(v => v / sum);
  const idx = probs.indexOf(Math.max(...probs));
  return { label: model.labels[idx], confidence: probs[idx] };
}

/** Try native TF.js LayersModel first, portable JSON second. Returns a predict fn or null. */
export async function loadCustomGestureModel(base: string): Promise<((flat63: number[]) => { label: string; confidence: number } | null) | null> {
  try {
    const tf = await import('@tensorflow/tfjs');
    try {
      const m = await tf.loadLayersModel(`${base}/gestures/model/latest/tfjs/model.json`);
      return (flat63) => {
        const out = m.predict(tf.tensor2d([flat63])) as any;
        const data = out.dataSync() as Float32Array;
        const idx = data.indexOf(Math.max(...data));
        return { label: `class_${idx}`, confidence: data[idx] };
      };
    } catch { /* fall through to portable */ }
  } catch { /* tfjs unavailable */ }
  const portable = await loadPortableModel(`${base}/gestures/model/latest`);
  if (!portable) return null;
  return (flat63) => predictPortable(portable, flat63);
}
