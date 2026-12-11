from collections import Counter
from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..deps import get_current_user, get_db, get_optional_user
from ..models import Event, Selfie, User
from ..schemas import EventIn

router = APIRouter(tags=["analytics"])


@router.post("/events", status_code=201)
def post_event(body: EventIn, db: Session = Depends(get_db), user: User | None = Depends(get_optional_user)):
    e = Event(user_id=user.id if user else None, type=body.type, meta=body.meta or {})
    db.add(e); db.commit()
    return {"id": e.id}


@router.get("/analytics/summary")
def summary(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    events = db.query(Event).filter_by(user_id=user.id).all()
    gestures = Counter(e.type for e in events)
    # also count gesture_used on selfies
    for s in db.query(Selfie).filter_by(user_id=user.id).all():
        if s.gesture_used:
            gestures[f"selfie:{s.gesture_used}"] += 1
    per_day: Counter = Counter()
    for s in db.query(Selfie).filter_by(user_id=user.id).all():
        if s.created_at:
            per_day[s.created_at.date().isoformat()] += 1
    countdowns = [e.meta.get("duration_ms") for e in events if e.type in ("countdown_completed", "capture") and e.meta.get("duration_ms")]
    avg_countdown = (sum(countdowns) / len(countdowns)) if countdowns else 0.0
    return {"most_used_gestures": dict(gestures.most_common(10)),
            "selfies_per_day": dict(sorted(per_day.items())),
            "total_selfies": sum(per_day.values()),
            "total_events": len(events),
            "average_countdown_ms": avg_countdown,
            "generated_at": datetime.now(timezone.utc)}
