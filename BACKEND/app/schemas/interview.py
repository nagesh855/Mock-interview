"""Interview and Certificate schemas."""
from datetime import datetime
from typing import Optional, List, Literal
from pydantic import BaseModel, ConfigDict, Field, field_validator

class InterviewAnswerCreate(BaseModel):
    question_id: int = Field(gt=0)
    user_answer: str = Field(min_length=1, max_length=6000)

    @field_validator("user_answer")
    @classmethod
    def reject_blank_answer(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Answer cannot be blank.")
        return value

class InterviewAnswerRead(BaseModel):
    id: int
    session_id: int
    question_id: Optional[int] = None
    user_answer: str
    score: Optional[float] = None
    content_score: Optional[float] = None
    delivery_score: Optional[float] = None
    filler_words: Optional[str] = None
    missed_points: Optional[str] = None
    better_suggestion: Optional[str] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

class InterviewSessionCreate(BaseModel):
    category_id: int = Field(gt=0)
    level: Literal["easy", "medium", "hard"] = "easy"
    interview_type: str = "ai_bot"

    @field_validator("level", mode="before")
    @classmethod
    def normalize_level(cls, value: object) -> object:
        return value.strip().lower() if isinstance(value, str) else value

class InterviewSessionRead(BaseModel):
    id: int
    user_id: int
    category_id: Optional[int] = None
    level: str
    interview_type: str
    status: str
    score: Optional[float] = None
    content_score: Optional[float] = None
    delivery_score: Optional[float] = None
    pace_wpm: Optional[float] = None
    filler_words_count: int = 0
    feedback_summary: Optional[str] = None
    started_at: datetime
    completed_at: Optional[datetime] = None
    answers: List[InterviewAnswerRead] = []

    model_config = ConfigDict(from_attributes=True)

class AdminInterviewRead(BaseModel):
    id: int
    user_id: int
    user_name: str
    user_email: str
    category_id: Optional[int] = None
    category_name: Optional[str] = None
    level: str
    interview_type: str
    status: str
    score: Optional[float] = None
    content_score: Optional[float] = None
    delivery_score: Optional[float] = None
    started_at: datetime
    completed_at: Optional[datetime] = None

class CertificateRead(BaseModel):
    id: int
    certificate_code: str
    user_id: int
    session_id: Optional[int] = None
    category_name: str
    level: str
    score: float
    issued_at: datetime
    pdf_path: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)
