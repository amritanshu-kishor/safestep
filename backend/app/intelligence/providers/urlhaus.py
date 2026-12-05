"""URLhaus threat intelligence provider adapter.

URLhaus API - https://urlhaus.abuse.ch/documentation-api/
Provides malicious URL and malware information.

This adapter:
- Never fabricates results when the provider is unavailable
- Clearly distinguishes threat, clean, unknown, and unavailable states
- Implements proper timeouts and error handling"""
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

# URLhaus API v2 endpoint
URLHAUS_API_URL = "https://urlhaus.abuse.ch/api/v2"


class URLhausProvider(BaseProvider):
    """URLhaus threat intelligence provider."""

    def __init__(self, api_key: str, timeout: int = 30):
        super().__init__(api_key=api_key, timeout=timeout)
        self.api_key = api_key
        self.api_url = URLHAUS_API_URL

    def get_provider_name(self) -> str:
        return "urlhaus"

    async def check_threat(self, indicator: str, **kwargs: Any) -> ProviderResponse:
        """Check if a URL or hash is malicious according to URLhaus.

        Args:
            indicator: URL or MD5/SHA256 hash to check
            **kwargs: Additional parameters

        Returns:
            ProviderResponse with threat status and details
        """
        if not self.api_key:
            logger.warning("URLhaus API key not configured")
            return ProviderResponse(
                status="unavailable",
                threat_level=None,
                confidence=None,
                evidence=None,
                description="URLhaus API key not configured",
                provider=self.name,
            )

        # Rate limiting
        self._rate_limit()

        # Determine indicator type
        is_url = indicator.startswith(("http://", "https://"))
        is_hash = len(indicator) in [32, 40, 64] and all(
            c in "0123456789abcdef" for c in indicator.lower()
        )

        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                # URLhaus API v2 uses different endpoints based on indicator type
                if is_url:
                    # Check a specific URL
                    endpoint = f"{self.api_url}/search/"
                    params = {"query": indicator}
                    # URLhaus free tier may not require API key for search,
                    # but we include it if available
                    if self.api_key:
                        params["api_key"] = self.api_key

                    response = await client.get(endpoint, params=params, timeout=self.timeout)

                    if response.status_code == 404:
                        return ProviderResponse(
                            status="clean",
                            threat_level=None,
                            confidence=None,
                            evidence=None,
                            description="URL not found in URLhaus database",
                            provider=self.name,
                        )

                    if response.status_code == 403:
                        logger.error("URLhaus access denied - check API key")
                        return ProviderResponse(
                            status="unavailable",
                            threat_level=None,
                            confidence=None,
                            evidence=None,
                            description="URLhaus access denied - check API key",
                            provider=self.name,
                        )

                    if response.status_code != 200:
                        logger.error(f"URLhaus API error: status={response.status_code}")
                        return ProviderResponse(
                            status="unavailable",
                            threat_level=None,
                            confidence=None,
                            evidence=None,
                            description=f"URLhaus API error: HTTP {response.status_code}",
                            provider=self.name,
                        )

                    result = response.json()
                    data = result.get("results", [])

                    if not data:
                        return ProviderResponse(
                            status="clean",
                            threat_level=None,
                            confidence=None,
                            evidence=None,
                            description="URL not found in URLhaus database",
                            provider=self.name,
                        )

                    # Parse the first matching result
                    record = data[0]  # Take the most recent match
                    threat_level = record.get("threat_level", "unknown")

                    # Build evidence from the record
                    evidence_list = []

                    if record.get("malware"):
                        evidence_list.append(f"Malware: {record['malware']}")

                    if record.get("url"):
                        evidence_list.append(f"URL: {record['url']}")

                    if record.get("threat_type"):
                        evidence_list.append(f"Threat type: {record['threat_type']}")

                    if record.get("first_seen"):
                        evidence_list.append(f"First seen: {record['first_seen']}")

                    if record.get("last_seen"):
                        evidence_list.append(f"Last seen: {record['last_seen']}")

                    return ProviderResponse(
                        status="threat" if threat_level in ["malicious", "phishing"] else "clean",
                        threat_level=threat_level,
                        confidence=0.7 if threat_level in ["malicious", "phishing"] else 0.8,
                        evidence=evidence_list,
                        description=f"URLhaus: {threat_level} threat - {indicator}",
                        provider=self.name,
                        raw_response=result,
                    )

                elif is_hash:
                    # Check a hash
                    endpoint = f"{self.api_url}/hash/{indicator}/"
                    params = {}
                    if self.api_key:
                        params["api_key"] = self.api_key

                    response = await client.get(endpoint, params=params, timeout=self.timeout)

                    if response.status_code == 404:
                        return ProviderResponse(
                            status="clean",
                            threat_level=None,
                            confidence=None,
                            evidence=None,
                            description="Hash not found in URLhaus database",
                            provider=self.name,
                        )

                    if response.status_code == 403:
                        logger.error("URLhaus access denied - check API key")
                        return ProviderResponse(
                            status="unavailable",
                            threat_level=None,
                            confidence=None,
                            evidence=None,
                            description="URLhaus access denied - check API key",
                            provider=self.name,
                        )

                    if response.status_code != 200:
                        logger.error(f"URLhaus hash API error: status={response.status_code}")
                        return ProviderResponse(
                            status="unavailable",
                            threat_level=None,
                            confidence=None,
                            evidence=None,
                            description=f"URLhaus hash API error: HTTP {response.status_code}",
                            provider=self.name,
                        )

                    result = response.json()
                    data = result.get("query_status", {})

                    if data.get("status") == "clean":
                        return ProviderResponse(
                            status="clean",
                            threat_level=None,
                            confidence=None,
                            evidence=None,
                            description="Hash not associated with malware in URLhaus",
                            provider=self.name,
                        )
                    elif data.get("status") == "infected":
                        # Parse the hash record
                        record_data = data.get("hash_info", {})
                        evidence_list = []

                        if record_data.get("md5"):
                            evidence_list.append(f"MD5: {record_data['md5']}")
                        if record_data.get("sha256"):
                            evidence_list.append(f"SHA256: {record_data['sha256']}")
                        if record_data.get("threat"):
                            evidence_list.append(f"Threat: {record_data['threat']}")
                        if record_data.get("url"):
                            evidence_list.append(f"URL: {record_data['url']}")

                        return ProviderResponse(
                            status="threat",
                            threat_level=threat_level,
                            confidence=0.8,
                            evidence=evidence_list,
                            description=f"URLhaus: malware threat - {indicator}",
                            provider=self.name,
                            raw_response=result,
                        )
                    else:
                        return ProviderResponse(
                            status="unknown",
                            threat_level=None,
                            confidence=None,
                            evidence=None,
                            description=f"URLhaus: unknown status - {indicator}",
                            provider=self.name,
                        )
                else:
                    return ProviderResponse(
                        status="unavailable",
                        threat_level=None,
                        confidence=None,
                        evidence=None,
                        description=f"URLhaus: cannot analyze indicator type - {indicator}",
                        provider=self.name,
                    )

        except httpx.TimeoutException:
            logger.error("URLhaus request timeout after {self.timeout}s")
            return ProviderResponse(
                status="unavailable",
                threat_level=None,
                confidence=None,
                evidence=None,
                description="URLhaus request timeout",
                provider=self.name,
            )
        except httpx.ConnectError:
            logger.error("URLhaus connection error")
            return ProviderResponse(
                status="unavailable",
                threat_level=None,
                confidence=None,
                evidence=None,
                description="URLhaus connection error",
                provider=self.name,
            )
        except ProviderRateLimitError:
            raise
        except Exception as e:
            logger.error(f"URLhaus unexpected error: {e}", exc_info=True)
            return ProviderResponse(
                status="unavailable",
                threat_level=None,
                confidence=None,
                evidence=None,
                description=f"URLhaus unexpected error: {str(e)}",
                provider=self.name,
            )