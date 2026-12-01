"""SQLAlchemy ORM models.

Values that are lists/objects (record values, alias targets, change details) are stored as JSON
columns — SQLite stores them as TEXT, which keeps the schema simple while still being queryable.
"""
from datetime import datetime, timezone

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Account(Base):
    """A mocked AWS account. Hosted zones are scoped to an account."""

    __tablename__ = "accounts"

    id: Mapped[str] = mapped_column(String(12), primary_key=True)  # 12-digit AWS account id
    alias: Mapped[str] = mapped_column(String(63), unique=True)
    name: Mapped[str] = mapped_column(String(128))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    users: Mapped[list["User"]] = relationship(back_populates="account")


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    account_id: Mapped[str] = mapped_column(ForeignKey("accounts.id", ondelete="CASCADE"), index=True)
    username: Mapped[str] = mapped_column(String(64))
    password_hash: Mapped[str] = mapped_column(String(256))
    role: Mapped[str] = mapped_column(String(64), default="Admin")
    email: Mapped[str] = mapped_column(String(255), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    account: Mapped[Account] = relationship(back_populates="users")

    __table_args__ = (UniqueConstraint("account_id", "username", name="uq_user_account_username"),)


class AuthSession(Base):
    __tablename__ = "sessions"

    token: Mapped[str] = mapped_column(String(128), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))

    user: Mapped[User] = relationship()


class HostedZone(Base):
    __tablename__ = "hosted_zones"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)  # e.g. Z0289227IH4AIB5Y41KAY
    account_id: Mapped[str] = mapped_column(ForeignKey("accounts.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(255), index=True)  # normalized, no trailing dot
    description: Mapped[str] = mapped_column(String(256), default="")
    type: Mapped[str] = mapped_column(String(16), default="public")  # public | private
    tier: Mapped[str] = mapped_column(String(16), default="standard")  # standard | advanced
    vpc_region: Mapped[str | None] = mapped_column(String(32), nullable=True)
    vpc_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    query_logging_arn: Mapped[str | None] = mapped_column(String(512), nullable=True)
    caller_reference: Mapped[str] = mapped_column(String(128))
    created_by: Mapped[str] = mapped_column(String(64), default="Route 53")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    records: Mapped[list["Record"]] = relationship(
        back_populates="zone", cascade="all, delete-orphan", passive_deletes=True
    )
    tags: Mapped[list["HostedZoneTag"]] = relationship(
        back_populates="zone", cascade="all, delete-orphan", passive_deletes=True, order_by="HostedZoneTag.key"
    )


class HostedZoneTag(Base):
    __tablename__ = "hosted_zone_tags"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    zone_id: Mapped[str] = mapped_column(ForeignKey("hosted_zones.id", ondelete="CASCADE"), index=True)
    key: Mapped[str] = mapped_column(String(128))
    value: Mapped[str] = mapped_column(String(256), default="")

    zone: Mapped[HostedZone] = relationship(back_populates="tags")

    __table_args__ = (UniqueConstraint("zone_id", "key", name="uq_zone_tag_key"),)


class Record(Base):
    """A resource record set (name + type [+ set identifier]) with one or more values."""

    __tablename__ = "records"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    zone_id: Mapped[str] = mapped_column(ForeignKey("hosted_zones.id", ondelete="CASCADE"))
    name: Mapped[str] = mapped_column(String(255))  # fully-qualified, no trailing dot
    type: Mapped[str] = mapped_column(String(8))
    ttl: Mapped[int | None] = mapped_column(Integer, nullable=True)  # null for alias records
    values: Mapped[list[str]] = mapped_column(JSON, default=list)
    alias: Mapped[bool] = mapped_column(Boolean, default=False)
    alias_target: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    routing_policy: Mapped[str] = mapped_column(String(16), default="simple")
    set_identifier: Mapped[str | None] = mapped_column(String(128), nullable=True)
    weight: Mapped[int | None] = mapped_column(Integer, nullable=True)
    region: Mapped[str | None] = mapped_column(String(32), nullable=True)
    failover: Mapped[str | None] = mapped_column(String(16), nullable=True)
    geolocation: Mapped[str | None] = mapped_column(String(64), nullable=True)
    health_check_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    protected: Mapped[bool] = mapped_column(Boolean, default=False)
    is_default: Mapped[bool] = mapped_column(Boolean, default=False)  # apex SOA / NS created with the zone
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    zone: Mapped[HostedZone] = relationship(back_populates="records")

    __table_args__ = (
        Index("ix_records_zone_name_type", "zone_id", "name", "type"),
    )


class ChangeLog(Base):
    """Audit trail shown in the hosted zone 'Change history' tab."""

    __tablename__ = "change_log"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    change_id: Mapped[str] = mapped_column(String(32), index=True)  # e.g. C0123ABC... groups a batch
    zone_id: Mapped[str] = mapped_column(ForeignKey("hosted_zones.id", ondelete="CASCADE"), index=True)
    action: Mapped[str] = mapped_column(String(16))  # CREATE | UPSERT | DELETE
    record_name: Mapped[str] = mapped_column(String(255))
    record_type: Mapped[str] = mapped_column(String(8))
    details: Mapped[dict] = mapped_column(JSON, default=dict)
    performed_by: Mapped[str] = mapped_column(String(128), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Notification(Base):
    """Mocked console notifications (AWS Health events + app events)."""

    __tablename__ = "notifications"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    account_id: Mapped[str] = mapped_column(ForeignKey("accounts.id", ondelete="CASCADE"), index=True)
    source: Mapped[str] = mapped_column(String(64), default="AWS Health Event")
    title: Mapped[str] = mapped_column(Text)
    resource: Mapped[str] = mapped_column(String(255), default="")
    status: Mapped[str] = mapped_column(String(32), default="Open")
    read: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
