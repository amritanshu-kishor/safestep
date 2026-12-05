"""Family Guardian trusted contacts and alert relay endpoints."""
from datetime import datetime, timezone
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database import get_session
from app.models import GuardianAlert, GuardianContact

router = APIRouter(prefix="/api/v1/guardian", tags=["guardian"])


class CreateGuardianContactRequest(BaseModel):
    name: str = Field(..., min_length=1)
    relationship: str = Field(..., min_length=1)
    channel: str = Field(..., min_length=1)
    alertPreference: Literal["critical_only", "high_and_critical", "all_suspicious"] = "high_and_critical"
    consentConfirmed: bool = False


class SendGuardianAlertRequest(BaseModel):
    contactId: str = Field(..., min_length=1)
    incidentId: Optional[str] = None
    message: str = Field(..., min_length=1)


def _serialize_contact(c: GuardianContact) -> dict:
    return {
        "id": str(c.id),
        "name": c.name,
        "relationship": c.relationship,
        "channel": c.channel,
        "consentStatus": c.consent_status,
        "alertPreference": c.alert_preference,
        "lastNotifiedAt": c.last_notified_at.isoformat() if c.last_notified_at else None,
    }


def _serialize_alert(a: GuardianAlert) -> dict:
    return {
        "id": str(a.id),
        "contactId": str(a.contact_id),
        "contactName": a.contact_name,
        "incidentId": a.incident_id,
        "severity": a.severity,
        "status": a.status,
        "createdAt": a.created_at.isoformat() if a.created_at else datetime.now(timezone.utc).isoformat(),
        "summary": a.summary,
    }


@router.get("/contacts", response_model=list)
async def list_contacts(session_db: Session = Depends(get_session)) -> list:
    """List all configured Family Guardian trusted contacts."""
    contacts = (
        session_db.query(GuardianContact)
        .order_by(GuardianContact.created_at.desc())
        .all()
    )
    return [_serialize_contact(c) for c in contacts]


@router.post("/contacts", response_model=dict, status_code=status.HTTP_201_CREATED)
async def create_contact(
    request: CreateGuardianContactRequest,
    session_db: Session = Depends(get_session),
) -> dict:
    """Register a new trusted contact after explicit consent confirmation."""
    if not request.consentConfirmed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Explicit consent confirmation is required to add a trusted contact.",
        )

    contact = GuardianContact(
        name=request.name.strip(),
        relationship=request.relationship.strip(),
        channel=request.channel.strip(),
        consent_status="authorized",
        alert_preference=request.alertPreference,
    )
    session_db.add(contact)
    session_db.commit()
    session_db.refresh(contact)
    return _serialize_contact(contact)


@router.get("/alerts", response_model=list)
async def list_alerts(session_db: Session = Depends(get_session)) -> list:
    """List dispatched Family Guardian alerts."""
    alerts = (
        session_db.query(GuardianAlert)
        .order_by(GuardianAlert.created_at.desc())
        .all()
    )
    return [_serialize_alert(a) for a in alerts]


@router.post("/alerts", response_model=dict, status_code=status.HTTP_201_CREATED)
async def send_alert(
    request: SendGuardianAlertRequest,
    session_db: Session = Depends(get_session),
) -> dict:
    """Dispatch an alert to an authorized Family Guardian contact."""
    try:
        cid = int(request.contactId)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid contact identifier.",
        ) from exc

    contact = session_db.query(GuardianContact).filter(GuardianContact.id == cid).first()
    if not contact:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Trusted contact not found.",
        )
    if contact.consent_status != "authorized":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Contact has not authorized alert relays.",
        )

    now = datetime.now(timezone.utc)
    contact.last_notified_at = now
    alert = GuardianAlert(
        contact_id=contact.id,
        contact_name=contact.name,
        incident_id=request.incidentId,
        severity="HIGH",
        status="sent",
        summary=request.message.strip(),
        created_at=now,
    )
    session_db.add(alert)
    session_db.commit()
    session_db.refresh(alert)
    return _serialize_alert(alert)
