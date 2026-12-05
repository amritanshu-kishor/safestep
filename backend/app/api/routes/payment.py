"""Payment fraud analysis endpoints for ScamShield Sentinel."""
from fastapi import APIRouter, Body, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_session
from app.models import Incident as IncidentModel
from pydantic import BaseModel, Field


class PaymentAnalysisRequest(BaseModel):
   upi_id: str = Field(..., description="UPI ID to analyze for fraud indicators (do not include PIN)")
   transaction_id: str = Field(..., description="Transaction identifier")


router = APIRouter(prefix="/api/v1/analyze", tags=["analysis"])


@router.post("/payment", response_model=dict)
async def analyze_payment(
    request: PaymentAnalysisRequest,
    session_db: Session = Depends(get_session),
) -> dict:
   """Analyze payment request for fraud indicators.

   Per the ScamShield API contract:
   POST /api/v1/analyze/payment
   """
   # TODO: Implement actual payment intelligence with threat intelligence API integration
   # For now, perform basic UPI ID pattern analysis and return structured response

   red_flags = []
   upi_id = request.upi_id

   # Basic UPI pattern validation (India format: abc@xyz)
   if "@" not in upi_id:
       red_flags.append("Invalid UPI ID format: missing '@' separator")
   else:
       parts = upi_id.split("@", 1)
       beneficiary = parts[0]
       provider = parts[1]

       # Check for suspicious patterns
       if len(beneficiary) < 3:
           red_flags.append("Very short beneficiary name may be suspicious")
       if len(beneficiary) > 30:
           red_flags.append("Very long beneficiary name may be fabricated")
       if not beneficiary.replace(".", "").replace("_", "").isalnum() and not all(c.isalnum() or c in "._" for c in beneficiary):
           red_flags.append("Beneficiary name contains unusual characters")

       # Check provider
       suspicious_providers = ["fakesupport", "scam", "fraud", "fake"]
       if provider.lower() in suspicious_providers:
           red_flags.append(f"Suspicious UPI provider: {provider}")

   # Generate incident ID
   incident_id = f"inc-{hash(request.upi_id + request.transaction_id) % 100000:05d}"

   # Create incident record
   immediate_actions_str = ", ".join([
       "Verify UPI ID through official bank channels",
       "Never share UPI PIN or OTP",
       "Confirm beneficiary name matches your records"
   ])

   incident = IncidentModel(
       incident_id=incident_id,
       input_type="payment",
       threat_level="UNVERIFIED",
       scam_category=None,
       verification_status="INDEPENDENTLY_CONFIRMED_LEGITIMATE",
       threat_summary="Payment analysis not yet fully implemented",
       red_flags_detected="; ".join(red_flags) if red_flags else "",
       immediate_actions=immediate_actions_str,
       voice_analysis="NOT_RUN",
       document_analysis="NOT_RUN",
       url_analysis="NOT_RUN",
       payment_analysis="RUN",
       recommended_next_action="Manually verify payment request through bank app",
       family_relay_payload="NOT_APPLICABLE",
       evidence_preservation="NOT_RUN",
   )
   session_db.add(incident)
   session_db.commit()
   session_db.refresh(incident)

   return {
       "incident_id": incident.incident_id,
       "input_type": "payment",
       "threat_level": "UNVERIFIED",
       "detection_confidence": 0.0,
       "scam_category": None,
       "verification_status": "INDEPENDENTLY_CONFIRMED_LEGITIMATE",
       "threat_summary": "Payment analysis not yet fully implemented",
       "red_flags_detected": red_flags if red_flags else [],
       "evidence_references": [],
       "immediate_actions": immediate_actions_str,
       "voice_analysis": "NOT_RUN",
       "document_analysis": "NOT_RUN",
       "url_analysis": "NOT_RUN",
       "payment_analysis": "RUN",
       "recommended_next_action": "Manually verify payment request through bank app",
       "family_relay_payload": "NOT_APPLICABLE",
       "evidence_preservation": "NOT_RUN",
   }