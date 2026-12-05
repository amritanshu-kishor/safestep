"""Analysis endpoints for ScamShield Sentinel."""
from fastapi import APIRouter, Body, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_session
from app.models import Incident
from pydantic import BaseModel, Field


class TextAnalysisRequest(BaseModel):
    text: str = Field(..., description="Text to analyze for scam indicators")


class URLAnalysisRequest(BaseModel):
    url: str = Field(..., description="URL to analyze for phishing/scam indicators")


router = APIRouter(prefix="/api/v1/analyze", tags=["analysis"])


@router.post("/text", response_model=dict)
async def analyze_text(
    request: TextAnalysisRequest,
    session_db: Session = Depends(get_session),
) -> dict:
    """Analyze text for scam indicators.

    Per the ScamShield API contract:
    POST /api/v1/analyze/text
    """
    # TODO: Implement actual text analysis with rule engine
    # Create and persist incident
    incident = Incident(
        incident_id=f"inc-{hash(request.text) % 10000:04d}",
        input_type="text",
        threat_level="UNVERIFIED",
        scam_category=None,
        verification_status="INDEPENDENTLY_CONFIRMED_LEGITIMATE",
        threat_summary="Text analysis not yet implemented",
        red_flags_detected="",
        immediate_actions=", ".join(["Review message carefully for red flags"]),
        voice_analysis="NOT_RUN",
        document_analysis="NOT_RUN",
        url_analysis="NOT_RUN",
        payment_analysis="NOT_RUN",
        recommended_next_action="Manual review recommended",
        family_relay_payload="NOT_APPLICABLE",
        evidence_preservation="NOT_RUN",
    )
    session_db.add(incident)
    session_db.commit()
    session_db.refresh(incident)

    return {
        "incident_id": incident.incident_id,
        "input_type": "text",
        "threat_level": "UNVERIFIED",
        "detection_confidence": 0.0,
        "scam_category": None,
        "verification_status": "INDEPENDENTLY_CONFIRMED_LEGITIMATE",
        "threat_summary": "Text analysis not yet implemented",
        "red_flags_detected": [],
        "evidence_references": [],
        "immediate_actions": ["Review message carefully for red flags"],
        "voice_analysis": "NOT_RUN",
        "document_analysis": "NOT_RUN",
        "url_analysis": "NOT_RUN",
        "payment_analysis": "NOT_RUN",
        "recommended_next_action": "Manual review recommended",
        "family_relay_payload": "NOT_APPLICABLE",
        "evidence_preservation": "NOT_RUN",
    }


@router.post("/url", response_model=dict)
async def analyze_url(
    request: URLAnalysisRequest,
    session_db: Session = Depends(get_session),
) -> dict:
    """Analyze a URL for phishing and scam indicators.

    Per the ScamShield API contract:
    POST /api/v1/analyze/url
    """
    # Basic URL parsing and safety checks
    from urllib.parse import urlparse

    parsed = urlparse(request.url)
    domain = parsed.netloc or request.url
    path = parsed.path or "/"

    # Basic red flag detection
    red_flags = []
    if not parsed.scheme:
        red_flags.append("Missing URL scheme (http/https)")
    if not parsed.netloc:
        red_flags.append("Missing domain")
    if parsed.scheme and parsed.scheme.lower() != "https":
        red_flags.append("Non-HTTPS URL may not be secure")

    # Generate incident ID
    incident_id = f"inc-{hash(request.url) % 10000:04d}"

    # Create incident record
    incident = Incident(
        incident_id=incident_id,
        input_type="url",
        threat_level="UNVERIFIED",
        scam_category=None,
        verification_status="INDEPENDENTLY_CONFIRMED_LEGITIMATE",
        threat_summary="URL analysis not yet fully implemented",
        red_flags_detected="; ".join(red_flags) if red_flags else "",
        immediate_actions=", ".join(["Verify URL legitimacy before clicking", "Check domain spelling carefully"]),
        voice_analysis="NOT_RUN",
        document_analysis="NOT_RUN",
        url_analysis="RUN",
        payment_analysis="NOT_RUN",
        recommended_next_action="Manually verify the URL through official sources",
        family_relay_payload="NOT_APPLICABLE",
        evidence_preservation="NOT_RUN",
    )
    session_db.add(incident)
    session_db.commit()
    session_db.refresh(incident)

    return {
        "incident_id": incident.incident_id,
        "input_type": "url",
        "threat_level": "UNVERIFIED",
        "detection_confidence": 0.0,
        "scam_category": None,
        "verification_status": "INDEPENDENTLY_CONFIRMED_LEGITIMATE",
        "threat_summary": "URL analysis not yet fully implemented",
        "red_flags_detected": red_flags if red_flags else [],
        "evidence_references": [],
        "immediate_actions": ["Verify URL legitimacy before clicking", "Check domain spelling carefully"],
        "voice_analysis": "NOT_RUN",
        "document_analysis": "NOT_RUN",
        "url_analysis": "RUN",
        "payment_analysis": "NOT_RUN",
        "recommended_next_action": "Manually verify the URL through official sources",
        "family_relay_payload": "NOT_APPLICABLE",
        "evidence_preservation": "NOT_RUN",
    }


@router.get("/incidents", response_model=list)
async def list_incidents(
    session_db: Session = Depends(get_session),
) -> list:
    """List all incidents.

    Per the ScamShield API contract:
    GET /api/v1/incidents
    """
    from ..models import Incident as IncidentModel
    incidents = (
        session_db.query(IncidentModel)
        .order_by(IncidentModel.created_at.desc())
        .all()
    )
    return [
        {
            "id": str(inc.id),
            "incident_id": inc.incident_id,
            "input_type": inc.input_type,
            "threat_level": inc.threat_level,
            "scam_category": inc.scam_category,
            "created_at": inc.created_at.isoformat() if inc.created_at else None,
        }
        for inc in incidents
    ]


@router.get("/incidents/{incident_id}", response_model=dict)
async def get_incident(
    incident_id: str,
    session_db: Session = Depends(get_session),
) -> dict:
    """Get incident details.

    Per the ScamShield API contract:
    GET /api/v1/analysis/{id}
    """
    from ..models import Incident as IncidentModel
    incident = (
        session_db.query(IncidentModel)
        .filter(IncidentModel.incident_id == incident_id)
        .first()
    )
    if not incident:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Incident not found",
        )
    return {
        "incident_id": incident.incident_id,
        "input_type": incident.input_type,
        "threat_level": incident.threat_level,
        "scam_category": incident.scam_category,
        "detection_confidence": incident.detection_confidence,
        "verification_status": incident.verification_status,
        "threat_summary": incident.threat_summary,
        "red_flags_detected": incident.red_flags_detected,
        "evidence_references": incident.evidence_references,
        "immediate_actions": incident.immediate_actions,
        "voice_analysis": incident.voice_analysis,
        "document_analysis": incident.document_analysis,
        "url_analysis": incident.url_analysis,
        "payment_analysis": incident.payment_analysis,
        "recommended_next_action": incident.recommended_next_action,
        "family_relay_payload": incident.family_relay_payload,
        "evidence_preservation": incident.evidence_preservation,
        "created_at": incident.created_at.isoformat() if incident.created_at else None,
    }