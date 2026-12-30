"""Global quick-search endpoint for Ctrl+K Command Palette (RBAC-aware)."""
from fastapi import APIRouter, Depends, Query
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.security import allowed_access_levels_for_role, get_current_user
from app.database.connection import get_db
from app.database.models import (
    Announcement,
    CampusResource,
    Conversation,
    Course,
    Document,
    StudyNote,
    User,
)

router = APIRouter(prefix="/api/search", tags=["Global Search"])


@router.get("")
def global_search(
    q: str = Query(default="", max_length=120),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    term = q.strip()
    if not term:
        return {"results": []}

    like = f"%{term}%"
    role_name = user.role.name if user.role else "student"
    allowed = allowed_access_levels_for_role(role_name)
    results = []

    for c in (
        db.query(Course)
        .filter(or_(Course.code.ilike(like), Course.name.ilike(like), Course.instructor.ilike(like)))
        .limit(4)
        .all()
    ):
        results.append({
            "type": "Course",
            "title": f"{c.code} · {c.name}",
            "subtitle": f"{c.instructor} · {c.credits} credits",
            "to": "/academics",
        })

    for d in (
        db.query(Document)
        .filter(
            Document.access_level.in_(allowed),
            or_(Document.title.ilike(like), Document.filename.ilike(like), Document.department.ilike(like)),
        )
        .limit(5)
        .all()
    ):
        results.append({
            "type": "Document",
            "title": d.title,
            "subtitle": f"{d.department} · {d.access_level}",
            "to": "/documents",
        })

    for a in (
        db.query(Announcement)
        .filter(or_(Announcement.title.ilike(like), Announcement.body.ilike(like)))
        .limit(4)
        .all()
    ):
        results.append({
            "type": "Event" if a.is_event else "Notice",
            "title": a.title,
            "subtitle": a.event_date or a.category,
            "to": "/announcements#events" if a.is_event else "/announcements",
        })

    for r in (
        db.query(CampusResource)
        .filter(or_(CampusResource.name.ilike(like), CampusResource.summary.ilike(like)))
        .limit(4)
        .all()
    ):
        results.append({
            "type": "Resource",
            "title": r.name,
            "subtitle": r.hours,
            "to": "/resources",
        })

    for conv in (
        db.query(Conversation)
        .filter(Conversation.user_id == user.id, Conversation.title.ilike(like))
        .limit(4)
        .all()
    ):
        results.append({
            "type": "Chat",
            "title": conv.title,
            "subtitle": "Conversation history",
            "to": "/chat",
        })

    for n in (
        db.query(StudyNote)
        .filter(StudyNote.user_id == user.id, StudyNote.title.ilike(like))
        .limit(4)
        .all()
    ):
        results.append({
            "type": "Study Note",
            "title": n.title,
            "subtitle": f"{n.mode.title()} · {n.audience}",
            "to": "/study-studio",
        })

    return {"results": results[:20]}
