"""Attendance management router (Faculty/Admin marking for all subjects + Student tracker)."""
import math
import re
import secrets
import string
from collections import defaultdict
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.security import get_current_user, require_roles
from app.database.connection import get_db
from app.database.models import AttendanceQrSession, AttendanceRecord, Course, Notification, Role, User
from app.schemas import AttendanceBulkMarkRequest


class QrStartRequest(BaseModel):
    course_id: int
    date: str
    ttl_seconds: int = 90


class QrCheckInRequest(BaseModel):
    code: str

router = APIRouter(prefix="/api/attendance", tags=["Attendance"])

_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def _compute_stats(present: int, late: int, excused: int, total: int) -> dict:
    # Late & excused count as attended for university 75% eligibility (present + late + excused)
    attended = present + late + excused
    pct = round((attended / total) * 100.0, 1) if total > 0 else 100.0
    # Safe skips while staying >= 75%: floor(attended / 0.75 - total)
    safe_skips = max(0, math.floor(attended / 0.75 - total)) if total > 0 else 0
    # Consecutive classes needed to reach >= 75%: ceil((0.75*total - attended) / 0.25)
    needed = max(0, math.ceil((0.75 * total - attended) / 0.25)) if pct < 75.0 else 0
    return {
        "attended": attended,
        "present": present,
        "late": late,
        "excused": excused,
        "absent": max(0, total - attended),
        "total": total,
        "pct": pct,
        "eligible": pct >= 75.0,
        "safe_skips": safe_skips,
        "classes_needed_for_75": needed,
    }


@router.get("/courses")
def list_attendance_courses(
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    courses = db.query(Course).order_by(Course.code.asc()).all()
    return [
        {
            "id": c.id,
            "code": c.code,
            "name": c.name,
            "instructor": c.instructor,
            "department": c.department,
            "semester": c.semester,
            "credits": c.credits,
        }
        for c in courses
    ]


@router.get("/roster")
def get_course_roster(
    course_id: int = Query(...),
    date: str = Query(...),
    _user: User = Depends(require_roles("faculty", "admin")),
    db: Session = Depends(get_db),
):
    if not _DATE_RE.match(date):
        raise HTTPException(status_code=400, detail="Date must use YYYY-MM-DD format.")
    course = db.query(Course).filter(Course.id == course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Course not found.")

    students = (
        db.query(User)
        .join(Role, User.role_id == Role.id)
        .filter(Role.name == "student", User.is_active == True)  # noqa: E712
        .order_by(User.full_name.asc())
        .all()
    )

    existing_today = {
        r.student_id: r
        for r in db.query(AttendanceRecord)
        .filter(AttendanceRecord.course_id == course_id, AttendanceRecord.date == date)
        .all()
    }

    # Aggregate overall stats per student for this course
    all_recs = db.query(AttendanceRecord).filter(AttendanceRecord.course_id == course_id).all()
    by_student: dict[int, dict[str, int]] = defaultdict(lambda: {"present": 0, "late": 0, "excused": 0, "total": 0})
    for r in all_recs:
        by_student[r.student_id]["total"] += 1
        if r.status in ("present", "late", "excused"):
            by_student[r.student_id][r.status] += 1

    roster = []
    for stu in students:
        rec = existing_today.get(stu.id)
        agg = by_student[stu.id]
        stats = _compute_stats(agg["present"], agg["late"], agg["excused"], agg["total"])
        roster.append(
            {
                "student_id": stu.id,
                "full_name": stu.full_name,
                "email": stu.email,
                "department": stu.department,
                "semester": stu.semester,
                "status": rec.status if rec else "present",
                "note": rec.note if rec else "",
                "already_saved": rec is not None,
                "overall": stats,
            }
        )

    return {
        "course": {"id": course.id, "code": course.code, "name": course.name, "instructor": course.instructor},
        "date": date,
        "saved_count": len(existing_today),
        "students": roster,
    }


@router.post("/mark")
def mark_attendance(
    payload: AttendanceBulkMarkRequest,
    user: User = Depends(require_roles("faculty", "admin")),
    db: Session = Depends(get_db),
):
    if not _DATE_RE.match(payload.date):
        raise HTTPException(status_code=400, detail="Date must use YYYY-MM-DD format.")
    course = db.query(Course).filter(Course.id == payload.course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Course not found.")

    saved = 0
    absent_ids: list[int] = []
    now = datetime.now(timezone.utc)

    for entry in payload.records:
        stu = db.query(User).filter(User.id == entry.student_id).first()
        if not stu:
            continue
        existing = (
            db.query(AttendanceRecord)
            .filter(
                AttendanceRecord.student_id == entry.student_id,
                AttendanceRecord.course_id == payload.course_id,
                AttendanceRecord.date == payload.date,
            )
            .first()
        )
        if existing:
            prev_status = existing.status
            existing.status = entry.status
            existing.note = (entry.note or "").strip() or None
            existing.marked_by_id = user.id
            existing.updated_at = now
            if entry.status == "absent" and prev_status != "absent":
                absent_ids.append(entry.student_id)
        else:
            db.add(
                AttendanceRecord(
                    student_id=entry.student_id,
                    course_id=payload.course_id,
                    date=payload.date,
                    status=entry.status,
                    note=(entry.note or "").strip() or None,
                    marked_by_id=user.id,
                    updated_at=now,
                )
            )
            if entry.status == "absent":
                absent_ids.append(entry.student_id)
        saved += 1

    db.flush()

    # Notify students marked absent
    for sid in set(absent_ids):
        db.add(
            Notification(
                user_id=sid,
                title=f"Attendance Alert: {course.code}",
                message=f"You were marked absent for {course.code} ({course.name}) on {payload.date} by {user.full_name}.",
                category="system",
                link="/attendance",
            )
        )

    # Recompute average attendance on the Course record so dashboards stay synced
    all_course_recs = db.query(AttendanceRecord).filter(AttendanceRecord.course_id == course.id).all()
    if all_course_recs:
        att_cnt = sum(1 for r in all_course_recs if r.status in ("present", "late", "excused"))
        course.attendance_pct = round((att_cnt / len(all_course_recs)) * 100.0, 1)

    db.commit()
    return {"status": "ok", "saved": saved, "course_code": course.code, "date": payload.date}


@router.get("/history")
def attendance_history(
    course_id: int | None = Query(default=None),
    _user: User = Depends(require_roles("faculty", "admin")),
    db: Session = Depends(get_db),
):
    q = db.query(AttendanceRecord)
    if course_id:
        q = q.filter(AttendanceRecord.course_id == course_id)
    recs = q.order_by(AttendanceRecord.date.desc()).all()
    courses_map = {c.id: c for c in db.query(Course).all()}

    grouped: dict[tuple[int, str], dict] = {}
    for r in recs:
        key = (r.course_id, r.date)
        c = courses_map.get(r.course_id)
        if key not in grouped:
            grouped[key] = {
                "course_id": r.course_id,
                "course_code": c.code if c else f"#{r.course_id}",
                "course_name": c.name if c else "Course",
                "date": r.date,
                "present": 0,
                "absent": 0,
                "late": 0,
                "excused": 0,
                "total": 0,
            }
        grouped[key][r.status] = grouped[key].get(r.status, 0) + 1
        grouped[key]["total"] += 1

    sessions = sorted(grouped.values(), key=lambda x: (x["date"], x["course_code"]), reverse=True)
    return sessions[:40]


@router.get("/my")
def my_attendance(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    courses = db.query(Course).order_by(Course.code.asc()).all()
    recs = (
        db.query(AttendanceRecord)
        .filter(AttendanceRecord.student_id == user.id)
        .order_by(AttendanceRecord.date.desc())
        .all()
    )

    by_course: dict[int, dict[str, int]] = defaultdict(lambda: {"present": 0, "late": 0, "excused": 0, "total": 0})
    for r in recs:
        by_course[r.course_id]["total"] += 1
        if r.status in ("present", "late", "excused"):
            by_course[r.course_id][r.status] += 1

    subjects = []
    tot_att = 0
    tot_cls = 0
    for c in courses:
        agg = by_course[c.id]
        stats = _compute_stats(agg["present"], agg["late"], agg["excused"], agg["total"])
        tot_att += stats["attended"]
        tot_cls += stats["total"]
        subjects.append(
            {
                "course_id": c.id,
                "code": c.code,
                "name": c.name,
                "instructor": c.instructor,
                "credits": c.credits,
                **stats,
            }
        )

    course_map = {c.id: c for c in courses}
    recent = [
        {
            "id": r.id,
            "date": r.date,
            "course_code": course_map[r.course_id].code if r.course_id in course_map else "",
            "course_name": course_map[r.course_id].name if r.course_id in course_map else "",
            "status": r.status,
            "note": r.note,
        }
        for r in recs[:25]
    ]

    overall_pct = round((tot_att / tot_cls) * 100.0, 1) if tot_cls > 0 else 100.0
    return {
        "overall_pct": overall_pct,
        "total_attended": tot_att,
        "total_classes": tot_cls,
        "subjects": subjects,
        "recent": recent,
    }


# ---------------- QR Live Class Attendance Check-In ---------------- #
def _gen_code() -> str:
    alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    return "".join(secrets.choice(alphabet) for _ in range(6))


@router.post("/qr/start")
def start_qr_session(
    payload: QrStartRequest,
    user: User = Depends(require_roles("faculty", "admin")),
    db: Session = Depends(get_db),
):
    if not _DATE_RE.match(payload.date):
        raise HTTPException(status_code=400, detail="Date must use YYYY-MM-DD format.")
    course = db.query(Course).filter(Course.id == payload.course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Course not found.")

    # Close prior active sessions for this course/date
    db.query(AttendanceQrSession).filter(
        AttendanceQrSession.course_id == payload.course_id,
        AttendanceQrSession.date == payload.date,
        AttendanceQrSession.is_active == True,  # noqa: E712
    ).update({"is_active": False})

    code = _gen_code()
    while db.query(AttendanceQrSession).filter(AttendanceQrSession.code == code).first():
        code = _gen_code()

    ttl = max(30, min(600, payload.ttl_seconds))
    now = datetime.now(timezone.utc)
    expires = now + timedelta(seconds=ttl)
    sess = AttendanceQrSession(
        course_id=course.id,
        date=payload.date,
        code=code,
        created_by_id=user.id,
        is_active=True,
        expires_at=expires,
    )
    db.add(sess)
    db.commit()
    db.refresh(sess)

    return {
        "session_id": sess.id,
        "course_id": course.id,
        "course_code": course.code,
        "course_name": course.name,
        "date": sess.date,
        "code": sess.code,
        "expires_at": expires.isoformat(),
        "seconds_left": ttl,
        "checked_in": [],
    }


@router.get("/qr/active")
def get_active_qr_session(
    course_id: int = Query(...),
    _user: User = Depends(require_roles("faculty", "admin")),
    db: Session = Depends(get_db),
):
    sess = (
        db.query(AttendanceQrSession)
        .filter(AttendanceQrSession.course_id == course_id, AttendanceQrSession.is_active == True)  # noqa: E712
        .order_by(AttendanceQrSession.created_at.desc())
        .first()
    )
    if not sess:
        return {"active": False}

    now = datetime.now(timezone.utc)
    exp = sess.expires_at if sess.expires_at.tzinfo else sess.expires_at.replace(tzinfo=timezone.utc)
    left = int((exp - now).total_seconds())
    if left <= 0:
        sess.is_active = False
        db.commit()
        return {"active": False}

    checked = (
        db.query(AttendanceRecord)
        .filter(
            AttendanceRecord.course_id == sess.course_id,
            AttendanceRecord.date == sess.date,
            AttendanceRecord.note == f"QR Check-in ({sess.code})",
        )
        .all()
    )
    stu_map = {u.id: u.full_name for u in db.query(User).filter(User.id.in_([c.student_id for c in checked] or [-1])).all()}
    return {
        "active": True,
        "session_id": sess.id,
        "course_id": sess.course_id,
        "course_code": sess.course.code if sess.course else "",
        "course_name": sess.course.name if sess.course else "",
        "date": sess.date,
        "code": sess.code,
        "expires_at": exp.isoformat(),
        "seconds_left": left,
        "checked_in": [stu_map.get(c.student_id, f"Student #{c.student_id}") for c in checked],
    }


@router.post("/qr/stop/{session_id}")
def stop_qr_session(
    session_id: int,
    _user: User = Depends(require_roles("faculty", "admin")),
    db: Session = Depends(get_db),
):
    sess = db.query(AttendanceQrSession).filter(AttendanceQrSession.id == session_id).first()
    if sess:
        sess.is_active = False
        db.commit()
    return {"status": "stopped"}


@router.post("/qr/checkin")
def qr_student_checkin(
    payload: QrCheckInRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    code = payload.code.strip().upper()
    if len(code) != 6:
        raise HTTPException(status_code=400, detail="Enter the exact 6-character class attendance code.")
    sess = (
        db.query(AttendanceQrSession)
        .filter(AttendanceQrSession.code == code, AttendanceQrSession.is_active == True)  # noqa: E712
        .first()
    )
    if not sess:
        raise HTTPException(status_code=404, detail="Invalid or expired class QR code.")

    now = datetime.now(timezone.utc)
    exp = sess.expires_at if sess.expires_at.tzinfo else sess.expires_at.replace(tzinfo=timezone.utc)
    if now > exp:
        sess.is_active = False
        db.commit()
        raise HTTPException(status_code=410, detail="This class QR code has expired. Ask faculty for a new code.")

    existing = (
        db.query(AttendanceRecord)
        .filter(
            AttendanceRecord.student_id == user.id,
            AttendanceRecord.course_id == sess.course_id,
            AttendanceRecord.date == sess.date,
        )
        .first()
    )
    if existing:
        existing.status = "present"
        existing.note = f"QR Check-in ({sess.code})"
        existing.updated_at = now
    else:
        db.add(
            AttendanceRecord(
                student_id=user.id,
                course_id=sess.course_id,
                date=sess.date,
                status="present",
                note=f"QR Check-in ({sess.code})",
                marked_by_id=sess.created_by_id,
                updated_at=now,
            )
        )
    db.flush()

    course = db.query(Course).filter(Course.id == sess.course_id).first()
    if course:
        all_recs = db.query(AttendanceRecord).filter(AttendanceRecord.course_id == course.id).all()
        if all_recs:
            att_cnt = sum(1 for r in all_recs if r.status in ("present", "late", "excused"))
            course.attendance_pct = round((att_cnt / len(all_recs)) * 100.0, 1)

    db.commit()
    return {
        "status": "present",
        "course_code": course.code if course else "",
        "course_name": course.name if course else "",
        "date": sess.date,
        "message": f"Checked in! Marked Present for {course.code if course else 'class'} ({sess.date}).",
    }
