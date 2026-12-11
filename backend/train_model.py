"""
Offline ML training script (alternative to POST /gestures/train).

Usage:
  python train_model.py --user-id <uuid> [--data samples.json] [--out models/<user>/vN]

samples.json format: [{"label": "open_palm", "landmarks": [63 floats]}, ...]
Without --data it pulls samples for --user-id from the configured database.
Prints accuracy + confusion matrix and exports model.json / model.pkl (+ TF.js/ONNX if TF installed).
"""
import argparse
import json
from pathlib import Path

from app.ml import export_model, train_gesture_model


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--user-id", default="dev-user")
    ap.add_argument("--data", default=None)
    ap.add_argument("--out", default=None)
    args = ap.parse_args()

    if args.data:
        samples = json.loads(Path(args.data).read_text())
    else:
        from app.database import SessionLocal
        from app.models import GestureSample
        db = SessionLocal()
        rows = db.query(GestureSample).filter_by(user_id=args.user_id).all()
        samples = [{"label": r.label, "landmarks": r.landmarks} for r in rows]
        db.close()
    if not samples:
        raise SystemExit("No samples found. Record gestures in the app or pass --data samples.json")

    result = train_gesture_model([s["landmarks"] for s in samples], [s["label"] for s in samples])
    out = Path(args.out or Path("models") / args.user_id / "offline")
    exp = export_model(result, out)
    print(f"model_type={result['model_type']} accuracy={result['accuracy']:.3f} n={result['n_samples']}")
    print("labels:", result["labels"])
    print("confusion_matrix:")
    for lab, row in zip(result["labels"], result["confusion_matrix"]):
        print(f"  {lab:18s} {row}")
    print("exported:", exp)


if __name__ == "__main__":
    main()
