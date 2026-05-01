"""API smoke tests for the CRM backend."""

from datetime import datetime

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db.database import Base, get_db
from app.main import app


@pytest.fixture()
def client(monkeypatch):
    """Create a TestClient backed by an in-memory SQLite database."""

    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    monkeypatch.setattr(Base.metadata, "create_all", lambda *args, **kwargs: None)
    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def auth_headers(client):
    """Return authorization headers for the demo user."""

    response = client.post("/api/auth/login", json={"username": "admin", "password": "admin123"})
    assert response.status_code == 200
    token = response.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_health_check(client):
    """Verify the public health endpoint."""

    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "healthy"


def test_auth_flow(client):
    """Verify login and protected user lookup."""

    headers = auth_headers(client)
    response = client.get("/api/auth/me", headers=headers)
    assert response.status_code == 200
    assert response.json()["username"] == "admin"


def test_hcp_crud(client):
    """Verify HCP create, search, update, and delete."""

    headers = auth_headers(client)
    payload = {"name": "Dr. Test", "email": "test@example.com", "specialty": "Cardiology"}
    created = client.post("/api/hcps", json=payload, headers=headers)
    assert created.status_code == 200
    hcp_id = created.json()["id"]
    listed = client.get("/api/hcps?name=Test", headers=headers)
    assert listed.json()["total"] == 1
    updated = client.put(f"/api/hcps/{hcp_id}", json={**payload, "organization": "Demo Clinic"}, headers=headers)
    assert updated.json()["organization"] == "Demo Clinic"
    deleted = client.delete(f"/api/hcps/{hcp_id}", headers=headers)
    assert deleted.status_code == 200


def test_interaction_crud_and_chat(client):
    """Verify interaction CRUD and chat processing."""

    headers = auth_headers(client)
    hcp = client.post("/api/hcps", json={"name": "Dr. Chat", "email": "chat@example.com"}, headers=headers).json()
    payload = {
        "hcp_id": hcp["id"],
        "interaction_type": "meeting",
        "interaction_date": datetime.utcnow().isoformat(),
        "topics_discussed": ["adherence"],
        "key_outcomes": ["Interested"],
        "next_steps": ["Send paper"],
        "source": "form",
    }
    created = client.post("/api/interactions/log", json=payload, headers=headers)
    assert created.status_code == 200
    interaction_id = created.json()["id"]
    listed = client.get("/api/interactions", headers=headers)
    assert listed.json()["total"] == 1
    chat_message = (
        "Met Dr. Chat today and discussed adherence. "
        "She requested a study summary, so I will schedule a follow-up meeting next week."
    )
    chat = client.post("/api/interactions/process-chat", json={"message": chat_message}, headers=headers)
    assert chat.status_code == 200
    chat_data = chat.json()
    assert chat_data["intent"] == "log_interaction"
    assert chat_data["extracted_data"]["summary"]
    assert chat_data["extracted_data"]["sentiment"] == "neutral"
    deleted = client.delete(f"/api/interactions/{interaction_id}", headers=headers)
    assert deleted.status_code == 200


def test_dashboard_endpoints(client):
    """Verify protected dashboard endpoints register and respond."""

    headers = auth_headers(client)
    for path in ["/api/dashboard/stats", "/api/dashboard/top-hcps", "/api/dashboard/alerts", "/api/dashboard/trends"]:
        response = client.get(path, headers=headers)
        assert response.status_code == 200
