import asyncio

import pytest
from pydantic import ValidationError
from starlette.requests import Request

from app.core.config import Settings
from app.main import app, generic_exception_handler


INSECURE_SAMPLE_KEY = "temporary-secret-key-change-in-production-mock-interview-secret"


def test_development_replaces_sample_signing_key_and_removes_wildcard_origin():
    settings = Settings(
        _env_file=None,
        ENVIRONMENT="development",
        SECRET_KEY=INSECURE_SAMPLE_KEY,
        CORS_ORIGINS=["http://localhost:5173", "*"],
    )

    assert settings.SECRET_KEY != INSECURE_SAMPLE_KEY
    assert len(settings.SECRET_KEY) >= 32
    assert settings.CORS_ORIGINS == ["http://localhost:5173"]


def test_production_requires_a_strong_signing_key():
    with pytest.raises(ValidationError, match="unique SECRET_KEY"):
        Settings(
            _env_file=None,
            ENVIRONMENT="production",
            SECRET_KEY="short-development-key",
            CORS_ORIGINS=["https://mockmate.example"],
        )


def test_production_rejects_wildcard_and_insecure_cors_origins():
    with pytest.raises(ValidationError, match="explicit production origins"):
        Settings(
            _env_file=None,
            ENVIRONMENT="production",
            SECRET_KEY="x" * 48,
            CORS_ORIGINS=["*"],
        )

    with pytest.raises(ValidationError, match="must use HTTPS"):
        Settings(
            _env_file=None,
            ENVIRONMENT="production",
            SECRET_KEY="x" * 48,
            CORS_ORIGINS=["http://mockmate.example"],
        )

    with pytest.raises(ValidationError, match="without paths or credentials"):
        Settings(
            _env_file=None,
            ENVIRONMENT="production",
            SECRET_KEY="x" * 48,
            CORS_ORIGINS=["https://mockmate.example/unexpected-path"],
        )


def test_generic_error_response_and_log_do_not_expose_exception_text(caplog):
    request = Request({
        "type": "http",
        "asgi": {"version": "3.0"},
        "http_version": "1.1",
        "method": "GET",
        "scheme": "http",
        "path": "/api/v1/test",
        "raw_path": b"/api/v1/test",
        "query_string": b"",
        "headers": [],
        "server": ("127.0.0.1", 8000),
        "client": ("127.0.0.1", 12345),
        "root_path": "",
        "app": app,
    })
    response = asyncio.run(
        generic_exception_handler(request, RuntimeError("sensitive exception detail"))
    )

    assert response.status_code == 500
    assert b"sensitive exception detail" not in response.body
    assert "sensitive exception detail" not in caplog.text
