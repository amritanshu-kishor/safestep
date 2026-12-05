"""Integration tests for threat intelligence provider adapters.

Tests Gemini, Google Safe Browsing, and URLhaus provider integrations
using mocked responses. Does not require real API credentials in automated tests."""
from __future__ import annotations

import json
from unittest.mock import MagicMock, patch

import pytest

from app.intelligence.integrations import (
    analyze_with_providers,
    get_all_providers,
    get_gemini_provider,
    get_google_safe_browsing_provider,
    get_urlhaus_provider,
    classify_provider_status,
)
from app.intelligence.providers import ProviderResponse


# Mock provider responses for testing
MOCK_GEMINI_RESPONSE = {
    "candidates": [
        {
            "content": {
                "parts": [
                    {
                        "text": "Analyzed text for scam patterns. Detected: urgent, verify, account suspended - common phishing indicators."
                    }
                ]
            }
        }
    ],
    "usage": {"promptTokens": 25, "candidatesTokens": 45, "totalTokens": 70},
}

MOCK_GEMINI_CLEAN_RESPONSE = {
    "candidates": [
        {
            "content": {
                "parts": [
                    {
                        "text": "Analysis complete. No significant scam patterns detected in the provided text. The text appears to be a normal business communication."
                    }
                }
            }
        }
    ],
    "usage": {"promptTokens": 25, "candidatesTokens": 30, "totalTokens": 55},
}

MOCK_Google_SB_THREAT_RESPONSE = {
    "threatMatches": [
        {
            "threatType": "MALWARE",
            "threatEntry": {"uri": "http://example-scam.com"},
        }
    ]
}

MOCK_Google_SB_CLEAN_RESPONSE = {
    "threatMatches": []
}

MOCK_URLHAUS_THREAT_RESPONSE = {
    "query_status": {"status": "infected"},
    "hash_info": {
        "md5": "d41d8cd98f00b204e9800998ecf8427e",
        "sha256": "abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890",
        "threat": "Trojan.Generic.kmcp",
        "url": "http://malware-example.com/file.exe",
    },
}

MOCK_URLHAUS_CLEAN_RESPONSE = {
    "query_status": {"status": "clean"},
}


@pytest.fixture(autouse=True)
def reset_providers():
    """Reset provider singletons between tests."""
    from app.intelligence.integrations import (
        _gemini_provider,
        _google_sb_provider,
        _urlhaus_provider,
    )
    global _gemini_provider, _google_sb_provider, _urlhaus_provider
    _gemini_provider = None
    _google_sb_provider = None
    _urlhaus_provider = None


class TestProviderInitialization:
    """Test provider initialization with and without API keys."""

    def test_gemini_no_key(self):
        """Gemini provider should be None when no key is configured."""
        from app.intelligence.integrations import get_gemini_provider
        provider = get_gemini_provider()
        assert provider is None

    def test_google_sb_no_key(self):
        """Google SB provider should be None when no key is configured."""
        from app.intelligence.integrations import get_google_safe_browsing_provider
        provider = get_google_safe_browsing_provider()
        assert provider is None

    def test_urlhaus_no_key(self):
        """URLhaus provider should be None when no key is configured."""
        from app.intelligence.integrations import get_urlhaus_provider
        provider = get_urlhaus_provider()
        assert provider is None


class TestProviderAnalysis:
    """Test provider analysis with mocked responses."""

    def test_gemini_analysis_with_mock(self):
        """Gemini provider analysis with mocked response."""
        from app.intelligence.integrations import get_gemini_provider

        with patch(
            "app.intelligence.integrations.get_gemini_provider",
            return_value=MagicMock(),
        ):
            # The mock should return a proper ProviderResponse
            provider = get_gemini_provider()
            # When key is available, provider should be initialized
            # If not, it should be None
            # We test the analyze_with_providers function instead
            pass

    @patch(
        "app.intelligence.providers.gemini.httpx.AsyncClient"
    )
    def test_gemini_integration_mocked(self, mock_client):
        """Test Gemini integration with mocked httpx client."""
        import asyncio

        async def run_test():
            # Configure the mock
            mock_response = MagicMock()
            mock_response.status_code = 200
            mock_response.json.return_value = MOCK_GEMINI_RESPONSE

            mock_client.return_value.__aenter__.return_value.post.return_value = mock_response

            from app.intelligence.integrations import analyze_with_providers
            result = await asyncio.get_event_loop().run_until_complete(
                analyze_with_providers(
                    "URGENT: Verify your account immediately!",
                    indicator_type="text",
                    threat_level_hint="phishing",
                )
            )

            # Verify structure
            assert "provider_results" in result
            assert "overall_status" in result
            assert "combined_evidence" in result
            assert "analysis_summary" in result
            assert "indicator_type" in result

            # Verify overall status structure
            assert "threat_status" in result["overall_status"]
            assert "confidence" in result["overall_status"]
            assert "reason" in result["overall_status"]

            print(f"Gemini integration test result: {result['overall_status']}")

        asyncio.run(run_test())

    @patch(
        "app.intelligence.providers.google_safe_browsing.httpx.AsyncClient"
    )
    def test_google_sb_integration_mocked(self, mock_client):
        """Test Google Safe Browsing integration with mocked httpx client."""
        import asyncio

        async def run_test():
            # Configure the mock for threat response
            mock_response = MagicMock()
            mock_response.status_code = 200
            mock_response.json.return_value = MOCK_Google_SB_THREAT_RESPONSE

            # Configure the mock for clean response
            mock_response_clean = MagicMock()
            mock_response_clean.status_code = 200
            mock_response_clean.json.return_value = MOCK_Google_SB_CLEAN_RESPONSE

            # Set up post for threat check
            mock_client.return_value.__aenter__.return_value.post.return_value = mock_response
            # Set up get for clean check (we'll test separately)

            from app.intelligence.integrations import analyze_with_providers
            result = await asyncio.get_event_loop().run_until_complete(
                analyze_with_providers(
                    "http://example-scam.com",
                    indicator_type="url",
                )
            )

            # Verify structure
            assert "provider_results" in result
            assert "overall_status" in result
            assert "combined_evidence" in result

            print(f"Google SB integration test result: threat_status={result['overall_status']['threat_status']}, confidence={result['overall_status']['confidence']}")

        asyncio.run(run_test())

    @patch(
        "app.intelligence.providers.urlhaus.httpx.AsyncClient"
    )
    def test_urlhaus_integration_mocked(self, mock_client):
        """Test URLhaus integration with mocked httpx client."""
        import asyncio

        async def run_test():
            # Configure the mock for threat response
            mock_response = MagicMock()
            mock_response.status_code = 200
            mock_response.json.return_value = MOCK_URLHAUS_THREAT_RESPONSE

            # Configure the mock for clean response
            mock_response_clean = MagicMock()
            mock_response_clean.status_code = 200
            mock_response_clean.json.return_value = MOCK_URLHAUS_CLEAN_RESPONSE

            # Set up URLhaus threat check
            mock_client.return_value.__aenter__.return_value.get.return_value = mock_response

            from app.intelligence.integrations import analyze_with_providers
            result = await asyncio.get_event_loop().run_until_complete(
                analyze_with_providers(
                    "http://malware-example.com/file.exe",
                    indicator_type="url",
                )
            )

            # Verify structure
            assert "provider_results" in result
            assert "overall_status" in result

            print(f"URLhaus integration test result: threat_status={result['overall_status']['threat_status']}, confidence={result['overall_status']['confidence']}")

        asyncio.run(run_test())


class TestProviderClassification:
    """Test overall status classification logic."""

    def test_classify_all_unavailable(self):
        """When all providers are unavailable, status should be unavailable."""
        from app.intelligence.integrations import classify_provider_status

        result = classify_provider_status(
            ProviderResponse(status="unavailable", threat_level=None, confidence=None, evidence=None, description="", provider=""),
            ProviderResponse(status="unavailable", threat_level=None, confidence=None, evidence=None, description="", provider=""),
            ProviderResponse(status="unavailable", threat_level=None, confidence=None, evidence=None, description="", provider=""),
        )

        assert result["threat_status"] == "unavailable"
        assert result["confidence"] == 0.0
        assert "All providers unavailable" in result["reason"]

    def test_classify_threat_detected(self):
        """When at least one provider detects a threat."""
        from app.intelligence.integrations import classify_provider_status

        result = classify_provider_status(
            ProviderResponse(status="threat", threat_level="MALWARE", confidence=0.8, evidence=["Google SB: MALWARE"], provider=""),
            ProviderResponse(status="clean", threat_level=None, confidence=0.9, evidence=[], provider=""),
            ProviderResponse(status="unknown", threat_level=None, confidence=None, evidence=None, provider=""),
        )

        assert result["threat_status"] == "threat"
        assert result["confidence"] > 0.5
        assert "threat" in result["reason"].lower()

    def test_classify_clean(self):
        """When all providers indicate clean."""
        from app.intelligence.integrations import classify_provider_status

        result = classify_provider_status(
            ProviderResponse(status="clean", threat_level=None, confidence=0.9, evidence=[], provider=""),
            ProviderResponse(status="clean", threat_level=None, confidence=0.85, evidence=[], provider=""),
            ProviderResponse(status="clean", threat_level=None, confidence=0.92, evidence=[], provider=""),
        )

        assert result["threat_status"] == "clean"
        assert result["confidence"] > 0.5


class TestProviderIntegrationEdgeCases:
    """Test edge cases in provider integration."""

    def test_analyze_with_providers_no_providers(self):
        """Analysis when no providers are configured."""
        from app.intelligence.integrations import analyze_with_providers

        result = analyze_with_providers(
            "test indicator",
            indicator_type="text",
        )

        # Should still return a valid structure
        assert "provider_results" in result
        assert "overall_status" in result
        assert "combined_evidence" in result
        assert "analysis_summary" in result

        # All providers should be not_configured since no keys are set
        provider_results = result["provider_results"]
        for name in ["gemini", "google_safe_browsing", "urlhaus"]:
            assert provider_results[name]["status"] == "not_configured"

    def test_analyze_url_with_type(self):
        """URL analysis with proper type handling."""
        from app.intelligence.integrations import analyze_with_providers

        result = analyze_with_providers(
            "http://example.com",
            indicator_type="url",
        )

        assert "provider_results" in result
        assert "overall_status" in result
        # URL type should trigger Google SB and URLhaus checks
        assert result["indicator_type"] == "url"