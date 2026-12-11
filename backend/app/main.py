import logging
from pathlib import Path

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from .limiter import limiter

from . import models  # noqa: F401  (register mappers)
from .config import get_settings
from .database import SessionLocal, init_db
from .deps import get_current_user, get_db
from .models import Selfie, User
from .routers import analytics, auth, gestures, selfies, settings_router
from .storage import storage

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("foldsnap")
settings = get_settings()

app = FastAPI(title="FoldSnap API", version="1.0.0",
              description="Gesture-controlled selfies. Video is never stored — only stills you save. Docs at /docs.")
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origins, allow_credentials=True,
                   allow_methods=["*"], allow_headers=["*"])


@app.exception_handler(HTTPException)
async def http_exc_handler(request: Request, exc: HTTPException):
    log.warning("%s %s -> %s %s", request.method, request.url.path, exc.status_code, exc.detail)
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})


@app.exception_handler(Exception)
async def unhandled(request: Request, exc: Exception):
    log.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})


@app.on_event("startup")
def _startup():
    init_db()
    Path(settings.upload_dir).mkdir(parents=True, exist_ok=True)
    Path(settings.ai_model_dir).mkdir(parents=True, exist_ok=True)
    log.info("FoldSnap API started (storage=%s)", settings.storage_backend)


@app.get("/health")
def health():
    return {"status": "ok", "storage": settings.storage_backend}


# Serve uploaded images locally (swap to CDN/S3 in prod)
if settings.storage_backend == "local":
    from fastapi.staticfiles import StaticFiles
    Path(settings.upload_dir).mkdir(parents=True, exist_ok=True)
    app.mount("/uploads", StaticFiles(directory=settings.upload_dir), name="uploads")


@app.delete("/users/me/data")
def delete_all_my_data(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Privacy: delete every selfie file, sample, model, event, settings and the account."""
    for s in db.query(Selfie).filter_by(user_id=user.id).all():
        storage.delete(s.filename); storage.delete(s.thumb_filename)
        if s.share_token:
            s.share_token = None
    # DB cascades remove rows; files for models are best-effort
    db.delete(user); db.commit()
    return {"deleted": True, "user_id": user.id}


app.include_router(auth.router)
app.include_router(selfies.router)
app.include_router(gestures.router)
app.include_router(analytics.router)
app.include_router(settings_router.router)
