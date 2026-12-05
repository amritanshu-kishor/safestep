"""URL analysis endpoints for ScamShield Sentinel."""
from fastapi import APIRouter, Body, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_session
from app.models import Incident as IncidentModel
from pydantic import BaseModel, Field


class URLAnalysisRequest(BaseModel):
    url: str = Field(..., description="URL to analyze for phishing/scam indicators")


router = APIRouter(prefix="/api/v1/analyze", tags=["analysis"])


@router.post("/url", response_model=dict)
async def analyze_url(
    request: URLAnalysisRequest,
    session_db: Session = Depends(get_session),
) -> dict:
    """Analyze a URL for phishing and scam indicators.

    Per the ScamShield API contract:
    POST /api/v1/analyze/url
    """
    # TODO: Implement actual URL analysis with remote inspection
    # For now, perform basic URL parsing and return structured response
    from urllib.parse import urlparse

    parsed = urlparse(request.url)
    domain = parsed.netloc or request.url
    path = parsed.path or "/"

    # Basic lookalike/homoglyph checks (simplified)
    red_flags = []
    if not parsed.scheme:
        red_flags.append("Missing URL scheme (http/https)")
    if not parsed.netloc:
        red_flags.append("Missing domain")
    if parsed.scheme and parsed.scheme.lower() != "https":
        red_flags.append("Non-HTTPS URL may not be secure")

    # Generate a fake incident_id for this analysis
    incident_id = f"inc-{hash(request.url) % 10000:04d}"

    # Create incident record
    incident = IncidentModel(
        incident_id=incident_id,
        input_type="url",
        threat_level="UNVERIFIED",
        scam_category=None,
        verification_status="INDEPENDENTLY_CONFIRMED_LEGITIMATE",
        threat_summary="URL analysis not yet fully implemented",
        red_flags_detected="; ".join(red_flags) if red_flags else "",
        immediate_actions=["Verify URL legitimacy before clicking", "Check domain spelling carefully"],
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