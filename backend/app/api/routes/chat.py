from datetime import datetime, timedelta, timezone
from math import ceil

import anyio
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.chat_context import build_farmer_context, build_quick_questions
from app.core.database import get_db
from app.models.chat import ChatMessage, ChatSession
from app.models.user import User
from app.schemas.chat import (
    ChatHistoryResponse,
    ChatMessageCreate,
    ChatMessageRead,
    ChatMessageResponse,
    ChatSessionCreate,
    ChatSessionCreateResponse,
    ChatSessionRead,
)
from app.services.anthropic_client import get_anthropic_client


router = APIRouter(prefix="/chat", tags=["chat"])
MAX_MESSAGES_PER_SESSION = 50
CHAT_RETENTION_DAYS = 30


def cleanup_old_chat_messages(db: Session) -> None:
    cutoff = datetime.now(timezone.utc) - timedelta(days=CHAT_RETENTION_DAYS)
    old_messages = db.scalars(select(ChatMessage).where(ChatMessage.created_at < cutoff)).all()
    for message in old_messages:
        db.delete(message)
    db.commit()


def session_for_user(db: Session, session_id: int, user_id: int) -> ChatSession:
    session = db.get(ChatSession, session_id)
    if not session or session.user_id != user_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Chat session not found")
    return session


async def create_session_for_user(language: str, db: Session, user: User) -> tuple[ChatSession, list[str]]:
    today = datetime.now(timezone.utc).strftime("%d %b")
    session = ChatSession(user_id=user.id, title=f"Chat {today}", language=language)
    db.add(session)
    db.commit()
    db.refresh(session)
    return session, await build_quick_questions(user.id, db)


def extract_claude_text(response) -> str:
    chunks = []
    for block in getattr(response, "content", []) or []:
        text = getattr(block, "text", None)
        if text:
            chunks.append(text)
    return "\n".join(chunks).strip() or "AgriBot is busy, please try again"


@router.post("/sessions", response_model=ChatSessionCreateResponse, status_code=status.HTTP_201_CREATED)
async def create_chat_session(
    payload: ChatSessionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ChatSessionCreateResponse:
    session, questions = await create_session_for_user(payload.language, db, current_user)
    return ChatSessionCreateResponse(session_id=session.id, quick_questions=questions)


@router.get("/sessions", response_model=list[ChatSessionRead])
def list_chat_sessions(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[ChatSession]:
    return db.scalars(
        select(ChatSession)
        .where(ChatSession.user_id == current_user.id)
        .order_by(ChatSession.last_message_at.desc())
        .limit(20)
    ).all()


@router.post("/sessions/{session_id}/messages", response_model=ChatMessageResponse)
async def send_chat_message(
    session_id: int,
    payload: ChatMessageCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ChatMessageResponse:
    session = session_for_user(db, session_id, current_user.id)
    message_count = int(db.scalar(select(func.count()).select_from(ChatMessage).where(ChatMessage.session_id == session.id)) or 0)
    if message_count >= MAX_MESSAGES_PER_SESSION:
        session, _questions = await create_session_for_user(session.language, db, current_user)

    now = datetime.now(timezone.utc)
    user_message = ChatMessage(session_id=session.id, role="user", content=payload.content, created_at=now)
    db.add(user_message)
    session.last_message_at = now
    db.commit()
    db.refresh(user_message)

    recent_messages = list(
        reversed(
            db.scalars(
                select(ChatMessage)
                .where(ChatMessage.session_id == session.id)
                .order_by(ChatMessage.created_at.desc())
                .limit(10)
            ).all()
        )
    )
    claude_messages = [{"role": item.role, "content": item.content} for item in recent_messages]
    language_label = "Hindi" if session.language == "hi" else "English"
    farmer_context = await build_farmer_context(current_user.id, db)
    system_prompt = f"""You are AgriBot, a friendly AI farming assistant for Indian farmers.
You help with crop advice, disease prevention, market decisions, and government schemes.
Always be practical and concise. Respond in {language_label} using simple words a farmer understands.
Never give medical or legal advice.

Farmer context:
{farmer_context}"""

    try:
        client = get_anthropic_client()
        response = await anyio.to_thread.run_sync(
            lambda: client.messages.create(
                model="claude-sonnet-4-6",
                max_tokens=800,
                system=system_prompt,
                messages=claude_messages,
            )
        )
        assistant_text = extract_claude_text(response)
    except Exception:
        assistant_text = "AgriBot is busy, please try again"

    assistant_message = ChatMessage(
        session_id=session.id,
        role="assistant",
        content=assistant_text,
        created_at=datetime.now(timezone.utc),
    )
    db.add(assistant_message)
    session.last_message_at = assistant_message.created_at
    db.commit()
    db.refresh(assistant_message)
    return ChatMessageResponse(session_id=session.id, message_id=assistant_message.id, content=assistant_message.content)


@router.get("/sessions/{session_id}/messages", response_model=ChatHistoryResponse)
def get_chat_messages(
    session_id: int,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=20),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ChatHistoryResponse:
    session = session_for_user(db, session_id, current_user.id)
    total = int(db.scalar(select(func.count()).select_from(ChatMessage).where(ChatMessage.session_id == session.id)) or 0)
    items = db.scalars(
        select(ChatMessage)
        .where(ChatMessage.session_id == session.id)
        .order_by(ChatMessage.created_at.asc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return ChatHistoryResponse(
        items=[ChatMessageRead.model_validate(item) for item in items],
        page=page,
        page_size=page_size,
        total=total,
        pages=ceil(total / page_size) if total else 0,
    )


@router.delete("/sessions/{session_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_chat_session(
    session_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> None:
    session = session_for_user(db, session_id, current_user.id)
    db.delete(session)
    db.commit()
