"""Admin router: overview KPIs, user management, feedback review."""
from collections import Counter
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import require_roles
from app.database.connection import get_db
from app.database.models import (
    ChatMessage,
    Document,
    Role,
    UsageLog,
    User,
    UserFeedback,
)
from app.routers.auth import _to_user_out
from app.routers.documents import _doc_out
from app.schemas import RoleUpdateRequest, StatusUpdateRequest, UserOut
from app.services.vector_service import vector_store

router = APIRouter(prefix="/api/admin", tags=["Admin Console"])


@router.get("/overview")
def admin_overview(
    _admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    total_users = db.query(User).count()
    docs = db.query(Document).order_by(Document.created_at.desc()).all()
    indexed_docs = sum(1 for d in docs if d.status == "indexed")
    failed_docs = sum(1 for d in docs if d.status == "failed")

    logs = db.query(UsageLog).filter(UsageLog.event_type == "chat_query").all()
    total_queries = len(logs)
    answered_queries = sum(1 for lg in logs if lg.answered)
    unanswered_queries = total_queries - answered_queries

    counts = Counter(lg.query_text.strip() for lg in logs if lg.query_text)
    popular = [{"question": q, "count": c} for q, c in counts.most_common(5)]

    feedbacks = db.query(UserFeedback).all()
    helpful = sum(1 for f in feedbacks if f.rating == "up")
    unhelpful = sum(1 for f in feedbacks if f.rating == "down")

    return {
        "total_users": total_users,
        "total_documents": len(docs),
        "indexed_documents": indexed_docs,
        "failed_documents": failed_docs,
        "total_queries": total_queries,
        "answered_queries": answered_queries,
        "unanswered_queries": unanswered_queries,
        "helpful_feedback": helpful,
        "unhelpful_feedback": unhelpful,
        "vector_backend": vector_store.backend_name,
        "llm_provider": settings.resolved_llm_provider,
        "embedding_provider": settings.resolved_embedding_provider,
        "recent_documents": [_doc_out(d) for d in docs[:5]],
        "popular_questions": popular,
    }


@router.get("/users", response_model=List[UserOut])
def list_users(
    _admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    users = db.query(User).order_by(User.created_at.asc()).all()
    return [_to_user_out(u) for u in users]


@router.patch("/users/{user_id}/role", response_model=UserOut)
def update_user_role(
    user_id: int,
    payload: RoleUpdateRequest,
    admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    if user.id == admin.id and payload.role != "admin":
        raise HTTPException(
            status_code=400,
            detail="Administrators cannot downgrade their own role.",
        )
    role = db.query(Role).filter(Role.name == payload.role).first()
    if not role:
        role = Role(name=payload.role, description=f"{payload.role.title()} role")
        db.add(role)
        db.flush()
    user.role_id = role.id
    db.commit()
    db.refresh(user)
    return _to_user_out(user)


@router.patch("/users/{user_id}/status", response_model=UserOut)
def update_user_status(
    user_id: int,
    payload: StatusUpdateRequest,
    admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    if user.id == admin.id and not payload.is_active:
        raise HTTPException(status_code=400, detail="Administrators cannot deactivate themselves.")
    user.is_active = payload.is_active
    db.commit()
    db.refresh(user)
    return _to_user_out(user)


@router.get("/feedback")
def list_feedback(
    _admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    entries = db.query(UserFeedback).order_by(UserFeedback.created_at.desc()).limit(50).all()
    out = []
    for f in entries:
        msg = f.message
        question_text = None
        if msg:
            prev_user = (
                db.query(ChatMessage)
                .filter(
                    ChatMessage.conversation_id == msg.conversation_id,
                    ChatMessage.id < msg.id,
                    ChatMessage.role == "user",
                )
                .order_by(ChatMessage.id.desc())
                .first()
            )
            question_text = prev_user.content if prev_user else None
        out.append(
            {
                "id": f.id,
                "message_id": f.message_id,
                "user_email": f.user.email if f.user else "unknown",
                "rating": f.rating,
                "comment": f.comment,
                "question": question_text,
                "answer_preview": msg.content[:140] if msg else None,
                "created_at": f.created_at,
            }
        )
    return out
