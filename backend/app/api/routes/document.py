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

   # Calibrate threat level, confidence, and verification status from detected red flags
   has_exec_ext = any(filename_lower.endswith(ext) for ext in suspicious_extensions)
   flag_count = len(red_flags)
   if has_exec_ext or flag_count >= 3:
       threat_level = "CRITICAL" if has_exec_ext else "HIGH"
       detection_confidence = round(min(0.95, 0.72 + 0.07 * flag_count), 2)
       verification_status = "SUSPICIOUS"
       scam_category = "Document Fraud / Phishing"
   elif flag_count == 2:
       threat_level = "HIGH"
       detection_confidence = 0.78
       verification_status = "SUSPICIOUS"
       scam_category = "Document Fraud / Phishing"
   elif flag_count == 1:
       threat_level = "MEDIUM"
       detection_confidence = 0.62
       verification_status = "SUSPICIOUS"
       scam_category = "Suspicious Document Content"
   else:
       threat_level = "LOW"
       detection_confidence = 0.45
       verification_status = "UNVERIFIED"
       scam_category = None

   # Generate incident ID
   incident_id = f"inc-{abs(hash(request.filename + request.content)) % 100000:05d}"

   # Create incident record
   immediate_actions_str = "\n".join([
       "Review document carefully for red flags",
       "Verify sender through official channels",
       "Do not respond to unsolicited requests for personal information"
   ])

   incident = IncidentModel(
       incident_id=incident_id,
       input_type="document",
       threat_level=threat_level,
       scam_category=scam_category,
       detection_confidence=detection_confidence,
       verification_status=verification_status,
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
       "threat_level": threat_level,
       "detection_confidence": detection_confidence,
       "scam_category": scam_category,
       "verification_status": verification_status,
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