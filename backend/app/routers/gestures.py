from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import FileResponse
from sqlalchemy import func
from sqlalchemy.orm import Session

from ..config import get_settings
from ..deps import get_current_user, get_db
from ..limiter import limiter
from ..ml import export_model, train_gesture_model
from ..models import GestureModel, GestureSample, User
from ..schemas import GestureSamplesIn

router = APIRouter(prefix="/gestures", tags=["gestures"])
settings = get_settings()
ALLOWED_LABELS = {"open_palm", "fist", "peace", "thumbs_up", "point",
                  "finger_count_1", "finger_count_2", "finger_count_3", "finger_count_4", "finger_count_5"}


@router.post("/samples", status_code=201)
@limiter.limit("60/minute")
def post_samples(request: Request, body: GestureSamplesIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = []
    for s in body.samples:
        if s.label not in ALLOWED_LABELS:
            raise HTTPException(422, f"Unknown label '{s.label}'. Allowed: {sorted(ALLOWED_LABELS)}")
        rows.append(GestureSample(user_id=user.id, label=s.label, landmarks=s.landmarks))
    db.add_all(rows); db.commit()
    return {"inserted": len(rows), "total_for_user": db.query(GestureSample).filter_by(user_id=user.id).count()}


@router.post("/train")
@limiter.limit("10/minute")
def train(request: Request, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    samples = db.query(GestureSample).filter_by(user_id=user.id).all()
    if not samples:
        raise HTTPException(422, "No samples yet — POST /gestures/samples first (record gestures in the app).")
    try:
        result = train_gesture_model([s.landmarks for s in samples], [s.label for s in samples])
    except ValueError as e:
        raise HTTPException(422, str(e))
    version = (db.query(func.max(GestureModel.version)).filter_by(user_id=user.id).scalar() or 0) + 1
    out_dir = Path(settings.ai_model_dir) / user.id / f"v{version}"
    exp = export_model(result, out_dir)
    rel = str(Path(user.id) / f"v{version}")
    model = GestureModel(user_id=user.id, version=version, model_type=result["model_type"],
                         accuracy=result["accuracy"], labels=result["labels"],
                         confusion_matrix=result["confusion_matrix"], n_samples=result["n_samples"],
                         path=rel, onnx_path=exp.get("onnx_path", ""))
    db.add(model); db.commit(); db.refresh(model)
    return {"id": model.id, "version": version, "model_type": result["model_type"],
            "accuracy": result["accuracy"], "labels": result["labels"],
            "confusion_matrix": result["confusion_matrix"], "n_samples": result["n_samples"],
            "model_url": f"/gestures/model/{model.id}/file/model.json",
            "tfjs_native": exp.get("tfjs_native", False), "onnx_path": exp.get("onnx_path", "")}


@router.get("/model/latest")
def latest_model(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    m = db.query(GestureModel).filter_by(user_id=user.id).order_by(GestureModel.version.desc()).first()
    if not m:
        raise HTTPException(404, "No trained model yet — POST /gestures/train")
    return {"id": m.id, "version": m.version, "model_type": m.model_type, "accuracy": m.accuracy,
            "labels": m.labels, "confusion_matrix": m.confusion_matrix, "n_samples": m.n_samples,
            "model_url": f"/gestures/model/{m.id}/file/model.json", "created_at": m.created_at}


@router.get("/model/{model_id}/file/{filename}")
def model_file(model_id: str, filename: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if "/" in filename or "\\" in filename or filename.startswith(".."):
        raise HTTPException(400, "Bad filename")
    m = db.query(GestureModel).filter(GestureModel.id == model_id, GestureModel.user_id == user.id).first()
    if not m:
        raise HTTPException(404, "Model not found")
    p = Path(settings.ai_model_dir) / m.path / filename
    # allow tfjs subdir files like model.json inside tfjs/
    if not p.exists():
        p2 = Path(settings.ai_model_dir) / m.path / "tfjs" / filename
        if p2.exists():
            p = p2
        else:
            raise HTTPException(404, "File not found")
    return FileResponse(p)


@router.get("/stats")
def stats(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(GestureSample.label, func.count()).filter_by(user_id=user.id).group_by(GestureSample.label).all()
    history = db.query(GestureModel).filter_by(user_id=user.id).order_by(GestureModel.created_at).all()
    latest = history[-1] if history else None
    return {"samples_per_label": {k: v for k, v in rows},
            "total_samples": sum(v for _, v in rows),
            "latest_accuracy": latest.accuracy if latest else None,
            "latest_version": latest.version if latest else None,
            "history": [{"version": m.version, "accuracy": m.accuracy, "model_type": m.model_type,
                         "n_samples": m.n_samples, "created_at": m.created_at} for m in history]}
