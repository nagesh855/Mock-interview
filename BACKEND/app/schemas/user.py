"""User schemas."""
from datetime import datetime
from typing import Literal, Optional, List
from pydantic import BaseModel, ConfigDict, Field, field_validator

class UserBase(BaseModel):
    email: str = Field(..., pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$", description="Email address")
    full_name: str
    phone: Optional[str] = None
    role: str = "student"

class UserCreate(UserBase):
    password: str = Field(..., max_length=72)
    role: Literal["student"] = "student"

    @field_validator("password")
    @classmethod
    def validate_password(cls, value: str) -> str:
        if len(value) < 8:
            raise ValueError("Password must be at least 8 characters long.")
        if len(value.encode("utf-8")) > 72:
            raise ValueError("Password must not exceed 72 UTF-8 bytes.")
        return value

class UserLogin(BaseModel):
    email: str = Field(..., pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    password: str = Field(..., max_length=72)

    @field_validator("password")
    @classmethod
    def validate_password_bytes(cls, value: str) -> str:
        if len(value.encode("utf-8")) > 72:
            raise ValueError("Password must not exceed 72 UTF-8 bytes.")
        return value

class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    phone: Optional[str] = None
    avatar_url: Optional[str] = None

class AdminUserUpdate(BaseModel):
    role: Optional[Literal["student", "admin"]] = None
    is_active: Optional[bool] = None

class UserProgressRead(BaseModel):
    category_id: int
    category_name: str
    category_slug: str
    current_level: str
    unlocked_medium: bool
    unlocked_hard: bool
    highest_score: float
    attempts_count: int

    model_config = ConfigDict(from_attributes=True)

class UserRead(UserBase):
    id: int
    avatar_url: Optional[str] = None
    is_active: bool
    xp: int
    streak: int
    last_active_at: Optional[datetime] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

class UserProfileResponse(BaseModel):
    user: UserRead
    progress: List[UserProgressRead] = []
    total_certificates: int = 0
    total_interviews: int = 0

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserRead

class TokenPayload(BaseModel):
    sub: Optional[str] = None
    exp: Optional[int] = None
