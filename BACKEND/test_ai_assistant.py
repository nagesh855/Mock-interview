"""Tests for optional Gemini interview feedback."""
from fastapi.testclient import TestClient

from app.api.v1 import ai_assistant
from app.core.config import settings
from app.main import app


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

    monkeypatch.setattr(ai_assistant.httpx, "AsyncClient", FakeClient)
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

    monkeypatch.setattr(ai_assistant.httpx, "AsyncClient", FakeClient)
    response = TestClient(app).post("/api/v1/ai/feedback", json=_feedback_payload())

    assert response.status_code == 502
    assert "HTTP 403" in response.json()["detail"]
