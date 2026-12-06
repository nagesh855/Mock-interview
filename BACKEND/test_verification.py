"""Isolated API integration tests for health, auth, and interview scoring."""
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.database import Base, get_db
from app.core.security import get_password_hash
from app.main import app
from app.models.user import User


@pytest.fixture
def client():
    test_engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=test_engine)
    test_session = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)

    def override_get_db():
        with test_session() as db:
            yield db

    previous_overrides = app.dependency_overrides.copy()
    app.dependency_overrides[get_db] = override_get_db

    with test_session() as db:
        db.add(User(
            email="admin@example.com",
            hashed_password=get_password_hash("SecureAdminPassword123!"),
            full_name="Test Administrator",
            role="admin",
        ))
        db.commit()

    try:
        yield TestClient(app)
    finally:
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous_overrides)
        test_engine.dispose()


def _login(client, email, password):
    response = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": password},
    )
    assert response.status_code == 200
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def test_everything(client):
    health = client.get("/api/v1/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"
    assert health.json()["app"] == "MockMate AI"
    assert health.json()["database"] == "healthy"
    assert client.get("/").status_code == 200

    admin_headers = _login(client, "admin@example.com", "SecureAdminPassword123!")

    registration = client.post(
        "/api/v1/auth/register",
        json={
            "email": "student@example.com",
            "password": "SecurePassword123!",
            "full_name": "Test Student",
            "role": "student",
        },
    )
    assert registration.status_code == 201
    student_headers = _login(client, "student@example.com", "SecurePassword123!")

    other_registration = client.post(
        "/api/v1/auth/register",
        json={
            "email": "other-student@example.com",
            "password": "SecurePassword123!",
            "full_name": "Other Student",
        },
    )
    assert other_registration.status_code == 201
    other_headers = _login(client, "other-student@example.com", "SecurePassword123!")

    category_response = client.post(
        "/api/v1/categories/",
        json={
            "name": "UPSC Civil Services",
            "slug": "upsc",
            "description": "Union Public Service Commission",
        },
        headers=admin_headers,
    )
    assert category_response.status_code == 201
    category_id = category_response.json()["id"]

    question_response = client.post(
        "/api/v1/questions/",
        json={
            "category_id": category_id,
            "level": "easy",
            "text": "What is the primary objective of public service?",
            "expected_points": "integrity, public welfare, dedication, constitution",
            "order_num": 1,
        },
        headers=admin_headers,
    )
    assert question_response.status_code == 201
    question_id = question_response.json()["id"]

    session_response = client.post(
        "/api/v1/interviews/start",
        json={"category_id": category_id, "level": "easy", "interview_type": "ai_bot"},
        headers=student_headers,
    )
    assert session_response.status_code == 201
    session_id = session_response.json()["id"]

    answer_url = f"/api/v1/interviews/{session_id}/answer"
    answer_payload = {
        "question_id": question_id,
        "user_answer": (
            "The primary objective is public welfare and dedication to uphold "
            "the constitution with integrity."
        ),
    }
    assert client.post(answer_url, json=answer_payload).status_code == 401
    assert client.post(
        answer_url,
        json=answer_payload,
        headers=other_headers,
    ).status_code == 403
    assert client.post(
        f"/api/v1/interviews/{session_id}/complete",
        headers=other_headers,
    ).status_code == 403

    answer_response = client.post(
        answer_url,
        json=answer_payload,
        headers=student_headers,
    )
    assert answer_response.status_code == 200
    assert answer_response.json()["score"] is not None

    completion_response = client.post(
        f"/api/v1/interviews/{session_id}/complete",
        headers=student_headers,
    )
    assert completion_response.status_code == 200
    assert completion_response.json()["status"] == "completed"
