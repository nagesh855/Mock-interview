"""Question schemas."""
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict

class QuestionBase(BaseModel):
    category_id: int
    level: str = "easy"  # 'easy', 'medium', 'hard'
    text: str
    expected_points: Optional[str] = None
    sample_answer: Optional[str] = None
    order_num: int = 1

class QuestionCreate(QuestionBase):
    pass

class QuestionUpdate(BaseModel):
    category_id: Optional[int] = None
    level: Optional[str] = None
    text: Optional[str] = None
    expected_points: Optional[str] = None
    sample_answer: Optional[str] = None
    order_num: Optional[int] = None

class QuestionRead(QuestionBase):
    id: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
