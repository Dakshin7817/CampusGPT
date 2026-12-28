"""AI Chat & RAG conversations router with persistence, citations, regeneration, and feedback."""
import json
from datetime import datetime, timezone
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.database.connection import get_db
from app.database.models import (
    ChatMessage,
    Conversation,
    UsageLog,
    User,
    UserFeedback,
)
from app.schemas import (
    ChatMessageCreate,
    ChatMessageOut,
    ChatTurnResponse,
    ConversationCreate,
    ConversationOut,
    FeedbackRequest,
)
from app.services.rag_service import answer_question

router = APIRouter(prefix="/api/chat", tags=["AI Chat & RAG"])


def _msg_out(m: ChatMessage) -> ChatMessageOut:
    try:
        citations = json.loads(m.citations_json or "[]")
    except Exception:
        citations = []
    try:
        follow_ups = json.loads(m.follow_ups_json or "[]")
    except Exception:
        follow_ups = []
    return ChatMessageOut(
        id=m.id,
        conversation_id=m.conversation_id,
        role=m.role,
        content=m.content,
        citations=citations,
        follow_ups=follow_ups,
        category=m.category,
        answered=m.answered,
        retrieval_ms=m.retrieval_ms,
        provider_used=m.provider_used,
        feedback=m.feedback,
        created_at=m.created_at,
    )


def _get_owned_conversation(db: Session, conv_id: int, user: User) -> Conversation:
    conv = (
        db.query(Conversation)
        .filter(Conversation.id == conv_id, Conversation.user_id == user.id)
        .first()
    )
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")
    return conv


@router.get("/conversations", response_model=List[ConversationOut])
def list_conversations(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    convs = (
        db.query(Conversation)
        .filter(Conversation.user_id == user.id)
        .order_by(Conversation.updated_at.desc())
        .all()
    )
    return [
        ConversationOut(
            id=c.id,
            title=c.title,
            created_at=c.created_at,
            updated_at=c.updated_at,
            message_count=len(c.messages),
        )
        for c in convs
    ]


@router.post("/conversations", response_model=ConversationOut, status_code=status.HTTP_201_CREATED)
def create_conversation(
    payload: ConversationCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conv = Conversation(user_id=user.id, title=payload.title.strip() or "New conversation")
    db.add(conv)
    db.commit()
    db.refresh(conv)
    return ConversationOut(
        id=conv.id,
        title=conv.title,
        created_at=conv.created_at,
        updated_at=conv.updated_at,
        message_count=0,
        messages=[],
    )


@router.get("/conversations/{conv_id}", response_model=ConversationOut)
def get_conversation(
    conv_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conv = _get_owned_conversation(db, conv_id, user)
    return ConversationOut(
        id=conv.id,
        title=conv.title,
        created_at=conv.created_at,
        updated_at=conv.updated_at,
        message_count=len(conv.messages),
        messages=[_msg_out(m) for m in conv.messages],
    )


@router.delete("/conversations/{conv_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_conversation(
    conv_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conv = _get_owned_conversation(db, conv_id, user)
    db.delete(conv)
    db.commit()
    return None


@router.post("/conversations/{conv_id}/messages", response_model=ChatTurnResponse)
def send_message(
    conv_id: int,
    payload: ChatMessageCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conv = _get_owned_conversation(db, conv_id, user)
    question = payload.content.strip()
    if not question:
        raise HTTPException(status_code=400, detail="Message content cannot be empty.")

    history = [(m.role, m.content) for m in conv.messages[-6:]]

    user_msg = ChatMessage(
        conversation_id=conv.id,
        role="user",
        content=question,
        citations_json="[]",
        follow_ups_json="[]",
        answered=True,
    )
    db.add(user_msg)
    db.flush()

    role_name = user.role.name if user.role else "student"
    rag_res = answer_question(
        question=question,
        user_role=role_name,
        history=history,
        db=db,
        user_name=user.full_name,
    )

    assistant_msg = ChatMessage(
        conversation_id=conv.id,
        role="assistant",
        content=rag_res["content"],
        citations_json=json.dumps(rag_res["citations"], ensure_ascii=False),
        follow_ups_json=json.dumps(rag_res["follow_ups"], ensure_ascii=False),
        category=rag_res["category"],
        answered=rag_res["answered"],
        retrieval_ms=rag_res["retrieval_ms"],
        provider_used=rag_res["provider_used"],
    )
    db.add(assistant_msg)

    # Update conversation metadata
    if len(conv.messages) <= 2 and conv.title == "New conversation":
        conv.title = question[:80]
    conv.updated_at = datetime.now(timezone.utc)

    # Real usage analytics event
    db.add(
        UsageLog(
            user_id=user.id,
            event_type="chat_query",
            category=rag_res["category"],
            query_text=question[:500],
            answered=rag_res["answered"],
            latency_ms=rag_res["retrieval_ms"],
            doc_hits=rag_res["doc_hits"],
        )
    )

    db.commit()
    db.refresh(user_msg)
    db.refresh(assistant_msg)
    return ChatTurnResponse(
        user_message=_msg_out(user_msg),
        assistant_message=_msg_out(assistant_msg),
    )


@router.post("/messages/{msg_id}/feedback")
def submit_feedback(
    msg_id: int,
    payload: FeedbackRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    msg = (
        db.query(ChatMessage)
        .join(Conversation, ChatMessage.conversation_id == Conversation.id)
        .filter(ChatMessage.id == msg_id, Conversation.user_id == user.id)
        .first()
    )
    if not msg or msg.role != "assistant":
        raise HTTPException(status_code=404, detail="Assistant message not found.")

    msg.feedback = payload.rating
    existing = (
        db.query(UserFeedback)
        .filter(UserFeedback.message_id == msg.id, UserFeedback.user_id == user.id)
        .first()
    )
    if existing:
        existing.rating = payload.rating
        existing.comment = payload.comment
    else:
        db.add(
            UserFeedback(
                message_id=msg.id,
                user_id=user.id,
                rating=payload.rating,
                comment=payload.comment,
            )
        )
    db.commit()
    return {"status": "ok", "rating": payload.rating}


@router.post("/messages/{msg_id}/regenerate", response_model=ChatMessageOut)
def regenerate_message(
    msg_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    msg = (
        db.query(ChatMessage)
        .join(Conversation, ChatMessage.conversation_id == Conversation.id)
        .filter(ChatMessage.id == msg_id, Conversation.user_id == user.id)
        .first()
    )
    if not msg or msg.role != "assistant":
        raise HTTPException(status_code=404, detail="Assistant message not found.")

    prior_msgs = (
        db.query(ChatMessage)
        .filter(ChatMessage.conversation_id == msg.conversation_id, ChatMessage.id < msg.id)
        .order_by(ChatMessage.id.asc())
        .all()
    )
    last_user = next((m.content for m in reversed(prior_msgs) if m.role == "user"), None)
    if not last_user:
        raise HTTPException(status_code=400, detail="No preceding user question found.")

    history = [(m.role, m.content) for m in prior_msgs[:-1][-6:]]
    role_name = user.role.name if user.role else "student"
    rag_res = answer_question(
        question=last_user,
        user_role=role_name,
        history=history,
        db=db,
        user_name=user.full_name,
    )

    msg.content = rag_res["content"]
    msg.citations_json = json.dumps(rag_res["citations"], ensure_ascii=False)
    msg.follow_ups_json = json.dumps(rag_res["follow_ups"], ensure_ascii=False)
    msg.category = rag_res["category"]
    msg.answered = rag_res["answered"]
    msg.retrieval_ms = rag_res["retrieval_ms"]
    msg.provider_used = rag_res["provider_used"]
    db.commit()
    db.refresh(msg)
    return _msg_out(msg)
