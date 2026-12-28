"""Academics and Campus Resources router."""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.database.connection import get_db
from app.database.models import CampusResource, Course, ScheduleItem, User

router = APIRouter(prefix="/api/academics", tags=["Academics & Resources"])


@router.get("/overview")
def academic_overview(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    courses = db.query(Course).all()
    total_credits = sum(c.credits for c in courses)
    avg_att = (sum(c.attendance_pct for c in courses) / len(courses)) if courses else 0.0
    return {
        "department": user.department or "Computer Science",
        "semester": user.semester or "Semester 5",
        "total_credits": total_credits,
        "course_count": len(courses),
        "avg_attendance_pct": round(avg_att, 1),
    }


@router.get("/courses")
def list_courses(db: Session = Depends(get_db)):
    return [
        {
            "id": c.id,
            "code": c.code,
            "name": c.name,
            "instructor": c.instructor,
            "credits": c.credits,
            "department": c.department,
            "semester": c.semester,
            "attendance_pct": c.attendance_pct,
            "description": c.description,
        }
        for c in db.query(Course).order_by(Course.code.asc()).all()
    ]


def _serialize_schedule(items):
    return [
        {
            "id": s.id,
            "kind": s.kind,
            "course_code": s.course_code,
            "title": s.title,
            "day_or_date": s.day_or_date,
            "time_range": s.time_range,
            "location": s.location,
            "status": s.status,
        }
        for s in items
    ]


@router.get("/timetable")
def get_timetable(db: Session = Depends(get_db)):
    return _serialize_schedule(db.query(ScheduleItem).filter(ScheduleItem.kind == "class").all())


@router.get("/exams")
def get_exams(db: Session = Depends(get_db)):
    return _serialize_schedule(db.query(ScheduleItem).filter(ScheduleItem.kind == "exam").all())


@router.get("/deadlines")
def get_deadlines(db: Session = Depends(get_db)):
    return _serialize_schedule(db.query(ScheduleItem).filter(ScheduleItem.kind == "deadline").all())


@router.get("/calendar")
def get_calendar(db: Session = Depends(get_db)):
    return _serialize_schedule(db.query(ScheduleItem).filter(ScheduleItem.kind == "calendar").all())


@router.get("/resources")
def get_resources(db: Session = Depends(get_db)):
    return [
        {
            "id": r.id,
            "name": r.name,
            "category": r.category,
            "hours": r.hours,
            "summary": r.summary,
            "details": r.details,
            "contact": r.contact,
            "icon": r.icon,
        }
        for r in db.query(CampusResource).order_by(CampusResource.id.asc()).all()
    ]
