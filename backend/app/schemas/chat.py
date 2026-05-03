from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


Language = Literal["en", "hi"]
MessageRole = Literal["user", "assistant"]


class ChatSessionCreate(BaseModel):
    language: Language = "en"


class ChatSessionRead(BaseModel):
    id: int
    title: str
    language: Language
    created_at: datetime
    last_message_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ChatSessionCreateResponse(BaseModel):
    session_id: int
    quick_questions: list[str]


class ChatMessageCreate(BaseModel):
    content: str = Field(min_length=1, max_length=3000)


class ChatMessageRead(BaseModel):
    id: int
    session_id: int
    role: MessageRole
    content: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ChatMessageResponse(BaseModel):
    session_id: int
    message_id: int
    content: str


class ChatHistoryResponse(BaseModel):
    items: list[ChatMessageRead]
    page: int
    page_size: int
    total: int
    pages: int
