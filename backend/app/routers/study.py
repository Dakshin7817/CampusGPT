"""Smart Study Studio router: researched notes, quizzes, flashcards, summaries & image analysis."""
import json
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import allowed_access_levels_for_role, get_current_user
from app.database.connection import get_db
from app.database.models import Document, StudyNote, User
from app.schemas import StudyGenerateRequest
from app.services.document_service import extract_pages
from app.services.embedding_service import embed_texts
from app.services.study_service import generate_study_output
from app.services.vector_service import vector_store
from app.services.vision_service import analyze_image_to_notes, validate_and_save_image

router = APIRouter(prefix="/api/study", tags=["Smart Study Studio"])


def _serialize(n: StudyNote) -> dict:
    try:
        structured = json.loads(n.structured_json or "[]")
    except Exception:
        structured = []
    return {
        "id": n.id,
        "title": n.title,
        "source_type": n.source_type,
        "document_id": n.document_id,
        "mode": n.mode,
        "audience": n.audience,
        "content_md": n.content_md,
        "structured": structured,
        "image_url": n.image_url,
        "created_at": n.created_at,
    }


@router.post("/generate", status_code=status.HTTP_201_CREATED)
def generate_notes(
    payload: StudyGenerateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    role_name = user.role.name if user.role else "student"
    allowed = allowed_access_levels_for_role(role_name)
    source_type = "topic"
    title = (payload.topic or "").strip()
    source_text = (payload.raw_text or "").strip()
    doc_id = None

    if payload.document_id:
        doc = db.query(Document).filter(Document.id == payload.document_id).first()
        if not doc:
            raise HTTPException(status_code=404, detail="Selected document not found.")
        if doc.access_level not in allowed:
            raise HTTPException(status_code=403, detail="You do not have permission to access this document.")
        fp = Path(doc.file_path)
        if not fp.exists():
            raise HTTPException(status_code=404, detail="Document file missing on disk.")
        pages = extract_pages(fp)
        source_text = "\n\n".join(text for _, text in pages)
        title = title or doc.title
        source_type = "document"
        doc_id = doc.id
    elif not source_text and title:
        # Enrich custom topic automatically from RBAC-permitted university Knowledge Base
        try:
            q_emb = embed_texts([title])[0]
            hits = vector_store.search(q_emb, top_k=5, allowed_access=allowed)
            strong = [h for h in hits if h.score >= max(0.08, settings.RAG_MIN_SCORE - 0.05)]
            if strong:
                source_text = "\n\n".join(
                    f"From {h.metadata.get('document_name', 'University Notes')}:\n{h.content}" for h in strong
                )
        except Exception:
            pass

    if not title and not source_text:
        raise HTTPException(status_code=400, detail="Provide a topic, paste notes, or select a document.")

    title = title or "Custom Study Notes"
    result = generate_study_output(
        title=title,
        source_text=source_text or title,
        mode=payload.mode,
        audience=payload.audience,
    )

    note = StudyNote(
        user_id=user.id,
        title=title[:250],
        source_type=source_type,
        document_id=doc_id,
        mode=payload.mode,
        audience=payload.audience,
        content_md=result["content_md"],
        structured_json=json.dumps(result["structured"], ensure_ascii=False),
    )
    db.add(note)
    db.commit()
    db.refresh(note)
    return _serialize(note)


@router.post("/analyze-image", status_code=status.HTTP_201_CREATED)
async def analyze_image_note(
    file: UploadFile = File(...),
    prompt: str = Form(default=""),
    audience: str = Form(default="student"),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    data = await file.read()
    try:
        stored_name, dest_path, mime_type = validate_and_save_image(file.filename or "photo.png", data)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    role_name = user.role.name if user.role else "student"
    eff_audience = "faculty" if audience == "faculty" or (role_name == "faculty" and audience != "student") else "student"

    res = analyze_image_to_notes(
        filename=file.filename or stored_name,
        data=data,
        mime_type=mime_type,
        image_path=dest_path,
        prompt=prompt,
        user_role=role_name,
        audience=eff_audience,
        db=db,
    )

    img_url = f"/api/chat/attachments/{stored_name}"
    note = StudyNote(
        user_id=user.id,
        title=f"Photo Analysis: {(file.filename or 'Image')[:180]}",
        source_type="image",
        mode="notes",
        audience=eff_audience,
        content_md=res["content"],
        structured_json=json.dumps(res["citations"], ensure_ascii=False),
        image_url=img_url,
    )
    db.add(note)
    db.commit()
    db.refresh(note)
    return {**_serialize(note), "ocr_line_count": res["ocr_line_count"], "metadata": res["metadata"]}


@router.get("/notes")
def list_study_notes(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    notes = (
        db.query(StudyNote)
        .filter(StudyNote.user_id == user.id)
        .order_by(StudyNote.created_at.desc())
        .limit(40)
        .all()
    )
    return [_serialize(n) for n in notes]


@router.get("/notes/{note_id}")
def get_study_note(
    note_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    note = db.query(StudyNote).filter(StudyNote.id == note_id, StudyNote.user_id == user.id).first()
    if not note:
        raise HTTPException(status_code=404, detail="Study note not found.")
    return _serialize(note)


@router.delete("/notes/{note_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_study_note(
    note_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    note = db.query(StudyNote).filter(StudyNote.id == note_id, StudyNote.user_id == user.id).first()
    if not note:
        raise HTTPException(status_code=404, detail="Study note not found.")
    db.delete(note)
    db.commit()
    return None
