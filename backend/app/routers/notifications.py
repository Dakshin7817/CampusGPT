"""Notifications service & router (document upload & announcement alerts for students/faculty)."""
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.database.connection import get_db
from app.database.models import Notification, Role, User

router = APIRouter(prefix="/api/notifications", tags=["Notifications"])


def notify_users_for_access_level(
    db: Session,
    access_level: str,
    title: str,
    message: str,
    category: str = "document",
    link: str = "/documents",
    document_id: Optional[int] = None,
    exclude_user_id: Optional[int] = None,
) -> int:
    """Create in-app notifications only for active roles permitted to view `access_level`."""
    if access_level in ("public", "student"):
        target_roles = ["student", "faculty"]
    elif access_level == "faculty":
        target_roles = ["faculty"]
    elif access_level == "admin":
        target_roles = ["admin"]
    else:
        target_roles = ["student", "faculty"]

    role_ids = [
        r.id for r in db.query(Role).filter(Role.name.in_(target_roles)).all()
    ]
    if not role_ids:
        return 0

    recipients = (
        db.query(User)
        .filter(User.is_active == True, User.role_id.in_(role_ids))  # noqa: E712
        .all()
    )
    created = 0
    for u in recipients:
        if exclude_user_id is not None and u.id == exclude_user_id:
            continue
        db.add(
            Notification(
                user_id=u.id,
                title=title[:200],
                message=message,
                category=category,
                link=link,
                document_id=document_id,
                is_read=False,
            )
        )
        created += 1
    db.commit()
    return created


def _to_out(n: Notification) -> dict:
    return {
        "id": n.id,
        "title": n.title,
        "message": n.message,
        "category": n.category,
        "link": n.link,
        "document_id": n.document_id,
        "is_read": n.is_read,
        "created_at": n.created_at,
    }


@router.get("")
def list_notifications(
    limit: int = Query(default=25, ge=1, le=100),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    items: List[Notification] = (
        db.query(Notification)
        .filter(Notification.user_id == user.id)
        .order_by(Notification.created_at.desc(), Notification.id.desc())
        .limit(limit)
        .all()
    )
    unread_count = (
        db.query(Notification)
        .filter(Notification.user_id == user.id, Notification.is_read == False)  # noqa: E712
        .count()
    )
    return {
        "unread_count": unread_count,
        "items": [_to_out(n) for n in items],
    }


@router.post("/{notif_id}/read")
def mark_read(
    notif_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    n = (
        db.query(Notification)
        .filter(Notification.id == notif_id, Notification.user_id == user.id)
        .first()
    )
    if not n:
        raise HTTPException(status_code=404, detail="Notification not found.")
    n.is_read = True
    db.commit()
    return {"status": "ok", "id": n.id}


@router.post("/read-all")
def mark_all_read(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    updated = (
        db.query(Notification)
        .filter(Notification.user_id == user.id, Notification.is_read == False)  # noqa: E712
        .update({"is_read": True})
    )
    db.commit()
    return {"status": "ok", "updated": updated}
