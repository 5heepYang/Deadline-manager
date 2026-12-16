"""Pydantic 模型：API 的输入输出契约。"""
from datetime import datetime

from pydantic import BaseModel, Field


class ItemCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    note: str = ""
    due_at: datetime | None = None
    all_day: bool = False
    priority: int = Field(default=1, ge=0, le=2)
    color: str = "indigo"
    source: str = "manual"


class ItemUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    note: str | None = None
    due_at: datetime | None = None
    all_day: bool | None = None
    priority: int | None = Field(default=None, ge=0, le=2)
    color: str | None = None
    status: str | None = None


class ItemOut(ItemCreate):
    id: int
    status: str
    source: str
    created_at: datetime
    completed_at: datetime | None = None

    model_config = {"from_attributes": True}


class ParseRequest(BaseModel):
    text: str = Field(min_length=1, max_length=500)


class ParseResult(BaseModel):
    title: str
    due_at: datetime | None
    all_day: bool
    confidence: float
    matched_text: str
    source_text: str


class StatsOut(BaseModel):
    total_active: int
    overdue: int
    today: int
    upcoming7: int
    completed: int