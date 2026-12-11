import uuid
from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, JSON, String
from sqlalchemy.orm import relationship
from .database import Base


def _uuid() -> str:
    return str(uuid.uuid4())


def _now():
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"
    id = Column(String, primary_key=True, default=_uuid)
    email = Column(String, unique=True, index=True, nullable=False)
    name = Column(String, default="")
    hashed_password = Column(String, nullable=False)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), default=_now)
    settings_json = Column(JSON, default=dict)
    selfies = relationship("Selfie", back_populates="user", cascade="all, delete-orphan")
    gesture_samples = relationship("GestureSample", back_populates="user", cascade="all, delete-orphan")
    gesture_models = relationship("GestureModel", back_populates="user", cascade="all, delete-orphan")
    events = relationship("Event", back_populates="user", cascade="all, delete-orphan")


class Selfie(Base):
    __tablename__ = "selfies"
    id = Column(String, primary_key=True, default=_uuid)
    user_id = Column(String, ForeignKey("users.id"), index=True, nullable=False)
    filename = Column(String, nullable=False)
    thumb_filename = Column(String, default="")
    filter_name = Column(String, default="Original")
    gesture_used = Column(String, default="")
    favourite = Column(Boolean, default=False)
    enhanced = Column(Boolean, default=False)
    share_token = Column(String, unique=True, index=True, nullable=True)
    share_expires_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), default=_now, index=True)
    user = relationship("User", back_populates="selfies")


class GestureSample(Base):
    __tablename__ = "gesture_samples"
    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(String, ForeignKey("users.id"), index=True, nullable=False)
    label = Column(String, index=True, nullable=False)
    landmarks = Column(JSON, nullable=False)  # flat 63 floats
    created_at = Column(DateTime(timezone=True), default=_now)
    user = relationship("User", back_populates="gesture_samples")


class GestureModel(Base):
    __tablename__ = "gesture_models"
    id = Column(String, primary_key=True, default=_uuid)
    user_id = Column(String, ForeignKey("users.id"), index=True, nullable=False)
    version = Column(Integer, nullable=False)
    model_type = Column(String, default="mlp")
    accuracy = Column(Float, default=0.0)
    labels = Column(JSON, default=list)
    confusion_matrix = Column(JSON, default=list)
    n_samples = Column(Integer, default=0)
    path = Column(String, default="")
    onnx_path = Column(String, default="")
    created_at = Column(DateTime(timezone=True), default=_now, index=True)
    user = relationship("User", back_populates="gesture_models")


class Event(Base):
    __tablename__ = "events"
    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(String, ForeignKey("users.id"), index=True, nullable=True)
    type = Column(String, index=True, nullable=False)
    meta = Column(JSON, default=dict)
    created_at = Column(DateTime(timezone=True), default=_now, index=True)
    user = relationship("User", back_populates="events")
