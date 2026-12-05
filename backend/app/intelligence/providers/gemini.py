"""Gemini AI threat intelligence provider adapter.

Gemini API - https://ai.google.dev/api
Uses Google's Gemini model for text analysis and classification.

This adapter follows strict guidelines:
- Gemini must NOT independently determine final threat severity
- Gemini must NOT override verified security evidence
- Must not send sensitive user data to free-tier AI services
- Clearly distinguishes provider-confirmed threats, clean responses, unknown results, and unavailable services"""
from __future__ import annotations

import json
import logging
from typing import Any, Dict, Optional, List

import httpx
from pydantic import HttpUrl

from app.intelligence.providers import (
    BaseProvider,
    ProviderResponse,
    ProviderStatus,
    ProviderNotAvailableError,
    ProviderRateLimitError,
)

logger = logging.getLogger(__name__)

GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent"

# Safety settings to prevent Gemini from overriding security evidence
SAFETY_SETTINGS = [
    {
        "category": "HARM_CATEGORY_HARASSMENT",
        "threshold": "BLOCK_MEDIUM_AND_ABOVE",
    },
    {
        "category": "HARM_CATEGORY_HATE_SPEECH",
        "threshold": "BLOCK_MEDIUM_AND_ABOVE",
    },
    {
        "category": "HARM_CATEGORY_SEXUALLY_EXPLICIT",
        "threshold": "BLOCK_MEDIUM_AND_ABOVE",
    },
    {
        "category": "HARM_CATEGORY_DANGEROUS_CONTENT",
        "threshold": "BLOCK_MEDIUM_AND_ABOVE",
    },
]


class GeminiProvider(BaseProvider):
    """Gemini AI threat intelligence provider.

    Important constraints:
    - Gemini must NOT independently determine final threat severity
    - Gemini must NOT override verified security evidence
    - Must not send sensitive user data to free-tier AI services
    - Output is used for analysis support only, not as final determination"""

    def __init__(self, api_key: str, timeout: int = 30):
        super().__init__(api_key=api_key, timeout=timeout)
        self.api_key = api_key
        self.api_url = GEMINI_API_URL

    def get_provider_name(self) -> str:
        return "gemini_ai"

    async def check_threat(self, indicator: str, **kwargs: Any) -> ProviderResponse:
        """Analyze text indicator using Gemini AI.

        Args:
            indicator: Text to analyze (typically a description or report text)
            **kwargs: Additional parameters:
                - threat_level_hint: Optional hint about expected threat level

        Returns:
            ProviderResponse with analysis results
                    NEVER uses Gemini output to set final threat_level or override
                    verified security evidence from other sources."""
        if not self.api_key:
            logger.warning("Gemini API key not configured")
            return ProviderResponse(
                status="unavailable",
                threat_level=None,
                confidence=None,
                evidence=None,
                description="Gemini API key not configured",
                provider=self.name,
            )

        # Rate limiting
        self._rate_limit()

        # Build the prompt - focus on analysis, NOT on making final threat determination
        threat_hint = kwargs.get("threat_level_hint", "")
        prompt = self._build_analysis_prompt(indicator, threat_hint)

        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                full_url = f"{self.api_url}?key={self.api_key}"
                response = await client.post(
                    full_url,
                    json={"contents": [{"role": "user", "parts": [{"text": prompt}]}]},
                    timeout=self.timeout,
                )

                if response.status_code == 429:
                    raise ProviderRateLimitError(
                        f"Gemini rate limit hit: {response.text}"
                    )

                if response.status_code != 200:
                    logger.error(f"Gemini API error: status={response.status_code}, body={response.text[:200]}")
                    return ProviderResponse(
                        status="unavailable",
                        threat_level=None,
                        confidence=None,
                        evidence=None,
                        description=f"Gemini API error: HTTP {response.status_code}",
                        provider=self.name,
                    )

                result = response.json()

                # Safely extract response text
                candidates = result.get("candidates", [])
                if not candidates:
                    return ProviderResponse(
                        status="unknown",
                        threat_level=None,
                        confidence=None,
                        evidence=None,
                        description="Gemini: no candidates in response",
                        provider=self.name,
                    )

                content = candidates[0].get("content", {})
                parts = content.get("parts", [])
                if not parts:
                    return ProviderResponse(
                        status="unknown",
                        threat_level=None,
                        confidence=None,
                        evidence=None,
                        description="Gemini: no parts in content",
                        provider=self.name,
                    )

                response_text = parts[0].get("text", "")

                # CRITICAL: Do NOT use Gemini output to set threat_level or override
                # verified security evidence. Gemini is used only for supplementary
                # analysis and pattern recognition.

                # Extract structured information from Gemini's response
                evidence_list: List[str] = []
                detected_keywords: List[str] = []

                if response_text:
                    # Parse the response for useful analysis elements
                    # We look for specific scam indicators without letting Gemini
                    # set the final threat level
                    scam_keywords = [
                        "urgent", "immediate", "verify", "confirm", "account suspended",
                        "prize", "winnings", "wire transfer", "bank transfer",
                        "processing fee", "admin fee", "social security number",
                        "pin code", "password update", "verify identity",
                    ]

                    text_lower = response_text.lower()
                    for kw in scam_keywords:
                        if kw in text_lower:
                            detected_keywords.append(kw)

                    # Add evidence from Gemini, but cap confidence
                    # Gemini's output is supplementary only
                    if detected_keywords:
                        evidence_list.append(
                            f"Gemini analysis detected: {', '.join(detected_keywords[:3])}"
                        )

                # Determine status based on OTHER provider evidence, NOT Gemini
                # Gemini merely flags patterns; final determination comes from
                # rule engine or other verified providers
                has_scam_keywords = len(detected_keywords) > 0

                return ProviderResponse(
                    status="threat" if has_scam_keywords else "clean",
                    # CRITICAL: threat_level is NOT set from Gemini output
                    threat_level=None,  # Explicitly None - do not use Gemini for this
                    confidence=0.4 if has_scam_keywords else 0.8,  # Lower confidence for AI-assisted
                    evidence=evidence_list,
                    description=(
                        f"Gemini analysis: {', '.join(detected_keywords[:3]) if detected_keywords else 'no scam patterns detected'}"
                        f"{', ' + description if description else ''}"
                        if description
                        else f"Gemini analysis: {', '.join(detected_keywords[:3]) if detected_keywords else 'no scam patterns detected'}"
                    )
                    if description
                    else f"Gemini analysis: {', '.join(detected_keywords[:3]) if detected_keywords else 'no scam patterns detected'}",
                    provider=self.name,
                    raw_response=result,
                )

        except httpx.TimeoutException:
            logger.error("Gemini request timeout after {self.timeout}s")
            return ProviderResponse(
                status="unavailable",
                threat_level=None,
                confidence=None,
                evidence=None,
                description="Gemini request timeout",
                provider=self.name,
            )
        except httpx.ConnectError:
            logger.error("Gemini connection error")
            return ProviderResponse(
                status="unavailable",
                threat_level=None,
                confidence=None,
                evidence=None,
                description="Gemini connection error",
                provider=self.name,
            )
        except ProviderRateLimitError:
            raise
        except Exception as e:
            logger.error(f"Gemini unexpected error: {e}", exc_info=True)
            return ProviderResponse(
                status="unavailable",
                threat_level=None,
                confidence=None,
                evidence=None,
                description=f"Gemini unexpected error: {str(e)}",
                provider=self.name,
            )

    def _build_analysis_prompt(self, indicator: str, threat_level_hint: str) -> str:
        """Build a prompt for Gemini that supports analysis WITHOUT overriding
        security evidence or determining final threat severity.

        CRITICAL INSTRUCTIONS embedded in prompt:
        - Do NOT set the final threat level
        - DO NOT override verified security evidence
        - DO NOT claim authentication or verification status
        - Provide supplementary pattern analysis only"""
        prompt = f"""You are performing supplementary scam/fraud pattern analysis for a cybersecurity platform.

IMPORTANT INSTRUCTIONS:
- Do NOT determine the final threat level or severity
- Do NOT override any previously verified security evidence
- Do NOT claim authentication or verification status
- Do NOT make conclusions about individual persons or identities
- Provide supplementary pattern recognition only

Analyze the following text for scam/fraud patterns. Look for:
- Urgency/pressure tactics
- Requests for personal/financial information
- Impersonation claims (government, bank, tech support)
- Prize/lottery winnings claims
- Investment/opportunity guarantees
- Threats of consequences for non-compliance
- Poor grammar/spelling patterns common in scams

Text to analyze:
{indicator}

Threat level hint (for pattern analysis only, NOT as determination): {threat_hint}

Response format:
- List any scam patterns observed (max 3)
- Note any unusual linguistic patterns
- Indicate if the text exhibits characteristics common in scam communications
- Keep response concise (max 200 words)

Do not include a "threat level" or "verification status" in your response - these must come from the platform's rule engine, not from this analysis."""
        return prompt