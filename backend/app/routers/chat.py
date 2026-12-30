"""AI Chat & RAG conversations router with persistence, citations, regeneration, and feedback."""
import json
import time
from datetime import datetime, timezone
from typing import List

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from fastapi.responses import FileResponse, StreamingResponse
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
from app.services.vision_service import (
    analyze_image_to_notes,
    get_media_dir,
    validate_and_save_image,
)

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
        attachment_url=m.attachment_url,
        attachment_name=m.attachment_name,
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


@router.post("/conversations/{conv_id}/messages/stream")
def send_message_stream(
    conv_id: int,
    payload: ChatMessageCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Stream AI chat responses progressively over Server-Sent Events (SSE)."""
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

    if len(conv.messages) <= 2 and conv.title == "New conversation":
        conv.title = question[:80]
    conv.updated_at = datetime.now(timezone.utc)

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

    user_out = _msg_out(user_msg).model_dump(mode="json")
    asst_out = _msg_out(assistant_msg).model_dump(mode="json")
    full_text = rag_res["content"]

    def _event_gen():
        yield f"data: {json.dumps({'type': 'meta', 'user_message': user_out}, ensure_ascii=False)}\n\n"
        # Emit clean small word/line chunks so UI feels smooth and alive
        tokens = full_text.split(" ")
        step = max(1, min(4, len(tokens) // 35 + 1))
        for i in range(0, len(tokens), step):
            piece = " ".join(tokens[i : i + step])
            if i + step < len(tokens):
                piece += " "
            yield f"data: {json.dumps({'type': 'delta', 'text': piece}, ensure_ascii=False)}\n\n"
            time.sleep(0.018)
        yield f"data: {json.dumps({'type': 'done', 'assistant_message': asst_out}, ensure_ascii=False)}\n\n"

    return StreamingResponse(
        _event_gen(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@router.post("/conversations/{conv_id}/messages/image", response_model=ChatTurnResponse)
async def send_image_message(
    conv_id: int,
    file: UploadFile = File(...),
    prompt: str = Form(default=""),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Upload a photo/screenshot/notes image inside AI Chat for inch-by-inch analysis."""
    conv = _get_owned_conversation(db, conv_id, user)
    data = await file.read()
    try:
        stored_name, dest_path, mime_type = validate_and_save_image(file.filename or "photo.png", data)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    t0 = time.perf_counter()
    role_name = user.role.name if user.role else "student"
    audience = "faculty" if role_name == "faculty" else "student"
    res = analyze_image_to_notes(
        filename=file.filename or stored_name,
        data=data,
        mime_type=mime_type,
        image_path=dest_path,
        prompt=prompt,
        user_role=role_name,
        audience=audience,
        db=db,
    )
    elapsed_ms = int((time.perf_counter() - t0) * 1000)

    user_caption = prompt.strip() or f"Analyze uploaded image: {file.filename or 'photo'}"
    attachment_url = f"/api/chat/attachments/{stored_name}"

    user_msg = ChatMessage(
        conversation_id=conv.id,
        role="user",
        content=user_caption,
        citations_json="[]",
        follow_ups_json="[]",
        answered=True,
        attachment_url=attachment_url,
        attachment_name=file.filename or stored_name,
    )
    db.add(user_msg)
    db.flush()

    assistant_msg = ChatMessage(
        conversation_id=conv.id,
        role="assistant",
        content=res["content"],
        citations_json=json.dumps(res["citations"], ensure_ascii=False),
        follow_ups_json=json.dumps(res["follow_ups"], ensure_ascii=False),
        category="image_analysis",
        answered=True,
        retrieval_ms=elapsed_ms,
        provider_used=res["provider_used"],
    )
    db.add(assistant_msg)

    if len(conv.messages) <= 2 and conv.title == "New conversation":
        conv.title = f"Image: {(file.filename or 'Photo')[:65]}"
    conv.updated_at = datetime.now(timezone.utc)

    db.add(
        UsageLog(
            user_id=user.id,
            event_type="image_analysis",
            category="image_analysis",
            query_text=user_caption[:500],
            answered=True,
            latency_ms=elapsed_ms,
            doc_hits=len(res["citations"]),
        )
    )
    db.commit()
    db.refresh(user_msg)
    db.refresh(assistant_msg)
    return ChatTurnResponse(
        user_message=_msg_out(user_msg),
        assistant_message=_msg_out(assistant_msg),
    )


@router.get("/attachments/{filename}")
def serve_chat_attachment(filename: str):
    if "/" in filename or "\\" in filename or ".." in filename:
        raise HTTPException(status_code=400, detail="Invalid filename.")
    folder = get_media_dir().resolve()
    fp = (folder / filename).resolve()
    if not str(fp).startswith(str(folder)) or not fp.exists():
        raise HTTPException(status_code=404, detail="Attachment not found.")
    return FileResponse(fp)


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
