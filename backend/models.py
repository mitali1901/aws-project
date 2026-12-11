from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import relationship
from database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(64), unique=True, nullable=False, index=True)
    email = Column(String(128), unique=True, nullable=False, index=True)
    full_name = Column(String(128), nullable=False)
    account_id = Column(String(32), nullable=False, default="482910384712")
    iam_role = Column(String(64), nullable=False, default="Route53Administrator")
    password_hash = Column(String(256), nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    sessions = relationship(
        "SessionToken",
        back_populates="user",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )


class SessionToken(Base):
    __tablename__ = "session_tokens"

    id = Column(Integer, primary_key=True, index=True)
    token = Column(String(128), unique=True, nullable=False, index=True)
    user_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    expires_at = Column(DateTime(timezone=True), nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    user = relationship("User", back_populates="sessions")


class HostedZone(Base):
    __tablename__ = "hosted_zones"

    id = Column(String(32), primary_key=True, index=True)
    domain_name = Column(String(255), unique=True, nullable=False, index=True)
    description = Column(Text, nullable=True, default="")
    zone_type = Column(String(16), nullable=False, default="Public", index=True)
    vpc_id = Column(String(64), nullable=True)
    vpc_region = Column(String(32), nullable=True)
    caller_reference = Column(String(64), nullable=False)
    created_by = Column(String(64), nullable=False, default="admin")
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(
        DateTime(timezone=True),
        default=utcnow,
        onupdate=utcnow,
        nullable=False,
    )

    records = relationship(
        "DNSRecord",
        back_populates="hosted_zone",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )


class DNSRecord(Base):
    __tablename__ = "dns_records"

    id = Column(Integer, primary_key=True, autoincrement=True, index=True)
    hosted_zone_id = Column(
        String(32),
        ForeignKey("hosted_zones.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    record_name = Column(String(255), nullable=False, index=True)
    record_type = Column(String(16), nullable=False, index=True)
    record_value = Column(Text, nullable=False)
    ttl = Column(Integer, nullable=False, default=300)
    routing_policy = Column(String(32), nullable=False, default="Simple")
    is_default = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(
        DateTime(timezone=True),
        default=utcnow,
        onupdate=utcnow,
        nullable=False,
    )

    hosted_zone = relationship("HostedZone", back_populates="records")
