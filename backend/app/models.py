"""SQLAlchemy models for ScamShield Sentinel."""
from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, DateTime, Float, Boolean
from .database import Base


class User(Base):
    """User model for authentication and authorization."""
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    is_active = Column(Boolean, default=True)
    is_superuser = Column(Boolean, default=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(
        DateTime,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )


class Incident(Base):
    """Incident model representing a reported scam case."""
    __tablename__ = "incidents"

    id = Column(Integer, primary_key=True, index=True)
    incident_id = Column(String, unique=True, index=True, nullable=False)
    user_id = Column(Integer, nullable=True)  # FK to users; nullable for anonymous reports
    input_type = Column(String, nullable=False)  # text, audio, document, url, payment, multimodal
    threat_level = Column(String, nullable=True)  # CRITICAL, HIGH, MEDIUM, LOW, UNVERIFIED, etc.
    scam_category = Column(String, nullable=True)
    detection_confidence = Column(Float, nullable=True)
    verification_status = Column(String, nullable=True)  # VERIFIED, UNVERIFIED, etc.
    threat_summary = Column(String, nullable=True)
    red_flags_detected = Column(String, nullable=True, server_default="")
    evidence_references = Column(String, nullable=True)
    immediate_actions = Column(String, nullable=True)
    voice_analysis = Column(String, nullable=True, server_default="NOT_RUN")
    document_analysis = Column(String, nullable=True, server_default="NOT_RUN")
    url_analysis = Column(String, nullable=True, server_default="NOT_RUN")
    payment_analysis = Column(String, nullable=True, server_default="NOT_RUN")
    recommended_next_action = Column(String, nullable=True)
    family_relay_payload = Column(String, nullable=True, server_default="NOT_APPLICABLE")
    evidence_preservation = Column(String, nullable=True, server_default="NOT_RUN")
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))


class GuardianContact(Base):
    """Authorized trusted contact for Family Guardian relays."""
    __tablename__ = "guardian_contacts"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    relationship = Column(String, nullable=False)
    channel = Column(String, nullable=False)
    consent_status = Column(String, nullable=False, default="authorized")
    alert_preference = Column(String, nullable=False, default="high_and_critical")
    last_notified_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))


class GuardianAlert(Base):
    """Dispatched Family Guardian alert record."""
    __tablename__ = "guardian_alerts"

    id = Column(Integer, primary_key=True, index=True)
    contact_id = Column(Integer, nullable=False, index=True)
    contact_name = Column(String, nullable=False)
    incident_id = Column(String, nullable=True)
    severity = Column(String, nullable=False, default="HIGH")
    status = Column(String, nullable=False, default="sent")
    summary = Column(String, nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))