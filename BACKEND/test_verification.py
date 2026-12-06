"""Isolated API integration tests for health, auth, and interview scoring."""
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.database import Base, get_db
from app.core.security import get_password_hash
from app.main import app
from app.models.sync import SyncLog
from app.models.user import User


@pytest.fixture
def isolated_api():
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
        yield TestClient(app), test_session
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


def test_everything(isolated_api):
    client, test_session = isolated_api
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
    student_id = registration.json()["id"]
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
    other_category = client.post(
        "/api/v1/categories/",
        json={"name": "Other Practice", "slug": "other-practice"},
        headers=admin_headers,
    )
    assert other_category.status_code == 201
    unrelated_question = client.post(
        "/api/v1/questions/",
        json={
            "category_id": other_category.json()["id"],
            "level": "easy",
            "text": "An unrelated question",
            "expected_points": "unrelated",
            "order_num": 1,
        },
        headers=admin_headers,
    )
    assert unrelated_question.status_code == 201
    assert client.post(
        answer_url,
        json={**answer_payload, "question_id": unrelated_question.json()["id"]},
        headers=student_headers,
    ).status_code == 404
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
    assert client.post(
        answer_url,
        json=answer_payload,
        headers=student_headers,
    ).status_code == 409

    completion_response = client.post(
        f"/api/v1/interviews/{session_id}/complete",
        headers=student_headers,
    )
    assert completion_response.status_code == 200
    assert completion_response.json()["status"] == "completed"

    certificates = client.get("/api/v1/certificates/my", headers=student_headers)
    assert certificates.status_code == 200
    assert len(certificates.json()) == 1
    certificate_id = certificates.json()[0]["id"]
    assert client.get(f"/api/v1/certificates/{certificate_id}").status_code == 401
    assert client.get(
        f"/api/v1/certificates/{certificate_id}",
        headers=other_headers,
    ).status_code == 403
    assert client.get(
        f"/api/v1/certificates/{certificate_id}",
        headers=student_headers,
    ).status_code == 200
    assert client.get(
        f"/api/v1/certificates/{certificate_id}/pdf",
        headers=student_headers,
    ).content.startswith(b"%PDF-")

    first_xp = client.get("/api/v1/users/me", headers=student_headers).json()["user"]["xp"]
    repeated_completion = client.post(
        f"/api/v1/interviews/{session_id}/complete",
        headers=student_headers,
    )
    assert repeated_completion.status_code == 200
    assert client.get("/api/v1/users/me", headers=student_headers).json()["user"]["xp"] == first_xp
    assert len(client.get("/api/v1/certificates/my", headers=student_headers).json()) == 1
    assert client.post(
        answer_url,
        json=answer_payload,
        headers=student_headers,
    ).status_code == 409

    assert client.post("/api/v1/sync/push", json={"items": []}).status_code == 401
    sync_payload = {
        "items": [{
            "client_sync_id": "verified-student-sync-id",
            "entity_type": "offline_interview_attempt",
            "payload": {"score": 88},
        }]
    }
    assert client.post(
        "/api/v1/sync/push",
        json=sync_payload,
        headers=student_headers,
    ).json()["synced_count"] == 1
    with test_session() as db:
        sync_log = db.query(SyncLog).filter_by(client_sync_id="verified-student-sync-id").one()
        assert sync_log.user_id == student_id
