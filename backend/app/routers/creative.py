"""Creative AI Suite router: Mind Maps, Exam Papers, Mock Viva, Study Planner & Career Resume Coach."""
from datetime import datetime
from pathlib import Path
from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.security import allowed_access_levels_for_role, get_current_user
from app.database.connection import get_db
from app.database.models import AttendanceRecord, Course, Document, ScheduleItem, StudentTask, User
from app.services.creative_service import (
    evaluate_viva_answer,
    generate_exam_paper,
    generate_mindmap,
    generate_study_plan,
    generate_viva_question,
    review_resume,
)
from app.services.document_service import extract_pages, validate_and_save_upload
from app.services.embedding_service import embed_texts
from app.services.vector_service import vector_store

router = APIRouter(prefix="/api/creative", tags=["Creative AI Suite"])


class MindMapRequest(BaseModel):
    topic: Optional[str] = Field(default=None, max_length=200)
    document_id: Optional[int] = None
    raw_text: Optional[str] = Field(default=None, max_length=15000)


class ExamPaperRequest(BaseModel):
    topic: Optional[str] = Field(default=None, max_length=200)
    document_id: Optional[int] = None
    difficulty: str = Field(default="medium")


class VivaQuestionRequest(BaseModel):
    topic: str = Field(..., min_length=2, max_length=200)
    asked: List[str] = []
    difficulty: str = "medium"


class VivaEvaluateRequest(BaseModel):
    topic: str = Field(..., min_length=2, max_length=200)
    question: str = Field(..., min_length=2, max_length=1000)
    answer: str = Field(..., min_length=1, max_length=4000)


class StudyPlanRequest(BaseModel):
    hours_per_day: int = Field(default=4, ge=1, le=12)
    days: int = Field(default=5, ge=2, le=14)


def _resolve_source(db: Session, user: User, doc_id: Optional[int], topic: Optional[str], raw_text: Optional[str] = None):
    role_name = user.role.name if user.role else "student"
    allowed = allowed_access_levels_for_role(role_name)
    title = (topic or "").strip()
    text = (raw_text or "").strip()

    if doc_id:
        doc = db.query(Document).filter(Document.id == doc_id).first()
        if not doc:
            raise HTTPException(status_code=404, detail="Document not found.")
        if doc.access_level not in allowed:
            raise HTTPException(status_code=403, detail="Access denied to this document.")
        fp = Path(doc.file_path)
        if fp.exists():
            pages = extract_pages(fp)
            text = "\n\n".join(t for _, t in pages)
        title = title or doc.title
    elif not text and title:
        try:
            q_emb = embed_texts([title])[0]
            hits = vector_store.search(q_emb, top_k=4, allowed_access=allowed)
            if hits:
                text = "\n\n".join(h.content for h in hits)
        except Exception:
            pass

    if not title and not text:
        raise HTTPException(status_code=400, detail="Please enter a topic or choose a document.")
    return title or "Study Topic", text


@router.post("/mindmap")
def create_mindmap(
    payload: MindMapRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    title, text = _resolve_source(db, user, payload.document_id, payload.topic, payload.raw_text)
    return generate_mindmap(title, text)


@router.post("/exam-paper")
def create_exam_paper(
    payload: ExamPaperRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    title, text = _resolve_source(db, user, payload.document_id, payload.topic)
    return generate_exam_paper(title, text, payload.difficulty)


@router.post("/viva/question")
def viva_question(
    payload: VivaQuestionRequest,
    _user: User = Depends(get_current_user),
):
    return generate_viva_question(payload.topic, payload.asked, payload.difficulty)


@router.post("/viva/evaluate")
def viva_evaluate(
    payload: VivaEvaluateRequest,
    _user: User = Depends(get_current_user),
):
    return evaluate_viva_answer(payload.topic, payload.question, payload.answer)


@router.get("/countdowns")
def exam_countdowns(
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    exams = db.query(ScheduleItem).filter(ScheduleItem.kind == "exam").all()
    today = datetime.now().date()
    out = []
    for ex in exams:
        days_left = None
        for fmt in ("%b %d, %Y", "%Y-%m-%d", "%B %d, %Y"):
            try:
                dt = datetime.strptime(ex.day_or_date.strip(), fmt).date()
                days_left = (dt - today).days
                break
            except Exception:
                continue
        out.append({
            "id": ex.id,
            "course_code": ex.course_code,
            "title": ex.title,
            "date_label": ex.day_or_date,
            "time_range": ex.time_range,
            "location": ex.location,
            "days_left": days_left,
        })
    return sorted(out, key=lambda x: x["days_left"] if x["days_left"] is not None else 999)


@router.post("/study-plan")
def create_study_plan(
    payload: StudyPlanRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    courses = db.query(Course).order_by(Course.code.asc()).all()
    recs = db.query(AttendanceRecord).filter(AttendanceRecord.student_id == user.id).all()
    by_c: dict[int, list[str]] = {}
    for r in recs:
        by_c.setdefault(r.course_id, []).append(r.status)

    c_lines = []
    for c in courses:
        statuses = by_c.get(c.id, [])
        if statuses:
            att = sum(1 for s in statuses if s in ("present", "late", "excused"))
            pct = round(att / len(statuses) * 100, 1)
        else:
            pct = c.attendance_pct
        c_lines.append(f"- {c.code} {c.name}: {pct}% attendance ({c.credits} credits)")

    exams = db.query(ScheduleItem).filter(ScheduleItem.kind == "exam").all()
    e_lines = [f"- {e.course_code} {e.title} on {e.day_or_date} ({e.time_range})" for e in exams] or ["(No exams scheduled)"]

    tasks = db.query(StudentTask).filter(StudentTask.user_id == user.id, StudentTask.completed == False).all()  # noqa: E712
    t_lines = [f"- [{t.priority}] {t.title} ({t.course_code or 'General'}, due {t.due_date or 'soon'})" for t in tasks] or ["(No pending tasks)"]

    return generate_study_plan(
        user_name=user.full_name,
        courses_summary="\n".join(c_lines),
        exams_summary="\n".join(e_lines),
        tasks_summary="\n".join(t_lines),
        hours_per_day=payload.hours_per_day,
        days=payload.days,
    )


@router.post("/resume-review")
async def resume_review(
    file: UploadFile = File(...),
    target_role: str = Form(default="Software Engineer"),
    _user: User = Depends(get_current_user),
):
    _safe_name, dest_path, _mime, _size = validate_and_save_upload(file)
    try:
        pages = extract_pages(dest_path)
        resume_text = "\n\n".join(t for _, t in pages).strip()
        if not resume_text:
            raise HTTPException(status_code=400, detail="Could not extract readable text from this resume file.")
        return review_resume(resume_text, target_role.strip() or "Software Engineer")
    finally:
        if dest_path.exists():
            dest_path.unlink(missing_ok=True)
