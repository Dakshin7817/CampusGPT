"""Announcements & Campus Events router (public read, admin CRUD)."""
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.security import require_roles
from app.database.connection import get_db
from app.database.models import Announcement, User
from app.routers.notifications import notify_users_for_access_level
from app.schemas import AnnouncementCreate, AnnouncementOut

router = APIRouter(prefix="/api/announcements", tags=["Announcements & Events"])


def _to_out(a: Announcement) -> AnnouncementOut:
    return AnnouncementOut(
        id=a.id,
        title=a.title,
        body=a.body,
        category=a.category,
        is_event=a.is_event,
        event_date=a.event_date,
        location=a.location,
        priority=a.priority,
        created_at=a.created_at,
    )


@router.get("", response_model=List[AnnouncementOut])
def list_announcements(
    category: Optional[str] = Query(default=None),
    is_event: Optional[bool] = Query(default=None),
    limit: int = Query(default=100, ge=1, le=200),
    db: Session = Depends(get_db),
):
    q = db.query(Announcement)
    if category and category != "all":
        q = q.filter(Announcement.category == category)
    if is_event is not None:
        q = q.filter(Announcement.is_event == is_event)
    items = q.order_by(Announcement.created_at.desc()).all()

    def _sort_key(a: Announcement):
        if a.is_event:
            # Parse month/day labels like "JAN 08", "FEB 18" so soonest events come first
            months = {
                "JAN": 1, "FEB": 2, "MAR": 3, "APR": 4, "MAY": 5, "JUN": 6,
                "JUL": 7, "AUG": 8, "SEP": 9, "OCT": 10, "NOV": 11, "DEC": 12,
            }
            parts = (a.event_date or "").upper().split()
            m = months.get(parts[0][:3], 99) if parts else 99
            try:
                d = int(parts[1]) if len(parts) > 1 else 99
            except ValueError:
                d = 99
            return (1, m, d, a.id)
        # Notices: pin 'important' first, then newest first
        prio = 0 if a.priority == "important" else 1
        return (0, prio, -(a.id or 0), 0)

    items.sort(key=_sort_key)
    return [_to_out(a) for a in items[:limit]]


@router.post("", response_model=AnnouncementOut, status_code=status.HTTP_201_CREATED)
def create_announcement(
    payload: AnnouncementCreate,
    admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    item = Announcement(
        title=payload.title.strip(),
        body=payload.body.strip(),
        category=payload.category,
        is_event=payload.is_event or payload.category == "event",
        event_date=payload.event_date,
        location=payload.location,
        priority=payload.priority,
        created_by_id=admin.id,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    notify_users_for_access_level(
        db=db,
        access_level="public",
        title=(
            f"New Event: {item.title}"
            if item.is_event
            else f"New Announcement: {item.title}"
        ),
        message=item.body[:220],
        category="announcement",
        link="/announcements#events" if item.is_event else "/announcements",
        exclude_user_id=admin.id,
    )
    return _to_out(item)


@router.delete("/{ann_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_announcement(
    ann_id: int,
    _admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    item = db.query(Announcement).filter(Announcement.id == ann_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Announcement not found.")
    db.delete(item)
    db.commit()
    return None
