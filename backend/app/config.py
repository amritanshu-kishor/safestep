"""Configuration for ScamShield Sentinel backend."""
import os
from typing import Literal

# Environment
ENVIRONMENT: Literal["development", "staging", "production"] = os.getenv("ENVIRONMENT", "development")

# Server
HOST: str = os.getenv("HOST", "0.0.0.0")
_raw_port = os.getenv("PORT", "8000")
PORT: int = int(_raw_port) if _raw_port.isdigit() else 8000
DEBUG: bool = os.getenv("DEBUG", "True").lower() == "true"

# Database
# Use SQLite for development/demo; swap to PostgreSQL for production
DATABASE_URL: str = os.getenv(
    "DATABASE_URL",
    "sqlite:///./scamshield.db"
)
# When using SQLite, disable connection pooling prep ping (not needed for SQLite)
# The asyncpg driver isn't compatible with SQLite; use asyncpg only with PostgreSQL

# Redis
REDIS_URL: str = os.getenv("REDIS_URL", "redis://localhost:6379/0")

# Security
SECRET_KEY: str = os.getenv("SECRET_KEY", "change-this-in-production")
ALGORITHM: str = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days

# AI/ML
WHISPER_MODEL: str = os.getenv("WHISPER_MODEL", "base")
OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY", "")

# Threat Intelligence
GOOGLE_SAFE_BROWSING_KEY: str = os.getenv("GOOGLE_SAFE_BROWSING_KEY", "")
URLHAUS_API_KEY: str = os.getenv("URLHAUS_API_KEY", "")
GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")

# File upload
MAX_UPLOAD_SIZE: int = int(os.getenv("MAX_UPLOAD_SIZE", "10485760"))  # 10MB
ALLOWED_MIME_TYPES: list[str] = [
    "text/plain",
    "audio/wav", "audio/mpeg", "audio/mp3",
    "application/pdf",
    "image/jpeg", "image/png",
    "text/html",
    "application/json",
]