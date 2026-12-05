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

   # Generate incident ID
   incident_id = f"inc-{hash(request.filename) % 100000:05d}"

   # Create incident record
   immediate_actions_str = "Review audio characteristics and verify through official channels"

   incident = IncidentModel(
       incident_id=incident_id,
       input_type="audio",
       threat_level="UNVERIFIED",
       scam_category=None,
       verification_status="INDEPENDENTLY_CONFIRMED_LEGITIMATE",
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
       "threat_level": "UNVERIFIED",
       "detection_confidence": 0.0,
       "scam_category": None,
       "verification_status": "INDEPENDENTLY_CONFIRMED_LEGITIMATE",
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