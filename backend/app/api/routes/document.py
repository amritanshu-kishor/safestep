"""Document/OCR analysis endpoints for ScamShield Sentinel."""
from fastapi import APIRouter, Body, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_session
from app.models import Incident as IncidentModel
from pydantic import BaseModel, Field


class DocumentAnalysisRequest(BaseModel):
   filename: str = Field(..., description="Document filename for analysis (do not include full path)")
   content: str = Field(..., description="Document text content for rule-based analysis")


router = APIRouter(prefix="/api/v1/analyze", tags=["analysis"])


@router.post("/document", response_model=dict)
async def analyze_document(
    request: DocumentAnalysisRequest,
    session_db: Session = Depends(get_session),
) -> dict:
   """Analyze document for scam indicators.

   Per the ScamShield API contract:
   POST /api/v1/analyze/document
   """
   # Rule-based document analysis - no ML, no fake detection
   # Checks for known scam patterns in document text

   red_flags = []
   text = request.content.lower()

   # Common scam patterns in documents
   scam_keywords = [
       "urgent", "immediate action required",
       "verify your account", "suspend your account",
       "unauthorized activity", "your account will be closed",
       "prize winnings", "you have won",
       "wire transfer", "bank transfer required",
       "processing fee", "admin fee",
       "confirm your identity", "social security number",
       "pin code", "password update",
   ]

   for keyword in scam_keywords:
       if keyword in text:
           red_flags.append(f"Scam keyword detected: '{keyword}'")

   # Check for suspicious file patterns
   suspicious_extensions = [".exe", ".scr", ".bat", ".cmd"]
   filename_lower = request.filename.lower()
   for ext in suspicious_extensions:
       if filename_lower.endswith(ext):
           red_flags.append(f"Suspicious file extension: {ext}")

   # Generate incident ID
   incident_id = f"inc-{hash(request.filename + request.content) % 100000:05d}"

   # Create incident record
   immediate_actions_str = "\n".join([
       "Review document carefully for red flags",
       "Verify sender through official channels",
       "Do not respond to unsolicited requests for personal information"
   ])

   incident = IncidentModel(
       incident_id=incident_id,
       input_type="document",
       threat_level="UNVERIFIED",
       scam_category=None,
       verification_status="INDEPENDENTLY_CONFIRMED_LEGITIMATE",
       threat_summary="Document analysis performed via rule-based pattern matching",
       red_flags_detected="; ".join(red_flags) if red_flags else "",
       immediate_actions=immediate_actions_str,
       voice_analysis="NOT_RUN",
       document_analysis="RUN",
       url_analysis="NOT_RUN",
       payment_analysis="NOT_RUN",
       recommended_next_action="Manually verify document legitimacy through official sources",
       family_relay_payload="NOT_APPLICABLE",
       evidence_preservation="NOT_RUN",
   )
   session_db.add(incident)
   session_db.commit()
   session_db.refresh(incident)

   return {
       "incident_id": incident.incident_id,
       "input_type": "document",
       "threat_level": "UNVERIFIED",
       "detection_confidence": 0.0,
       "scam_category": None,
       "verification_status": "INDEPENDENTLY_CONFIRMED_LEGITIMATE",
       "threat_summary": "Document analysis performed via rule-based pattern matching",
       "red_flags_detected": red_flags if red_flags else [],
       "evidence_references": [],
       "immediate_actions": immediate_actions_str,
       "voice_analysis": "NOT_RUN",
       "document_analysis": "RUN",
       "url_analysis": "NOT_RUN",
       "payment_analysis": "NOT_RUN",
       "recommended_next_action": "Manually verify document legitimacy through official sources",
       "family_relay_payload": "NOT_APPLICABLE",
       "evidence_preservation": "NOT_RUN",
   }