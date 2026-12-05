"""Audio analysis endpoints for ScamShield Sentinel."""
from fastapi import APIRouter, Body, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_session
from app.models import Incident as IncidentModel
from pydantic import BaseModel, Field


class AudioAnalysisRequest(BaseModel):
   filename: str = Field(..., description="Audio filename for analysis (do not include full path)")
   duration: float = Field(..., description="Audio duration in seconds")
   sample_rate: int = Field(..., description="Audio sample rate in Hz")


router = APIRouter(prefix="/api/v1/analyze", tags=["analysis"])


@router.post("/audio", response_model=dict)
async def analyze_audio(
    request: AudioAnalysisRequest,
    session_db: Session = Depends(get_session),
) -> dict:
   """Analyze audio for scam indicators.

   Per the ScamShield API contract:
   POST /api/v1/analyze/audio
   """
   # Rule-based audio analysis - no ML, no fake detection
   # Checks for suspicious patterns in audio filename and metadata

   red_flags = []

   # Check filename for suspicious patterns
   filename_lower = request.filename.lower()

   # Common scam audio patterns
   suspicious_keywords = [
       "voice", "recording", "voicemail",
       "urgent", "important",
       "bank", "fraud", "security",
       "confirm", "verify",
   ]

   for keyword in suspicious_keywords:
       if keyword in filename_lower:
           red_flags.append(f"Suspicious audio keyword in filename: '{keyword}'")

   # Check for typical scam audio file patterns
   scam_extensions = [".exe", ".scr", ".bat", ".cmd"]
   for ext in scam_extensions:
       if filename_lower.endswith(ext):
           red_flags.append(f"Suspicious audio file extension: {ext}")

   # Warning for short duration (common in voice phishing/vishing)
   if request.duration > 0 and request.duration < 5:
       red_flags.append("Very short audio duration may be prerecorded vishing attempt")
   if request.duration > 60:
       red_flags.append("Long audio duration may contain automated voice message")

   # Calibrate threat level, confidence, and verification status from detected red flags
   has_exec_ext = any(filename_lower.endswith(ext) for ext in scam_extensions)
   flag_count = len(red_flags)
   if has_exec_ext or flag_count >= 3:
       threat_level = "CRITICAL" if has_exec_ext else "HIGH"
       detection_confidence = round(min(0.95, 0.72 + 0.07 * flag_count), 2)
       verification_status = "SUSPICIOUS"
       scam_category = "Voice Phishing / Vishing"
   elif flag_count == 2:
       threat_level = "HIGH"
       detection_confidence = 0.78
       verification_status = "SUSPICIOUS"
       scam_category = "Voice Phishing / Vishing"
   elif flag_count == 1:
       threat_level = "MEDIUM"
       detection_confidence = 0.62
       verification_status = "SUSPICIOUS"
       scam_category = "Potential Vishing Indicator"
   else:
       threat_level = "LOW"
       detection_confidence = 0.45
       verification_status = "UNVERIFIED"
       scam_category = None

   # Generate incident ID
   incident_id = f"inc-{abs(hash(request.filename)) % 100000:05d}"

   # Create incident record
   immediate_actions_str = "Review audio characteristics and verify through official channels"

   incident = IncidentModel(
       incident_id=incident_id,
       input_type="audio",
       threat_level=threat_level,
       scam_category=scam_category,
       detection_confidence=detection_confidence,
       verification_status=verification_status,
       threat_summary="Audio analysis performed via rule-based pattern matching on filename and metadata",
       red_flags_detected="; ".join(red_flags) if red_flags else "",
       immediate_actions=immediate_actions_str,
       voice_analysis="RUN",  # Audio was analyzed (rule-based)
       document_analysis="NOT_RUN",
       url_analysis="NOT_RUN",
       payment_analysis="NOT_RUN",
       recommended_next_action="Verify caller through official bank channels",
       family_relay_payload="NOT_APPLICABLE",
       evidence_preservation="NOT_RUN",
   )
   session_db.add(incident)
   session_db.commit()
   session_db.refresh(incident)

   return {
       "incident_id": incident.incident_id,
       "input_type": "audio",
       "threat_level": threat_level,
       "detection_confidence": detection_confidence,
       "scam_category": scam_category,
       "verification_status": verification_status,
       "threat_summary": "Audio analysis performed via rule-based pattern matching on filename and metadata",
       "red_flags_detected": red_flags if red_flags else [],
       "evidence_references": [],
       "immediate_actions": immediate_actions_str,
       "voice_analysis": "RUN",
       "document_analysis": "NOT_RUN",
       "url_analysis": "NOT_RUN",
       "payment_analysis": "NOT_RUN",
       "recommended_next_action": "Verify caller through official bank channels",
       "family_relay_payload": "NOT_APPLICABLE",
       "evidence_preservation": "NOT_RUN",
   }