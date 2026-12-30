"""Academics and Campus Resources router (with Admin CRUD & Bulk Timetable Upload)."""
import csv
import io
import json
import re
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import get_current_user, require_roles
from app.database.connection import get_db
from app.database.models import CampusResource, Course, Notification, Role, ScheduleItem, User
from app.schemas import CourseUpsertRequest, ResourceUpsertRequest, ScheduleUpsertRequest
from app.services.document_service import extract_pages, validate_and_save_upload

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


# ---------------- Admin CRUD: Courses ---------------- #
@router.post("/courses", status_code=status.HTTP_201_CREATED)
def create_course(
    payload: CourseUpsertRequest,
    _admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    code = payload.code.strip().upper()
    if db.query(Course).filter(Course.code == code).first():
        raise HTTPException(status_code=409, detail=f"Course code '{code}' already exists.")
    c = Course(
        code=code,
        name=payload.name.strip(),
        instructor=payload.instructor.strip(),
        credits=payload.credits,
        department=payload.department.strip(),
        semester=payload.semester.strip(),
        attendance_pct=payload.attendance_pct,
        description=payload.description.strip(),
    )
    db.add(c)
    db.commit()
    db.refresh(c)
    return {
        "id": c.id, "code": c.code, "name": c.name, "instructor": c.instructor,
        "credits": c.credits, "department": c.department, "semester": c.semester,
        "attendance_pct": c.attendance_pct, "description": c.description,
    }


@router.put("/courses/{course_id}")
def update_course(
    course_id: int,
    payload: CourseUpsertRequest,
    _admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    c = db.query(Course).filter(Course.id == course_id).first()
    if not c:
        raise HTTPException(status_code=404, detail="Course not found.")
    new_code = payload.code.strip().upper()
    if new_code != c.code and db.query(Course).filter(Course.code == new_code).first():
        raise HTTPException(status_code=409, detail=f"Course code '{new_code}' already exists.")
    c.code = new_code
    c.name = payload.name.strip()
    c.instructor = payload.instructor.strip()
    c.credits = payload.credits
    c.department = payload.department.strip()
    c.semester = payload.semester.strip()
    c.attendance_pct = payload.attendance_pct
    c.description = payload.description.strip()
    db.commit()
    db.refresh(c)
    return {
        "id": c.id, "code": c.code, "name": c.name, "instructor": c.instructor,
        "credits": c.credits, "department": c.department, "semester": c.semester,
        "attendance_pct": c.attendance_pct, "description": c.description,
    }


@router.delete("/courses/{course_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_course(
    course_id: int,
    _admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    c = db.query(Course).filter(Course.id == course_id).first()
    if not c:
        raise HTTPException(status_code=404, detail="Course not found.")
    db.delete(c)
    db.commit()
    return None


# ---------------- Admin CRUD: Schedule Items ---------------- #
@router.post("/schedule", status_code=status.HTTP_201_CREATED)
def create_schedule_item(
    payload: ScheduleUpsertRequest,
    _admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    s = ScheduleItem(
        kind=payload.kind,
        course_code=(payload.course_code or "").strip().upper() or None,
        title=payload.title.strip(),
        day_or_date=payload.day_or_date.strip(),
        time_range=payload.time_range.strip(),
        location=payload.location.strip(),
        status=(payload.status or "").strip() or None,
    )
    db.add(s)
    db.commit()
    db.refresh(s)
    return _serialize_schedule([s])[0]


@router.put("/schedule/{item_id}")
def update_schedule_item(
    item_id: int,
    payload: ScheduleUpsertRequest,
    _admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    s = db.query(ScheduleItem).filter(ScheduleItem.id == item_id).first()
    if not s:
        raise HTTPException(status_code=404, detail="Schedule item not found.")
    s.kind = payload.kind
    s.course_code = (payload.course_code or "").strip().upper() or None
    s.title = payload.title.strip()
    s.day_or_date = payload.day_or_date.strip()
    s.time_range = payload.time_range.strip()
    s.location = payload.location.strip()
    s.status = (payload.status or "").strip() or None
    db.commit()
    db.refresh(s)
    return _serialize_schedule([s])[0]


@router.delete("/schedule/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_schedule_item(
    item_id: int,
    _admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    s = db.query(ScheduleItem).filter(ScheduleItem.id == item_id).first()
    if not s:
        raise HTTPException(status_code=404, detail="Schedule item not found.")
    db.delete(s)
    db.commit()
    return None


# ---------------- Admin CRUD: Campus Resources ---------------- #
@router.post("/resources", status_code=status.HTTP_201_CREATED)
def create_resource(
    payload: ResourceUpsertRequest,
    _admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    name = payload.name.strip()
    if db.query(CampusResource).filter(CampusResource.name == name).first():
        raise HTTPException(status_code=409, detail=f"Resource '{name}' already exists.")
    r = CampusResource(
        name=name,
        category=payload.category.strip().lower(),
        hours=payload.hours.strip(),
        summary=payload.summary.strip(),
        details=payload.details.strip(),
        contact=payload.contact.strip(),
        icon=payload.icon.strip() or "departments",
    )
    db.add(r)
    db.commit()
    db.refresh(r)
    return {
        "id": r.id, "name": r.name, "category": r.category, "hours": r.hours,
        "summary": r.summary, "details": r.details, "contact": r.contact, "icon": r.icon,
    }


@router.put("/resources/{res_id}")
def update_resource(
    res_id: int,
    payload: ResourceUpsertRequest,
    _admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    r = db.query(CampusResource).filter(CampusResource.id == res_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Campus resource not found.")
    r.name = payload.name.strip()
    r.category = payload.category.strip().lower()
    r.hours = payload.hours.strip()
    r.summary = payload.summary.strip()
    r.details = payload.details.strip()
    r.contact = payload.contact.strip()
    r.icon = payload.icon.strip() or r.icon
    db.commit()
    db.refresh(r)
    return {
        "id": r.id, "name": r.name, "category": r.category, "hours": r.hours,
        "summary": r.summary, "details": r.details, "contact": r.contact, "icon": r.icon,
    }


@router.delete("/resources/{res_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_resource(
    res_id: int,
    _admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    r = db.query(CampusResource).filter(CampusResource.id == res_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Campus resource not found.")
    db.delete(r)
    db.commit()
    return None


# ---------------- Admin Bulk Timetable Upload (CSV / PDF / DOCX / TXT) ---------------- #
_DAY_NAMES = {
    "mon": "Monday", "monday": "Monday",
    "tue": "Tuesday", "tues": "Tuesday", "tuesday": "Tuesday",
    "wed": "Wednesday", "wednesday": "Wednesday",
    "thu": "Thursday", "thur": "Thursday", "thurs": "Thursday", "thursday": "Thursday",
    "fri": "Friday", "friday": "Friday",
    "sat": "Saturday", "saturday": "Saturday",
    "sun": "Sunday", "sunday": "Sunday",
}


def _norm_day(raw: str) -> str:
    k = re.sub(r"[^a-z]", "", (raw or "").strip().lower())
    return _DAY_NAMES.get(k, (raw or "Monday").strip().title())


def _parse_csv_timetable(raw_bytes: bytes) -> list[dict]:
    text = raw_bytes.decode("utf-8-sig", errors="ignore")
    reader = csv.DictReader(io.StringIO(text))
    items = []
    for row in reader:
        norm = {(k or "").strip().lower().replace(" ", "_"): (v or "").strip() for k, v in row.items()}
        title = norm.get("title") or norm.get("subject") or norm.get("course_name") or norm.get("name") or ""
        day = norm.get("day_or_date") or norm.get("day") or norm.get("weekday") or ""
        time_r = norm.get("time_range") or norm.get("time") or norm.get("slot") or norm.get("timing") or ""
        code = norm.get("course_code") or norm.get("code") or ""
        loc = norm.get("location") or norm.get("room") or norm.get("hall") or norm.get("venue") or ""
        if not title and not code:
            continue
        items.append({
            "course_code": code.upper() or None,
            "title": title or code.upper(),
            "day_or_date": _norm_day(day),
            "time_range": time_r,
            "location": loc,
        })
    return items


def _parse_text_timetable_with_ai(raw_text: str) -> list[dict]:
    # Try Gemini structured JSON extraction first
    if settings.resolved_llm_provider == "gemini" and raw_text.strip():
        try:
            from google import genai
            from google.genai import types

            client = genai.Client(api_key=settings.GEMINI_API_KEY)
            prompt = (
                "Extract every weekly class timetable entry from the text below.\n"
                "Return ONLY a JSON array of objects with keys: "
                "course_code (string or null), title (string), day_or_date (Monday..Saturday), "
                "time_range (string e.g. '10:30 AM – 11:45 AM'), location (string).\n\n"
                f"Text:\n{raw_text[:12000]}"
            )
            resp = client.models.generate_content(
                model=settings.GEMINI_MODEL,
                contents=prompt,
                config=types.GenerateContentConfig(
                    temperature=0.1,
                    response_mime_type="application/json",
                ),
            )
            if resp.text:
                parsed = json.loads(resp.text)
                if isinstance(parsed, list):
                    out = []
                    for it in parsed:
                        if not isinstance(it, dict):
                            continue
                        title = str(it.get("title") or "").strip()
                        if not title:
                            continue
                        out.append({
                            "course_code": str(it["course_code"]).strip().upper() if it.get("course_code") else None,
                            "title": title,
                            "day_or_date": _norm_day(str(it.get("day_or_date") or "Monday")),
                            "time_range": str(it.get("time_range") or "").strip(),
                            "location": str(it.get("location") or "").strip(),
                        })
                    if out:
                        return out
        except Exception:
            pass

    # Deterministic pipe/comma/line fallback
    out = []
    for ln in raw_text.splitlines():
        clean = ln.strip()
        if not clean or clean.startswith("| ---") or clean.lower().startswith(("day", "course_code", "code,")):
            continue
        parts = [p.strip() for p in (clean.strip("|").split("|") if "|" in clean else clean.split(","))]
        if len(parts) >= 3:
            day_match = next((p for p in parts if re.sub(r"[^a-z]", "", p.lower()) in _DAY_NAMES), parts[0])
            code_match = next((p for p in parts if re.match(r"^[A-Z]{2,4}-?\d{3}$", p.upper())), "")
            time_match = next((p for p in parts if re.search(r"\d{1,2}:\d{2}", p)), "")
            rest = [p for p in parts if p not in (day_match, code_match, time_match) and p]
            title = rest[0] if rest else (code_match or "Class")
            loc = rest[1] if len(rest) > 1 else ""
            out.append({
                "course_code": code_match.upper() or None,
                "title": title,
                "day_or_date": _norm_day(day_match),
                "time_range": time_match,
                "location": loc,
            })
    return out


@router.post("/timetable/upload")
async def upload_timetable(
    file: UploadFile = File(...),
    replace_existing: bool = Form(default=True),
    admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    """Upload a weekly timetable from CSV, PDF, DOCX, or TXT and notify students & faculty."""
    filename = file.filename or "timetable.csv"
    ext = Path(filename).suffix.lower()
    if ext not in (".csv", ".pdf", ".docx", ".txt"):
        raise HTTPException(
            status_code=400,
            detail="Unsupported format. Upload a CSV, PDF, DOCX, or TXT timetable file.",
        )

    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Uploaded timetable file is empty.")

    if ext == ".csv":
        parsed_items = _parse_csv_timetable(raw_bytes)
    else:
        # Save temporarily to reuse extract_pages
        tmp_path = settings.upload_path / f"_tmp_tt_{admin.id}{ext}"
        try:
            tmp_path.write_bytes(raw_bytes)
            pages = extract_pages(tmp_path)
            raw_text = "\n".join(t for _, t in pages)
            parsed_items = _parse_text_timetable_with_ai(raw_text)
        finally:
            if tmp_path.exists():
                tmp_path.unlink(missing_ok=True)

    if not parsed_items:
        raise HTTPException(
            status_code=400,
            detail=(
                "No class entries could be parsed from this file. For CSV, use columns: "
                "course_code,title,day,time_range,location"
            ),
        )

    if replace_existing:
        db.query(ScheduleItem).filter(ScheduleItem.kind == "class").delete()

    created = []
    for item in parsed_items:
        s = ScheduleItem(
            kind="class",
            course_code=item["course_code"],
            title=item["title"],
            day_or_date=item["day_or_date"],
            time_range=item["time_range"],
            location=item["location"],
        )
        db.add(s)
        created.append(s)
    db.flush()

    # Notify active students & faculty that the timetable was updated
    role_ids = [r.id for r in db.query(Role).filter(Role.name.in_(["student", "faculty"])).all()]
    if role_ids:
        recipients = (
            db.query(User)
            .filter(User.is_active == True, User.role_id.in_(role_ids))  # noqa: E712
            .all()
        )
        for u in recipients:
            db.add(
                Notification(
                    user_id=u.id,
                    title="Weekly Timetable Updated",
                    message=(
                        f"{admin.full_name} {'replaced' if replace_existing else 'added'} "
                        f"{len(created)} class(es) in the official weekly timetable."
                    ),
                    category="system",
                    link="/academics#timetable",
                )
            )

    db.commit()
    return {
        "status": "ok",
        "count": len(created),
        "replaced": replace_existing,
        "items": _serialize_schedule(created),
    }
