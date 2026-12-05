"""Unit tests for ScamShield Sentinel main application."""
from fastapi.testclient import TestClient

from app.main import app


def test_root_endpoint():
    """Test the root endpoint returns correct response."""
    client = TestClient(app)
    response = client.get("/")
    assert response.status_code == 200
    data = response.json()
    assert data["message"] == "ScamShield Sentinel API"
    assert data["version"] == "0.1.0"


def test_health_endpoint():
    """Test the health endpoint returns correct response."""
    client = TestClient(app)
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"