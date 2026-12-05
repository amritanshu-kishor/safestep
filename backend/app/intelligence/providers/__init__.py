"""Provider base interface for threat intelligence APIs."""

from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Any, Dict, Optional, Literal
import time


class ProviderResponse:
    """Standardized response from any threat intelligence provider."""

    def __init__(
        self,
        status: Literal["threat", "clean", "unknown", "unavailable"],
        threat_level: Optional[str] = None,
        confidence: Optional[float] = None,
        evidence: Optional[list[str]] = None,
        description: Optional[str] = None,
        provider: Optional[str] = None,
        raw_response: Optional[dict] = None,
    ):
        self.status = status
        self.threat_level = threat_level
        self.confidence = confidence
        self.evidence = evidence or []
        self.description = description
        self.provider = provider
        self.raw_response = raw_response

    def __bool__(self) -> bool:
        return self.status == "threat"

    def __repr__(self) -> str:
        return f"ProviderResponse(status={self.status}, threat={self.threat_level}, provider={self.provider})"


class ProviderStatus:
    """Provider availability status."""
    AVAILABLE = "available"
    UNAVAILABLE = "unavailable"
    RATE_LIMITED = "rate_limited"
    ERROR = "error"


class BaseProvider(ABC):
    """Abstract base class for all threat intelligence providers."""

    def __init__(self, api_key: str, timeout: int = 30):
        self.api_key = api_key
        self.timeout = timeout
        self.name = self.__class__.__name__
        self._last_request_time = 0
        self._min_request_interval = 0.1  # Default 100ms between requests

    @abstractmethod
    def check_threat(self, indicator: str, **kwargs: Any) -> ProviderResponse:
        """Check if an indicator represents a threat."""
        pass

    def _rate_limit(self) -> None:
        """Enforce minimum time between requests."""
        elapsed = time.time() - self._last_request_time
        if elapsed < self._min_request_interval:
            import time
            time.sleep(self._min_request_interval - elapsed)
        self._last_request_time = time.time()

    @abstractmethod
    def get_provider_name(self) -> str:
        """Return the provider identifier name."""
        pass


class ProviderNotAvailableError(Exception):
    """Raised when a provider is intentionally unavailable."""
    pass


class ProviderRateLimitError(Exception):
    """Raised when provider rate limit is hit."""
    pass