"""SQLAlchemy 2.x ORM models matching SPEC.md Section 7."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.app.database import Base
from ml.constants import LANES

VALID_USER_ROLES: tuple[str, ...] = ("officer", "admin")
_ROLES_SQL = ", ".join(f"'{role}'" for role in VALID_USER_ROLES)
_LANES_SQL = ", ".join(f"'{lane}'" for lane in LANES)


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"
    __table_args__ = (
        CheckConstraint(f"role IN ({_ROLES_SQL})", name="ck_users_role"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    username: Mapped[str] = mapped_column(
        String(64), unique=True, index=True, nullable=False
    )
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(16), nullable=False, default="officer")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=_utcnow,
        server_default=func.now(),
    )

    overrides: Mapped[list[OverrideLog]] = relationship(back_populates="user")


class JunctionConfig(Base):
    __tablename__ = "junction_configs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    junction_id: Mapped[str] = mapped_column(
        String(32), unique=True, index=True, nullable=False
    )
    zones_json: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)
    timing_config_json: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=_utcnow,
        onupdate=_utcnow,
        server_default=func.now(),
    )


class CycleLog(Base):
    __tablename__ = "cycle_logs"
    __table_args__ = (
        Index("ix_cycle_logs_junction_created", "junction_id", "created_at"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    junction_id: Mapped[str] = mapped_column(String(32), index=True, nullable=False)
    cycle_id: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    cycle_seconds: Mapped[int] = mapped_column(Integer, nullable=False)
    payload_json: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)
    fallback_mode: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        index=True,
        nullable=False,
        default=_utcnow,
        server_default=func.now(),
    )


class OverrideLog(Base):
    __tablename__ = "override_logs"
    __table_args__ = (
        CheckConstraint(f"lane IN ({_LANES_SQL})", name="ck_override_logs_lane"),
        Index("ix_override_logs_junction_active", "junction_id", "active"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    junction_id: Mapped[str] = mapped_column(String(32), index=True, nullable=False)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"),
        index=True,
        nullable=False,
    )
    lane: Mapped[str] = mapped_column(String(16), nullable=False)
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=_utcnow,
        server_default=func.now(),
    )
    ended_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    user: Mapped[User] = relationship(back_populates="overrides")
