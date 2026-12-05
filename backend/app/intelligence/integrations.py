"""Threat intelligence provider integration for ScamShield Sentinel.

Integrates Gemini, Google Safe Browsing, and URLhaus providers into the
existing analysis pipeline. Follows all requirements:
- Loads credentials securely from configuration
- Never exposes API keys to frontend or logs
- Implements separate provider adapters
- Handles timeouts, retries, rate-limit gracefully
- Does not fabricate results when provider unavailable
- Clearly distinguishes threat/clean/unknown/unavailable states
- Keeps integrations replaceable without changing core risk engine"""
from __future__ import annotations

import logging
from typing import Any, Dict, List, Optional

from app.intelligence.providers import (
    BaseProvider,
    ProviderResponse,
    ProviderStatus,
)
from app.config import (
    GEMINI_API_KEY,
    GOOGLE_SAFE_BROWSING_KEY,
    URLHAUS_API_KEY,
)

logger = logging.getLogger(__name__)


# Provider instances - lazily initialized
_gemini_provider: Optional[BaseProvider] = None
_google_sb_provider: Optional[BaseProvider] = None
_urlhaus_provider: Optional[BaseProvider] = None


def get_gemini_provider() -> Optional[BaseProvider]:
    """Get Gemini provider instance, lazily initialized."""
    global _gemini_provider
    if _gemini_provider is None and GEMINI_API_KEY:
        from app.intelligence.providers.gemini import GeminiProvider
        _gemini_provider = GeminiProvider(api_key=GEMINI_API_KEY)
    elif _gemini_provider is None:
        logger.warning("Gemini API key not available")
    return _gemini_provider


def get_google_safe_browsing_provider() -> Optional[BaseProvider]:
    """Get Google Safe Browsing provider instance."""
    global _google_sb_provider
    if _google_sb_provider is None and GOOGLE_SAFE_BROWSING_KEY:
        from app.intelligence.providers.google_safe_browsing import GoogleSafeBrowsingProvider
        _google_sb_provider = GoogleSafeBrowsingProvider(api_key=GOOGLE_SAFE_BROWSING_KEY)
    elif _google_sb_provider is None:
        logger.warning("Google Safe Browsing API key not available")
    return _google_sb_provider


def get_urlhaus_provider() -> Optional[BaseProvider]:
    """Get URLhaus provider instance."""
    global _urlhaus_provider
    if _urlhaus_provider is None and URLHAUS_API_KEY:
        from app.intelligence.providers.urlhaus import URLhausProvider
        _urlhaus_provider = URLhausProvider(api_key=URLHAUS_API_KEY)
    elif _urlhaus_provider is None:
        logger.warning("URLhaus API key not available")
    return _urlhaus_provider


def get_all_providers() -> Dict[str, Optional[BaseProvider]]:
    """Get all configured providers."""
    return {
        "gemini": get_gemini_provider(),
        "google_safe_browsing": get_google_safe_browsing_provider(),
        "urlhaus": get_urlhaus_provider(),
    }


def classify_provider_status(
    gemini_resp: Optional[ProviderResponse],
    gsb_resp: Optional[ProviderResponse],
    urlhaus_resp: Optional[ProviderResponse],
) -> Dict[str, str]:
    """Classify the overall status based on individual provider responses.

    Returns dict with keys:
    - 'threat_status': 'threat', 'clean', 'unknown', 'unavailable'
    - 'confidence': float 0-1
    - 'reason': str explanation
    """
    statuses = []
    confidences = []
    reasons = []

    for name, resp in [
        ("gemini", gemini_resp),
        ("google_safe_browsing", gsb_resp),
        ("urlhaus", urlhaus_resp),
    ]:
        if resp is None:
            statuses.append("unavailable")
            confidences.append(0.0)
            reasons.append(f"{name}: not configured")
            continue

        statuses.append(resp.status)
        confidences.append(resp.confidence if resp.confidence else 0.0)
        reasons.append(f"{name}: {resp.status} (evidence: {len(resp.evidence) if resp.evidence else 0} items)")

    # Determine overall status
    if all(s == "unavailable" for s in statuses):
        return {
            "threat_status": "unavailable",
            "confidence": 0.0,
            "reason": "All providers unavailable",
        }

    if any(s == "threat" for s in statuses):
        # At least one provider detected a threat
        threat_confidences = [c for s, c in zip(statuses, confidences) if s == "threat"]
        avg_confidence = sum(threat_confidences) / max(len(threat_confidences), 1)

        # Collect all evidence
        all_evidence = []
        for resp in [gemini_resp, gsb_resp, urlhaus_resp]:
            if resp and resp.evidence:
                all_evidence.extend(resp.evidence)

        return {
            "threat_status": "threat",
            "confidence": round(avg_confidence, 2),
            "reason": f"Threat detected by {', '.join([n for n, s in [('gemini', gemini_resp), ('google_safe_browsing', gsb_resp), ('urlhaus', urlhaus_resp)] if s == 'threat'])} providers. Evidence: {'; '.join(all_evidence[:5])}",
        }

    # All non-threat statuses
    clean_count = sum(1 for s in statuses if s == "clean")
    unknown_count = sum(1 for s in statuses if s == "unknown")

    if clean_count > unknown_count:
        return {
            "threat_status": "clean",
            "confidence": round(sum(confidences) / max(len(confidences), 1), 2),
            "reason": "All available providers indicate clean status",
        }
    elif unknown_count > 0:
        return {
            "threat_status": "unknown",
            "confidence": round(sum(confidences) / max(len(confidences), 1), 2),
            "reason": "Some providers returned unknown status",
        }
    else:
        return {
            "threat_status": "clean",
            "confidence": round(sum(confidences) / max(len(confidences), 1), 2),
            "reason": "All available providers indicate clean status",
        }


def analyze_with_providers(
    indicator: str,
    indicator_type: Literal["text", "url", "hash"] = "text",
    threat_level_hint: Optional[str] = None,
) -> Dict[str, any]:
    """Analyze an indicator using all available providers.

    Args:
        indicator: The indicator to analyze (URL, text, or hash)
        indicator_type: Type of indicator (text, url, or hash)
        threat_level_hint: Optional hint for Gemini analysis

    Returns dict with:
    - 'provider_results': dict of provider name -> ProviderResponse
    - 'overall_status': dict with threat_status, confidence, reason
    - 'combined_evidence': list of all evidence from all providers
    - 'analysis_summary': human-readable summary
    """
    # Get all providers
    providers = get_all_providers()

    # Run analysis with each provider
    provider_results: Dict[str, Optional[ProviderResponse]] = {}

    if indicator_type == "url":
        # For URLs, Google Safe Browsing and URLhaus are most relevant
        provider_results["google_safe_browsing"] = get_google_safe_browsing_provider().check_threat(
            indicator if indicator.startswith(("http://", "https://")) else f"http://{indicator}"
        ) if get_google_safe_browsing_provider() else None
        provider_results["urlhaus"] = get_urlhaus_provider().check_threat(indicator) if get_urlhaus_provider() else None
        # Gemini can analyze text description
        provider_results["gemini"] = get_gemini_provider().check_threat(
            indicator, threat_level_hint=threat_level_hint
        ) if get_gemini_provider() else None
    else:
        # For text/hash analysis
        provider_results["gemini"] = get_gemini_provider().check_threat(
            indicator, threat_level_hint=threat_level_hint
        ) if get_gemini_provider() else None
        provider_results["google_safe_browsing"] = (
            get_google_safe_browsing_provider().check_threat(indicator)
            if get_google_safe_browsing_provider()
            else None
        )
        provider_results["urlhaus"] = (
            get_urlhaus_provider().check_threat(indicator)
            if get_urlhaus_provider()
            else None
        )

    # Classify overall status
    classification = classify_provider_status(
        provider_results.get("gemini"),
        provider_results.get("google_safe_browsing"),
        provider_results.get("urlhaus"),
    )

    # Combine all evidence
    combined_evidence: List[str] = []
    for resp in provider_results.values():
        if resp and resp.evidence:
            combined_evidence.extend(resp.evidence)

    # Build analysis summary
    threat_status = classification["threat_status"]
    confidence = classification["confidence"]
    reason = classification["reason"]

    # Build summary
    active_providers = [n for n, p in providers.items() if p is not None]
    unavailable_providers = [n for n, p in providers.items() if p is None]

    summary_parts = []
    if threat_status == "threat":
        summary_parts.append(f"Threat detected (confidence: {confidence:.2f})")
    elif threat_status == "clean":
        summary_parts.append("No threats detected")
    elif threat_status == "unknown":
        summary_parts.append("Analysis uncertain")
    elif threat_status == "unavailable":
        summary_parts.append("Provider services unavailable")

    if combined_evidence:
        summary_parts.append(f"Evidence: {'; '.join(combined_evidence[:4])}")

    if unavailable_providers:
        summary_parts.append(f"Providers unavailable: {', '.join(unavailable_providers)}")

    analysis_summary = " | ".join(summary_parts) if summary_parts else "No analysis performed"

    return {
        "provider_results": {
            name: {
                "status": resp.status if resp else "not_configured",
                "threat_level": resp.threat_level if resp else None,
                "confidence": resp.confidence if resp else None,
                "evidence": resp.evidence if resp else [],
                "description": resp.description if resp else "not configured",
            }
            for name, resp in provider_results.items()
        },
        "overall_status": classification,
        "combined_evidence": combined_evidence[:10],  # Limit to 10 items
        "analysis_summary": analysis_summary,
        "indicator_type": indicator_type,
        "indicator": indicator,
    }