from datetime import date, datetime
from typing import Any

from flask_login import UserMixin
from sqlalchemy import JSON, Date, DateTime, ForeignKey, Integer, String, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from safespace.db import Base


class Parent(UserMixin, Base):
    __tablename__ = "parents"

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(320), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    children: Mapped[list["Child"]] = relationship(
        back_populates="parent", cascade="all, delete-orphan"
    )


class Child(Base):
    __tablename__ = "children"

    id: Mapped[int] = mapped_column(primary_key=True)
    parent_id: Mapped[int] = mapped_column(ForeignKey("parents.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(40))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    parent: Mapped[Parent] = relationship(back_populates="children")
    devices: Mapped[list["Device"]] = relationship(
        back_populates="child", cascade="all, delete-orphan"
    )
    policy: Mapped["PolicyRecord | None"] = relationship(
        back_populates="child", cascade="all, delete-orphan", uselist=False
    )
    pairing_codes: Mapped[list["PairingCode"]] = relationship(
        back_populates="child", cascade="all, delete-orphan"
    )


class Device(Base):
    __tablename__ = "devices"

    id: Mapped[int] = mapped_column(primary_key=True)
    child_id: Mapped[int] = mapped_column(ForeignKey("children.id", ondelete="CASCADE"), index=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    last_seen_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    extension_version: Mapped[str | None] = mapped_column(String(32))
    incognito_allowed: Mapped[bool] = mapped_column(default=False)
    time_zone: Mapped[str | None] = mapped_column(String(64))
    offline_alerted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    child: Mapped[Child] = relationship(back_populates="devices")
    usage_days: Mapped[list["UsageDay"]] = relationship(
        back_populates="device", cascade="all, delete-orphan"
    )
    flag_events: Mapped[list["FlagEvent"]] = relationship(
        back_populates="device", cascade="all, delete-orphan"
    )


class PolicyRecord(Base):
    __tablename__ = "policies"

    id: Mapped[int] = mapped_column(primary_key=True)
    child_id: Mapped[int] = mapped_column(
        ForeignKey("children.id", ondelete="CASCADE"), unique=True
    )
    document: Mapped[dict[str, Any]] = mapped_column(JSON)
    pin_hash: Mapped[str | None] = mapped_column(String(255))
    pin_salt: Mapped[str | None] = mapped_column(String(255))
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
    child: Mapped[Child] = relationship(back_populates="policy")


class UsageDay(Base):
    __tablename__ = "usage_days"
    __table_args__ = (UniqueConstraint("device_id", "local_date", "domain", name="uq_usage_day"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    device_id: Mapped[int] = mapped_column(ForeignKey("devices.id", ondelete="CASCADE"), index=True)
    local_date: Mapped[date] = mapped_column(Date)
    domain: Mapped[str] = mapped_column(String(253))
    seconds: Mapped[int] = mapped_column(Integer)
    device: Mapped[Device] = relationship(back_populates="usage_days")


class FlagEvent(Base):
    __tablename__ = "flag_events"
    __table_args__ = (UniqueConstraint("device_id", "client_id", name="uq_flag_client"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    device_id: Mapped[int] = mapped_column(ForeignKey("devices.id", ondelete="CASCADE"), index=True)
    client_id: Mapped[str] = mapped_column(String(64))
    category: Mapped[str] = mapped_column(String(40))
    severity: Mapped[str] = mapped_column(String(16))
    domain: Mapped[str] = mapped_column(String(253))
    occurred_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    snippet: Mapped[str | None] = mapped_column(String(200))
    device: Mapped[Device] = relationship(back_populates="flag_events")


class PairingCode(Base):
    __tablename__ = "pairing_codes"

    id: Mapped[int] = mapped_column(primary_key=True)
    child_id: Mapped[int] = mapped_column(ForeignKey("children.id", ondelete="CASCADE"), index=True)
    code_hash: Mapped[str] = mapped_column(String(64))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    child: Mapped[Child] = relationship(back_populates="pairing_codes")
