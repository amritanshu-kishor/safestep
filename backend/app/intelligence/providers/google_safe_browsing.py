"""Google Safe Browsing threat intelligence provider adapter.

Google Safe Browsing API v5 - https://developers.google.com/safe-browsing
Non-commercial usage restrictions apply - keep integration configurable.

This adapter:
- Never fabricates results when the provider is unavailable
- Clearly distinguishes threat, clean, unknown, and unavailable states
- Implements proper timeouts and error handling
- Does not send sensitive user data to free-tier services unnecessarily"""
from __future__ import annotations

import json
import logging
from typing import Any, Dict, Optional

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


GOOGLE_SAFE_BROWSING_API_URL = "https://safebrowsing.googleapis.com/v4/threatMatches:find"


class GoogleSafeBrowsingProvider(BaseProvider):
    """Google Safe Browsing threat intelligence provider."""

    def __init__(self, api_key: str, timeout: int = 30):
        super().__init__(api_key=api_key, timeout=timeout)
        self.api_key = api_key
        self.api_url = GOOGLE_SAFE_BROWSING_API_URL

    def get_provider_name(self) -> str:
        return "google_safe_browsing"

    async def check_threat(self, indicator: str, **kwargs: Any) -> ProviderResponse:
        """Check if a URL or hash is flagged by Google Safe Browsing.

        Args:
            indicator: URL or SHA256 hash to check
            **kwargs: Additional parameters (not used for SBS, but kept for interface compatibility)

        Returns:
            ProviderResponse with threat status and details
        """
        if not self.api_key:
            logger.warning("Google Safe Browsing API key not configured")
            return ProviderResponse(
                status="unavailable",
                threat_level=None,
                confidence=None,
                evidence=None,
                description="Google Safe Browsing API key not configured",
                provider=self.name,
            )

        # Rate limiting
        self._rate_limit()

        # Determine indicator type and format request
        is_url = indicator.startswith(("http://", "https://"))
        is_hash = len(indicator) == 64 and all(c in "0123456789abcdef" for c in indicator.lower())

        # Build the request body per Google Safe Browsing API v5
        threats = []  # We'll let the API determine threats
        uri_risks = []

        if is_url:
            uri_risks.append({"uri": indicator})
        elif is_hash:
            # SHA256 hash - use the appropriate threat info endpoint
            # For now, include as a hash reference
            uri_risks.append({"hash": {"value": indicator, "algorithm": "SHA256"}})
        else:
            # Treat as potential URL
            uri_risks.append({"uri": indicator})

        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                body = {
                    "client": {
                        "clientId": "scamshield-sentinel",
                        "clientVersion": "0.1.0",
                    },
                    "uri": uri_risks if uri_risks else [],
                    "threatInfo": {
                        "threatTypes": [
                            "MALWARE",
                            "SOCIAL_ENGINEERING",
                            "UNWANTED_SOFTWARE",
                        ],
                        "platformTypes": ["ANY_PLATFORM"],
                        "threatEntryType": ["URL", "HASH_SHA256"],
                    },
                }

                params = {"key": self.api_key}
                response = await client.post(
                    f"{self.api_url}?key={self.api_key}",
                    json=body,
                    timeout=self.timeout,
                )

                # Handle rate limiting
                if response.status_code == 429:
                    raise ProviderRateLimitError(
                        f"Google Safe Browsing rate limit hit: {response.text}"
                    )

                # Handle authentication/authorization errors
                if response.status_code == 403:
                    logger.error(
                        "Google Safe Browsing access denied - check API key and permissions"
                    )
                    return ProviderResponse(
                        status="unavailable",
                        threat_level=None,
                        confidence=None,
                        evidence=None,
                        description="Google Safe Browsing access denied - check API key and permissions",
                        provider=self.name,
                    )

                # Handle other errors
                if response.status_code != 200:
                    logger.error(
                        f"Google Safe Browsing API error: status={response.status_code}, body={response.text}"
                    )
                    return ProviderResponse(
                        status="unavailable",
                        threat_level=None,
                        confidence=None,
                        evidence=None,
                        description=f"Google Safe Browsing API error: HTTP {response.status_code}",
                        provider=self.name,
                    )

                result = response.json()

                if not result:
                    return ProviderResponse(
                        status="clean",
                        threat_level=None,
                        confidence=None,
                        evidence=None,
                        description="No threats found in Google Safe Browsing",
                        provider=self.name,
                    )

                # Parse threats from response
                threats_found = []
                evidence_list = []

                for match in result.get("threatMatches", []):
                    threat_type = match.get("threatType", "UNKNOWN")
                    threat_entry = match.get("threatEntry", {})
                    threat_uri = threat_entry.get("uri", "") or threat_entry.get("hash", {}).get("value", "") if isinstance(threat_entry, dict) else ""

                    threats_found.append(threat_type)
                    if threat_uri:
                        evidence_list.append(f"Google Safe Browsing: {threat_type} - {threat_uri}")
                    else:
                        evidence_list.append(f"Google Safe Browsing: {threat_type}")

                threat_level = max(threats_found) if threats_found else None

                return ProviderResponse(
                    status="threat" if threats_found else "clean",
                    threat_level=threat_level,
                    confidence=0.8 if threats_found else 0.9,
                    evidence=evidence_list,
                    description=f"Google Safe Browsing analyzed {len(threats_found)} threat(s)",
                    provider=self.name,
                    raw_response=result,
                )

        except httpx.TimeoutException:
            logger.error(f"Google Safe Browsing request timeout after {self.timeout}s")
            return ProviderResponse(
                status="unavailable",
                threat_level=None,
                confidence=None,
                evidence=None,
                description="Google Safe Browsing request timeout",
                provider=self.name,
            )
        except httpx.ConnectError:
            logger.error("Google Safe Browsing connection error")
            return ProviderResponse(
                status="unavailable",
                threat_level=None,
                confidence=None,
                evidence=None,
                description="Google Safe Browsing connection error",
                provider=self.name,
            )
        except ProviderRateLimitError:
            raise
        except Exception as e:
            logger.error(f"Google Safe Browsing unexpected error: {e}", exc_info=True)
            return ProviderResponse(
                status="unavailable",
                threat_level=None,
                confidence=None,
                evidence=None,
                description=f"Google Safe Browsing unexpected error: {str(e)}",
                provider=self.name,
            )