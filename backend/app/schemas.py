from datetime import datetime
from typing import Any
from pydantic import BaseModel, EmailStr, Field, field_validator


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    name: str = ""


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class RefreshRequest(BaseModel):
    refresh_token: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class UserOut(BaseModel):
    id: str
    email: str
    name: str = ""
    created_at: datetime | None = None
    model_config = {"from_attributes": True}


class SelfieOut(BaseModel):
    id: str
    url: str
    thumb_url: str = ""
    filter_name: str = "Original"
    gesture_used: str = ""
    favourite: bool = False
    enhanced: bool = False
    created_at: datetime | None = None
    model_config = {"from_attributes": True}


class FavouriteRequest(BaseModel):
    favourite: bool


class EnhanceRequest(BaseModel):
    operations: list[str] = Field(default_factory=list)  # denoise | background_blur | auto_brightness


class GestureSampleIn(BaseModel):
    label: str = Field(min_length=1, max_length=64)
    landmarks: list[float]

    @field_validator("landmarks")
    @classmethod
    def check_len(cls, v):
        if len(v) != 63:
            raise ValueError("landmarks must be a flat list of 63 floats (21 points × xyz)")
        return v


class GestureSamplesIn(BaseModel):
    samples: list[GestureSampleIn] = Field(min_length=1, max_length=5000)


class EventIn(BaseModel):
    type: str = Field(min_length=1, max_length=64)
    meta: dict[str, Any] = Field(default_factory=dict)


class SettingsIn(BaseModel):
    hold_ms: int | None = Field(default=None, ge=100, le=10000)
    sensitivity: int | None = Field(default=None, ge=0, le=100)
    sound: bool | None = None
    theme: str | None = None
    language: str | None = None
    show_guide: bool | None = None
    # accept frontend camelCase too
    holdMs: int | None = None
    showGuide: bool | None = None


class ShareOut(BaseModel):
    url: str
    expires_at: datetime
