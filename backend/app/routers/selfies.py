import secrets
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from ..config import get_settings
from ..deps import get_current_user, get_db
from ..image_processing import enhance as enhance_image, make_thumbnail
from ..limiter import limiter
from ..models import Selfie, User
from ..schemas import EnhanceRequest, FavouriteRequest, SelfieOut, ShareOut
from ..storage import storage

router = APIRouter(prefix="/selfies", tags=["selfies"])
settings = get_settings()
ALLOWED = {"image/jpeg", "image/png", "image/webp"}


def _out(s: Selfie) -> SelfieOut:
    return SelfieOut(id=s.id, url=storage.url_for(s.filename), thumb_url=storage.url_for(s.thumb_filename),
                     filter_name=s.filter_name, gesture_used=s.gesture_used, favourite=s.favourite,
                     enhanced=s.enhanced, created_at=s.created_at)


def _own(db: Session, user: User, selfie_id: str) -> Selfie:
    s = db.query(Selfie).filter(Selfie.id == selfie_id, Selfie.user_id == user.id).first()
    if not s:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Selfie not found")
    return s


@router.post("", response_model=SelfieOut, status_code=201)
@limiter.limit("30/minute")
async def upload(request: Request, file: UploadFile = File(...), filter_name: str = Form("Original"),
                 gesture_used: str = Form(""), user: User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    if file.content_type not in ALLOWED:
        raise HTTPException(415, f"Unsupported type {file.content_type}; use JPEG/PNG/WebP")
    data = await file.read()
    if len(data) > settings.max_upload_bytes:
        raise HTTPException(413, f"File too large (max {settings.max_upload_mb}MB)")
    if not data:
        raise HTTPException(400, "Empty file")
    uid = uuid.uuid4().hex
    ext = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp"}[file.content_type]
    key, tkey = f"{user.id}/{uid}{ext}", f"{user.id}/{uid}_thumb.jpg"
    storage.save(key, data)
    try:
        storage.save(tkey, make_thumbnail(data))
    except Exception:
        tkey = key
    s = Selfie(user_id=user.id, filename=key, thumb_filename=tkey, filter_name=filter_name, gesture_used=gesture_used)
    db.add(s); db.commit(); db.refresh(s)
    return _out(s)


@router.get("", response_model=dict)
def list_selfies(page: int = Query(1, ge=1), page_size: int = Query(20, ge=1, le=100),
                 favourite: bool | None = None, date: str | None = Query(None, description="YYYY-MM-DD"),
                 user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    q = db.query(Selfie).filter(Selfie.user_id == user.id)
    if favourite is not None:
        q = q.filter(Selfie.favourite == favourite)
    if date:
        try:
            d = datetime.fromisoformat(date)
            q = q.filter(Selfie.created_at >= d, Selfie.created_at < d + timedelta(days=1))
        except ValueError:
            raise HTTPException(422, "date must be YYYY-MM-DD")
    total = q.count()
    items = q.order_by(Selfie.created_at.desc()).offset((page - 1) * page_size).limit(page_size).all()
    return {"items": [_out(s).model_dump(mode="json") for s in items], "total": total, "page": page, "page_size": page_size}


@router.get("/{selfie_id}", response_model=SelfieOut)
def get_one(selfie_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _out(_own(db, user, selfie_id))


@router.patch("/{selfie_id}/favourite", response_model=SelfieOut)
def set_favourite(selfie_id: str, body: FavouriteRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    s = _own(db, user, selfie_id); s.favourite = body.favourite; db.commit(); db.refresh(s)
    return _out(s)


@router.post("/{selfie_id}/enhance", response_model=SelfieOut)
def enhance(selfie_id: str, body: EnhanceRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    s = _own(db, user, selfie_id)
    try:
        data = enhance_image(storage.read(s.filename), body.operations)
    except Exception as e:
        raise HTTPException(500, f"Enhance failed: {e}")
    storage.save(s.filename, data); s.enhanced = True; db.commit(); db.refresh(s)
    return _out(s)


@router.post("/{selfie_id}/share", response_model=ShareOut)
def share(selfie_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    s = _own(db, user, selfie_id)
    s.share_token = secrets.token_urlsafe(24)
    s.share_expires_at = datetime.now(timezone.utc) + timedelta(days=settings.share_link_days)
    db.commit()
    return ShareOut(url=f"/selfies/shared/{s.share_token}", expires_at=s.share_expires_at)


@router.delete("/{selfie_id}")
def delete(selfie_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    s = _own(db, user, selfie_id)
    storage.delete(s.filename); storage.delete(s.thumb_filename)
    db.delete(s); db.commit()
    return {"deleted": selfie_id}


@router.get("/shared/{token}", tags=["public"])
def shared_image(token: str, db: Session = Depends(get_db)):
    """Public expiring share link (no auth)."""
    s = db.query(Selfie).filter(Selfie.share_token == token).first()
    if not s or not s.share_expires_at or s.share_expires_at.replace(tzinfo=timezone.utc) < datetime.now(timezone.utc):
        raise HTTPException(404, "Share link not found or expired")
    if settings.storage_backend != "s3":
        p = Path(settings.upload_dir) / s.filename
        if p.exists():
            return FileResponse(p, media_type="image/jpeg")
    return {"url": storage.url_for(s.filename)}
