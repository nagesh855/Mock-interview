"""Tests for optional Gemini interview feedback."""
import base64
import json
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from app.ai import gemini
from app.api.deps import get_current_user
from app.api.v1 import ai_assistant
from app.core.config import settings
from app.core.rate_limiter import rate_limiter
from app.main import app


@pytest.fixture(autouse=True)
def clear_rate_limit_state():
    rate_limiter.requests.clear()


def _feedback_payload():
    return {
        "question": "How would you improve public services?",
        "answer": "I would consult residents and measure the results.",
        "category": "upsc",
        "difficulty": "easy",
        "language": "en",
    }


def test_feedback_requires_a_server_side_key(monkeypatch):
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "")

    response = TestClient(app).post("/api/v1/ai/feedback", json=_feedback_payload())

    assert response.status_code == 503
    assert "GEMINI_API_KEY" in response.json()["detail"]


def test_feedback_calls_gemini_without_exposing_the_key(monkeypatch):
    api_key = "test-gemini-key"
    monkeypatch.setattr(settings, "GEMINI_API_KEY", api_key)
    monkeypatch.setattr(settings, "GEMINI_MODEL", "gemini-test")

    class FakeResponse:
        status_code = 200

        @staticmethod
        def json():
            return {
                "candidates": [{
                    "content": {"parts": [{"text": "Add a measurable example."}]}
                }]
            }

    class FakeClient:
        def __init__(self, timeout):
            assert timeout == 30.0

        async def __aenter__(self):
            return self

        async def __aexit__(self, *_):
            return None

        async def post(self, url, headers, json):
            assert url.endswith("/models/gemini-test:generateContent")
            assert headers == {"x-goog-api-key": api_key}
            assert api_key not in url
            assert "Reply in English" in json["systemInstruction"]["parts"][0]["text"]
            return FakeResponse()

    monkeypatch.setattr(gemini.httpx, "AsyncClient", FakeClient)
    response = TestClient(app).post("/api/v1/ai/feedback", json=_feedback_payload())

    assert response.status_code == 200
    assert response.json() == {
        "feedback": "Add a measurable example.",
        "model": "gemini-test",
    }
    assert api_key not in response.text


def test_gemini_upstream_failures_are_reported(monkeypatch):
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "test-gemini-key")

    class FakeResponse:
        status_code = 403

    class FakeClient:
        def __init__(self, timeout):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *_):
            return None

        async def post(self, *args, **kwargs):
            return FakeResponse()

    monkeypatch.setattr(gemini.httpx, "AsyncClient", FakeClient)
    response = TestClient(app).post("/api/v1/ai/feedback", json=_feedback_payload())

    assert response.status_code == 502
    assert "HTTP 403" in response.json()["detail"]


def test_chat_requires_authentication():
    response = TestClient(app).post(
        "/api/v1/ai/chat",
        json={"message": "Help me prepare for React interviews."},
    )

    assert response.status_code == 401


def test_chat_reports_missing_key_to_authenticated_students(monkeypatch):
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "")
    monkeypatch.setitem(
        app.dependency_overrides,
        get_current_user,
        lambda: SimpleNamespace(id=1, role="student"),
    )
    response = TestClient(app).post(
        "/api/v1/ai/chat",
        json={"message": "Help me prepare for React interviews."},
    )

    assert response.status_code == 503
    assert "GEMINI_API_KEY" in response.json()["detail"]


def test_chat_rejects_blank_and_oversized_messages(monkeypatch):
    monkeypatch.setitem(
        app.dependency_overrides,
        get_current_user,
        lambda: SimpleNamespace(id=1, role="student"),
    )
    client = TestClient(app)

    blank_response = client.post("/api/v1/ai/chat", json={"message": "   "})
    oversized_response = client.post(
        "/api/v1/ai/chat",
        json={"message": "x" * 4001},
    )
    excessive_history_response = client.post(
        "/api/v1/ai/chat",
        json={
            "message": "next",
            "history": [{"role": "user", "content": "previous"}] * 11,
        },
    )

    assert blank_response.status_code == 422
    assert oversized_response.status_code == 422
    assert excessive_history_response.status_code == 422


def test_chat_returns_gemini_reply_with_bounded_context(monkeypatch):
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "test-gemini-key")
    monkeypatch.setattr(settings, "GEMINI_MODEL", "gemini-test")
    monkeypatch.setitem(
        app.dependency_overrides,
        get_current_user,
        lambda: SimpleNamespace(id=1, role="student"),
    )
    captured = {}

    async def fake_generate_gemini_text(**kwargs):
        captured.update(kwargs)
        return "A closure keeps access to its lexical scope."

    monkeypatch.setattr(ai_assistant, "generate_gemini_text", fake_generate_gemini_text)
    response = TestClient(app).post(
        "/api/v1/ai/chat",
        json={
            "message": "Explain closures with a JavaScript example.",
            "history": [
                {"role": "user", "content": "I am learning JavaScript."},
                {"role": "assistant", "content": "What would you like to learn?"},
            ],
        },
        headers={"Authorization": "Bearer test-student-token"},
    )

    assert response.status_code == 200
    assert response.json() == {
        "reply": "A closure keeps access to its lexical scope.",
        "model": "gemini-test",
    }
    assert captured["contents"] == [
        {"role": "user", "parts": [{"text": "I am learning JavaScript."}]},
        {"role": "model", "parts": [{"text": "What would you like to learn?"}]},
        {"role": "user", "parts": [{"text": "Explain closures with a JavaScript example."}]},
    ]
    assert "Telugu" in captured["system_instruction"]


def test_voice_requires_authentication():
    response = TestClient(app).post(
        "/api/v1/ai/voice",
        files={"audio": ("question.webm", b"sample audio", "audio/webm")},
    )

    assert response.status_code == 401


def test_voice_transcribes_and_answers_through_gemini(monkeypatch):
    monkeypatch.setattr(settings, "GEMINI_MODEL", "gemini-test")
    monkeypatch.setitem(
        app.dependency_overrides,
        get_current_user,
        lambda: SimpleNamespace(id=1, role="student"),
    )
    audio_data = b"sample voice recording"
    captured = {}

    async def fake_generate_gemini_text(**kwargs):
        captured.update(kwargs)
        return json.dumps({
            "transcript": "React useEffect అంటే ఏమిటి?",
            "reply": "useEffect అనేది React hook.",
        })

    monkeypatch.setattr(ai_assistant, "generate_gemini_text", fake_generate_gemini_text)
    response = TestClient(app).post(
        "/api/v1/ai/voice",
        files={"audio": ("question.webm", audio_data, "audio/webm;codecs=opus")},
        data={
            "history": json.dumps([
                {"role": "user", "content": "I am learning React."},
                {"role": "assistant", "content": "What would you like to practice?"},
            ]),
            "language": "te-IN",
            "duration_seconds": "12",
        },
        headers={"Authorization": "Bearer student-token"},
    )

    assert response.status_code == 200
    assert response.json() == {
        "transcript": "React useEffect అంటే ఏమిటి?",
        "reply": "useEffect అనేది React hook.",
        "model": "gemini-test",
    }
    audio_part = captured["contents"][-1]["parts"][0]["inline_data"]
    assert audio_part["mime_type"] == "audio/webm"
    assert base64.b64decode(audio_part["data"]) == audio_data
    assert captured["contents"][0]["role"] == "user"
    assert captured["contents"][1]["role"] == "model"
    assert captured["response_schema"] == ai_assistant.VOICE_RESPONSE_SCHEMA
    assert "te-IN" in captured["contents"][-1]["parts"][1]["text"]


def test_voice_reports_missing_key_to_authenticated_students(monkeypatch):
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "")
    monkeypatch.setitem(
        app.dependency_overrides,
        get_current_user,
        lambda: SimpleNamespace(id=1, role="student"),
    )
    response = TestClient(app).post(
        "/api/v1/ai/voice",
        files={"audio": ("question.wav", b"sample audio", "audio/wav")},
        headers={"Authorization": "Bearer student-token"},
    )

    assert response.status_code == 503
    assert "GEMINI_API_KEY" in response.json()["detail"]


def test_voice_rejects_unsupported_large_and_invalid_requests(monkeypatch):
    monkeypatch.setitem(
        app.dependency_overrides,
        get_current_user,
        lambda: SimpleNamespace(id=1, role="student"),
    )
    client = TestClient(app)
    unsupported = client.post(
        "/api/v1/ai/voice",
        files={"audio": ("question.txt", b"not audio", "text/plain")},
    )
    oversized = client.post(
        "/api/v1/ai/voice",
        files={
            "audio": (
                "question.webm",
                b"x" * (ai_assistant.MAX_VOICE_AUDIO_BYTES + 1),
                "audio/webm",
            )
        },
    )
    invalid_history = client.post(
        "/api/v1/ai/voice",
        files={"audio": ("question.webm", b"sample audio", "audio/webm")},
        data={"history": "not-json", "duration_seconds": "12"},
    )
    overlong_duration = client.post(
        "/api/v1/ai/voice",
        files={"audio": ("question.webm", b"sample audio", "audio/webm")},
        data={"duration_seconds": "91"},
    )

    assert unsupported.status_code == 415
    assert oversized.status_code == 413
    assert invalid_history.status_code == 422
    assert overlong_duration.status_code == 422


def test_gemini_rate_limits_are_reported(monkeypatch):
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "test-gemini-key")

    class FakeResponse:
        status_code = 429
        headers = {"Retry-After": "9"}

    class FakeClient:
        def __init__(self, timeout):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *_):
            return None

        async def post(self, *args, **kwargs):
            return FakeResponse()

    monkeypatch.setattr(gemini.httpx, "AsyncClient", FakeClient)
    response = TestClient(app).post("/api/v1/ai/feedback", json=_feedback_payload())

    assert response.status_code == 429
    assert response.headers["retry-after"] == "9"
