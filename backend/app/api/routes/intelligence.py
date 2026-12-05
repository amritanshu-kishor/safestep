"""Threat intelligence indicator lookup endpoints."""
from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_session
from app.models import Incident

router = APIRouter(prefix="/api/v1", tags=["intelligence"])

KNOWN_FRAUD_PATTERNS = [
    {
        "id": "pat-digital-arrest",
        "indicator": "Digital Arrest / Impersonated Law Enforcement",
        "indicatorType": "pattern",
        "reputation": "malicious",
        "source": "ScamShield Rule Engine",
        "verifiedAt": "2026-12-05T00:00:00+00:00",
        "summary": "Coercion scripts claiming immediate arrest, CBI/police video interrogation, or frozen bank accounts.",
    },
    {
        "id": "pat-upi-collect",
        "indicator": "fakesupport / refund-collect UPI handles",
        "indicatorType": "upi",
        "reputation": "suspicious",
        "source": "ScamShield Payment Intelligence",
        "verifiedAt": "2026-12-05T00:00:00+00:00",
        "summary": "Collect requests disguised as KYC verification or merchant refunds.",
    },
]


@router.get("/threat-intelligence", response_model=list)
async def list_threat_intelligence(
    q: Optional[str] = Query(default=None, description="Optional indicator search filter"),
    session_db: Session = Depends(get_session),
) -> list:
    """Return threat intelligence indicators from recorded incidents and local rule patterns."""
    entries: list[dict] = []

    incidents = (
        session_db.query(Incident)
        .order_by(Incident.created_at.desc())
        .limit(50)
        .all()
    )

    for inc in incidents:
        if not inc.red_flags_detected and inc.threat_level not in ("CRITICAL", "HIGH", "MEDIUM"):
            continue
        reputation = (
            "malicious"
            if inc.threat_level == "CRITICAL"
            else "suspicious"
            if inc.threat_level in ("HIGH", "MEDIUM")
            else "inconclusive"
        )
        ind_type = (
            "url"
            if inc.input_type == "url"
            else "upi"
            if inc.input_type == "payment"
            else "pattern"
        )
        entries.append(
            {
                "id": f"inc-intel-{inc.incident_id}",
                "indicator": inc.scam_category or f"{inc.input_type.upper()} ({inc.incident_id})",
                "indicatorType": ind_type,
                "reputation": reputation,
                "source": "Recorded Incident Telemetry",
                "verifiedAt": inc.created_at.isoformat() if inc.created_at else None,
                "summary": inc.red_flags_detected or inc.threat_summary or "Flagged during analysis.",
            }
        )

    entries.extend(KNOWN_FRAUD_PATTERNS)

    if q and q.strip():
        needle = q.strip().lower()
        entries = [
            e
            for e in entries
            if needle in e["indicator"].lower()
            or needle in e["summary"].lower()
            or needle in e["indicatorType"].lower()
        ]

    return entries
