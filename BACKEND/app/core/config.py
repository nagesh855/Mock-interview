"""Application configuration module."""
import secrets
from typing import List, Union
from urllib.parse import urlsplit

from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
import json

class Settings(BaseSettings):
    PROJECT_NAME: str = "MockMate AI"
    API_V1_STR: str = "/api/v1"
    SECRET_KEY: str = ""
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440
    DATABASE_URL: str = "sqlite:///./mock_interview.db"
    CORS_ORIGINS: Union[List[str], str] = [
        "http://localhost:5173",
        "http://localhost:3000",
        "http://127.0.0.1:5173",
    ]
    ENVIRONMENT: str = "development"
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-3.5-flash-lite"

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def assemble_cors_origins(cls, v: Union[str, List[str]]) -> List[str]:
        if isinstance(v, str):
            if v.startswith("[") and v.endswith("]"):
                try:
                    return json.loads(v)
                except json.JSONDecodeError as exc:
                    raise ValueError(
                        "CORS_ORIGINS must be a JSON list or comma-separated origins."
                    ) from exc
            return [i.strip() for i in v.split(",") if i.strip()]
        return v

    @model_validator(mode="after")
    def validate_security_settings(self):
        if isinstance(self.CORS_ORIGINS, str):
            origins = self.assemble_cors_origins(self.CORS_ORIGINS)
        else:
            origins = self.CORS_ORIGINS

        origins = sorted({
            origin.strip().rstrip("/")
            for origin in origins
            if origin.strip() and origin.strip() != "*"
        })
        production = self.ENVIRONMENT.strip().lower() in {"prod", "production"}
        if not origins:
            if production:
                raise ValueError("CORS_ORIGINS must contain explicit production origins.")
            origins = [
                "http://localhost:5173",
                "http://localhost:3000",
                "http://127.0.0.1:5173",
            ]
        for origin in origins:
            try:
                parsed_origin = urlsplit(origin)
                parsed_origin.port
            except ValueError as exc:
                raise ValueError("CORS_ORIGINS must contain valid HTTP(S) origins.") from exc
            if (
                parsed_origin.scheme not in {"http", "https"}
                or not parsed_origin.hostname
                or parsed_origin.hostname == "*"
                or parsed_origin.username
                or parsed_origin.password
                or parsed_origin.path
                or parsed_origin.query
                or parsed_origin.fragment
            ):
                raise ValueError("CORS_ORIGINS must contain valid HTTP(S) origins without paths or credentials.")
            if production and parsed_origin.scheme != "https":
                raise ValueError("Production CORS origins must use HTTPS.")
        self.CORS_ORIGINS = origins

        insecure_sample = "temporary-secret-key-change-in-production-mock-interview-secret"
        secret_key = self.SECRET_KEY.strip()
        if production and (len(secret_key) < 32 or secret_key == insecure_sample):
            raise ValueError("Production requires a unique SECRET_KEY of at least 32 characters.")
        if not production and (len(secret_key) < 32 or secret_key == insecure_sample):
            self.SECRET_KEY = secrets.token_urlsafe(48)
        return self

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore"
    )

settings = Settings()
