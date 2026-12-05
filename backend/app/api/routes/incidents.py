"""Incident management endpoints for ScamShield Sentinel."""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_session
from app.models import Incident as IncidentModel

router = APIRouter(prefix="/api/v1/incidents", tags=["incidents"])


@router.get("/", response_model=list)
async def list_incidents(
    session_db: Session = Depends(get_session),
) -> list:
    """List all incidents.

    Per the ScamShield API contract:
    GET /api/v1/incidents
    """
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


@router.get("/{incident_id}", response_model=dict)
async def get_incident(
    incident_id: str,
    session_db: Session = Depends(get_session),
) -> dict:
    """Get incident details.

    Per the ScamShield API contract:
    GET /api/v1/analysis/{id}
    """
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


@router.post("/{incident_id}/report", response_model=dict)
async def generate_report(
    incident_id: str,
    session_db: Session = Depends(get_session),
) -> dict:
    """Generate a report for an incident.

    Per the ScamShield API contract:
    POST /api/v1/incidents/{id}/report
    """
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
    # TODO: Implement actual report generation
    return {
        "incident_id": incident.incident_id,
        "report_type": "threat_assessment",
        "generated_at": incident.created_at.isoformat() if incident.created_at else None,
        "content": "Report generation not yet implemented - manual review recommended.",
    }