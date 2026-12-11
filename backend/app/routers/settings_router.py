from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..deps import get_current_user, get_db
from ..models import User
from ..schemas import SettingsIn

router = APIRouter(prefix="/settings", tags=["settings"])
DEFAULTS = {"hold_ms": 1000, "sensitivity": 25, "sound": True, "theme": "dark", "language": "en", "show_guide": True}


def _merge(cur: dict, body: SettingsIn) -> dict:
    out = {**DEFAULTS, **(cur or {})}
    for k, v in body.model_dump(exclude_none=True).items():
        if k == "holdMs":
            out["hold_ms"] = v
        elif k == "showGuide":
            out["show_guide"] = v
        else:
            out[k] = v
    return out


@router.get("")
def get_settings(user: User = Depends(get_current_user)):
    return {**DEFAULTS, **(user.settings_json or {})}


@router.put("")
def put_settings(body: SettingsIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    user.settings_json = _merge(user.settings_json or {}, body)
    db.commit()
    return user.settings_json
