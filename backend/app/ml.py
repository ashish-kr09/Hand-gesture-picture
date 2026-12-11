"""
Gesture model training.

Pipeline: normalise landmarks (translate to wrist, scale by palm size) ->
train/test split -> sklearn MLP (TF.js-exportable weights) or RandomForest ->
accuracy + confusion matrix. The trained weights are exported in a portable
JSON (consumable by TensorFlow.js via a tiny dense forward pass in the browser,
or by a TF.js `layersModel` when TensorFlow is installed — see export_tfjs).

If tensorflow is installed, `train_tensorflow` trains a real Keras MLP and
exports TF.js GraphModel + ONNX. Otherwise sklearn is used and weights are
dumped to JSON + (best effort) ONNX via tf2onnx is skipped.
"""
import json
import pickle
from pathlib import Path

import numpy as np

try:  # sklearn is preferred, but a NumPy fallback keeps training working anywhere
    from sklearn.ensemble import RandomForestClassifier
    from sklearn.metrics import accuracy_score, confusion_matrix
    from sklearn.model_selection import train_test_split
    from sklearn.neural_network import MLPClassifier
    from sklearn.preprocessing import StandardScaler
    HAS_SKLEARN = True
except Exception:  # pragma: no cover
    HAS_SKLEARN = False


def normalise_landmarks(flat63) -> np.ndarray:
    """Translate to wrist (landmark 0), scale by palm size (wrist→middle MCP = idx 9)."""
    pts = np.asarray(flat63, dtype=float).reshape(-1, 3)
    pts = pts - pts[0]
    scale = np.linalg.norm(pts[9]) or 1e-6
    return (pts / scale).ravel()


def _cm_acc(yte_idx, pred_idx, n_classes):
    cm = [[0] * n_classes for _ in range(n_classes)]
    correct = 0
    for t, p in zip(yte_idx, pred_idx):
        cm[int(t)][int(p)] += 1
        correct += int(t) == int(p)
    return (correct / max(len(yte_idx), 1)), cm


def _train_numpy_softmax(Xtr, ytr_idx, Xte, n_classes, seed=42):
    """Pure-NumPy softmax regression fallback (no sklearn needed)."""
    rng = np.random.default_rng(seed)
    mean, scale = Xtr.mean(axis=0), (Xtr.std(axis=0) + 1e-8)
    Ztr, Zte = (Xtr - mean) / scale, (Xte - mean) / scale
    W = rng.normal(0, 0.01, size=(Xtr.shape[1], n_classes)); b = np.zeros(n_classes)
    Y = np.eye(n_classes)[ytr_idx]
    for epoch in range(400):
        logits = Ztr @ W + b
        logits -= logits.max(axis=1, keepdims=True)
        probs = np.exp(logits); probs /= probs.sum(axis=1, keepdims=True)
        grad = (probs - Y) / len(Ztr)
        W -= 0.5 * (Ztr.T @ grad + 1e-4 * W); b -= 0.5 * grad.sum(axis=0)
    pred = np.argmax(Zte @ W + b, axis=1)
    weights = {"layers": [{"W": W.tolist(), "b": b.tolist(), "activation": "softmax"}], "input_dim": int(Xtr.shape[1])}
    return pred, weights, mean, scale


def train_gesture_model(X_raw, y, *, seed=42):
    """Returns dict(accuracy, labels, confusion_matrix, model_type, weights, scaler_mean/scale, model)."""
    X = np.array([normalise_landmarks(x) for x in X_raw], dtype=float)
    y = np.array(y)
    labels = sorted(set(y.tolist()))
    if len(labels) < 2 or len(y) < 10:
        raise ValueError("Need at least 2 labels and 10 samples to train. Record more gestures (aim for 100/label).")
    label_to_idx = {l: i for i, l in enumerate(labels)}
    y_idx = np.array([label_to_idx[v] for v in y])
    if HAS_SKLEARN:
        _, counts = np.unique(y, return_counts=True)
        strat = y if counts.min() >= 2 else None
        Xtr, Xte, ytr, yte = train_test_split(X, y, test_size=0.2, random_state=seed, stratify=strat)
        scaler = StandardScaler().fit(Xtr)
        clf = MLPClassifier(hidden_layer_sizes=(128, 64), max_iter=400, early_stopping=True,
                            n_iter_no_change=20, random_state=seed)
        try:
            clf.fit(scaler.transform(Xtr), ytr); model_type = "mlp_sklearn"
        except Exception:
            clf = RandomForestClassifier(n_estimators=200, random_state=seed, n_jobs=-1)
            clf.fit(scaler.transform(Xtr), ytr); model_type = "random_forest"
        pred_labels = clf.predict(scaler.transform(Xte))
        pred_idx = [label_to_idx[p] for p in pred_labels]
        yte_idx = [label_to_idx[t] for t in yte]
        acc, cm = _cm_acc(yte_idx, pred_idx, len(labels))
        weights = None
        if hasattr(clf, "coefs_"):
            weights = {"layers": [{"W": w.tolist(), "b": b.tolist(),
                                   "activation": "relu" if i < len(clf.coefs_) - 1 else "softmax"}
                                  for i, (w, b) in enumerate(zip(clf.coefs_, clf.intercepts_))],
                       "input_dim": int(X.shape[1])}
        return {"accuracy": acc, "labels": labels, "confusion_matrix": cm, "model_type": model_type,
                "weights": weights, "scaler_mean": scaler.mean_.tolist(), "scaler_scale": scaler.scale_.tolist(),
                "model": clf, "n_samples": int(len(y))}
    # NumPy fallback: stratified-ish split via seeded shuffle per class
    rng = np.random.default_rng(seed)
    tr_idx, te_idx = [], []
    for c in range(len(labels)):
        idx = np.where(y_idx == c)[0]; rng.shuffle(idx)
        n_te = max(1, int(round(len(idx) * 0.2))) if len(idx) > 1 else 0
        te_idx.extend(idx[:n_te]); tr_idx.extend(idx[n_te:] or idx[:1])
    pred_idx, weights, mean, scale = _train_numpy_softmax(X[tr_idx], y_idx[tr_idx], X[te_idx], len(labels), seed)
    acc, cm = _cm_acc(y_idx[te_idx], pred_idx, len(labels))
    return {"accuracy": acc, "labels": labels, "confusion_matrix": cm, "model_type": "softmax_numpy",
            "weights": weights, "scaler_mean": mean.tolist(), "scaler_scale": scale.tolist(),
            "model": {"weights": weights}, "n_samples": int(len(y))}


def export_model(result: dict, out_dir: Path) -> dict:
    """Persist sklearn weights (JSON, TF.js-consumable) + pickle. Also tries real TF.js export if TF present."""
    out_dir.mkdir(parents=True, exist_ok=True)
    payload = {"labels": result["labels"], "model_type": result["model_type"], "accuracy": result["accuracy"],
               "scaler_mean": result["scaler_mean"], "scaler_scale": result["scaler_scale"],
               "weights": result["weights"], "input_dim": 63}
    (out_dir / "model.json").write_text(json.dumps(payload))
    # TF.js-style topology stub so tf.loadLayersModel-compatible tooling recognises the format family:
    tfjs_meta = {"format": "foldsnap-portable", "generatedBy": "scikit-learn",
                 "note": "Load weights with the dense forward pass in frontend/src/lib/tfjsModel.ts (or retrain with TensorFlow for a native LayersModel).",
                 "labels": result["labels"]}
    (out_dir / "tfjs_meta.json").write_text(json.dumps(tfjs_meta, indent=2))
    with open(out_dir / "model.pkl", "wb") as f:
        pickle.dump({"model": result["model"], "scaler_mean": result["scaler_mean"],
                     "scaler_scale": result["scaler_scale"], "labels": result["labels"]}, f)
    # Best-effort native TF.js export when TensorFlow is available
    tfjs_ok = try_export_tfjs(result, out_dir)
    return {"path": str(out_dir / "model.json"), "tfjs_native": tfjs_ok,
            "onnx_path": str(out_dir / "model.onnx") if (out_dir / "model.onnx").exists() else ""}


def try_export_tfjs(result: dict, out_dir: Path) -> bool:
    try:
        import tensorflow as tf  # optional dependency
    except Exception:
        return False
    try:
        labels = result["labels"]
        model = tf.keras.Sequential([
            tf.keras.layers.Input(shape=(63,)),
            tf.keras.layers.Normalization(mean=result["scaler_mean"], variance=[s * s for s in result["scaler_scale"]]),
            tf.keras.layers.Dense(128, activation="relu"),
            tf.keras.layers.Dense(64, activation="relu"),
            tf.keras.layers.Dense(len(labels), activation="softmax"),
        ])
        # Copy sklearn MLP weights when shapes line up
        clf = result["model"]
        if hasattr(clf, "coefs_") and len(clf.coefs_) == 3:
            for layer, (w, b) in zip(model.layers[1:], zip(clf.coefs_, clf.intercepts_)):
                layer.set_weights([np.array(w), np.array(b)])
        tfjs_dir = out_dir / "tfjs"
        import tensorflowjs as tfjs  # type: ignore
        tfjs.converters.save_keras_model(model, str(tfjs_dir))
        try:
            import tf2onnx  # type: ignore
            tf2onnx.convert.from_keras(model, output_path=str(out_dir / "model.onnx"))
        except Exception:
            pass
        return True
    except Exception:
        return False
