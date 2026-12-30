"""Comprehensive automated tests for CampusGPT FastAPI backend & RAG pipeline."""
import io
import os
import sys
import tempfile
from pathlib import Path

# Point tests at an isolated temporary SQLite DB, upload dir, and vector dir
_TMP = tempfile.mkdtemp(prefix="campusgpt_test_")
os.environ["DATABASE_URL"] = f"sqlite:///{Path(_TMP) / 'test.db'}"
os.environ["UPLOAD_DIR"] = str(Path(_TMP) / "documents")
os.environ["CHROMA_PERSIST_DIR"] = str(Path(_TMP) / "chroma_db")
os.environ["LLM_PROVIDER"] = "local"
os.environ["EMBEDDING_PROVIDER"] = "local"
os.environ["SEED_DEMO_DATA"] = "true"

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def _login(client: TestClient, email: str, password: str) -> str:
    r = client.post("/api/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, r.text
    return r.json()["access_token"]


def test_health(client: TestClient):
    r = client.get("/api/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok"
    assert body["vector_backend"] in {"chromadb", "local_numpy_persistent"}


def test_auth_flow_and_oauth2(client: TestClient):
    # Invalid password rejected
    bad = client.post("/api/auth/login", json={"email": "dakshin@university.edu", "password": "wrong"})
    assert bad.status_code == 401

    # Register new student
    reg = client.post(
        "/api/auth/register",
        json={
            "email": "test.student@university.edu",
            "password": "Password@123",
            "full_name": "Test Student",
            "role": "student",
            "department": "Physics",
        },
    )
    assert reg.status_code == 201, reg.text
    token = reg.json()["access_token"]
    assert reg.json()["user"]["role"] == "student"

    # Duplicate email rejected
    dup = client.post(
        "/api/auth/register",
        json={
            "email": "test.student@university.edu",
            "password": "Password@123",
            "full_name": "Dup Student",
            "role": "student",
        },
    )
    assert dup.status_code == 409

    # /me with JWT
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["email"] == "test.student@university.edu"

    # OAuth2 form endpoint (Swagger)
    form = client.post(
        "/api/auth/token",
        data={"username": "dakshin@university.edu", "password": "Student@123"},
    )
    assert form.status_code == 200
    assert form.json()["token_type"] == "bearer"


def test_rbac_protection_and_vector_permissions(client: TestClient):
    student_tok = _login(client, "dakshin@university.edu", "Student@123")
    admin_tok = _login(client, "a.mercer@university.edu", "Admin@123")
    sh = {"Authorization": f"Bearer {student_tok}"}
    ah = {"Authorization": f"Bearer {admin_tok}"}

    # Student blocked from admin endpoints
    assert client.get("/api/admin/overview", headers=sh).status_code == 403
    assert client.get("/api/admin/users", headers=sh).status_code == 403
    assert client.get("/api/analytics/summary", headers=sh).status_code == 403
    assert client.post(
        "/api/documents/upload",
        headers=sh,
        files={"file": ("note.txt", b"hello world", "text/plain")},
    ).status_code == 403

    # Student cannot see admin-only seeded document in list
    s_docs = client.get("/api/documents", headers=sh).json()
    assert not any(d["filename"] == "Admin_Governance_Internal.txt" for d in s_docs)

    # Admin CAN see it
    a_docs = client.get("/api/documents", headers=ah).json()
    assert any(d["filename"] == "Admin_Governance_Internal.txt" for d in a_docs)

    # Student RAG query MUST NOT retrieve confidential admin extension 8899
    c_student = client.post("/api/chat/conversations", headers=sh, json={"title": "RBAC check"}).json()
    s_ans = client.post(
        f"/api/chat/conversations/{c_student['id']}/messages",
        headers=sh,
        json={"content": "What is the confidential incident escalation hotline extension 8899?"},
    ).json()["assistant_message"]
    assert "8899" not in s_ans["content"]
    assert not any(cit["document_name"] == "Admin_Governance_Internal.txt" for cit in s_ans["citations"])

    # Admin RAG query CAN retrieve Admin_Governance_Internal.txt
    c_admin = client.post("/api/chat/conversations", headers=ah, json={"title": "Admin check"}).json()
    a_ans = client.post(
        f"/api/chat/conversations/{c_admin['id']}/messages",
        headers=ah,
        json={"content": "What is the confidential incident escalation hotline extension?"},
    ).json()["assistant_message"]
    assert "8899" in a_ans["content"]
    assert any(cit["document_name"] == "Admin_Governance_Internal.txt" for cit in a_ans["citations"])


def test_rag_chat_citations_unanswered_and_feedback(client: TestClient):
    tok = _login(client, "dakshin@university.edu", "Student@123")
    headers = {"Authorization": f"Bearer {tok}"}

    conv = client.post("/api/chat/conversations", headers=headers, json={"title": "Library Check"}).json()

    # Grounded answer with citation
    r = client.post(
        f"/api/chat/conversations/{conv['id']}/messages",
        headers=headers,
        json={"content": "What are the library opening hours?"},
    )
    assert r.status_code == 200
    msg = r.json()["assistant_message"]
    assert msg["answered"] is True
    assert "7:00 AM" in msg["content"] or "11:00 PM" in msg["content"]
    assert any("Campus_Library_Handbook" in c["document_name"] for c in msg["citations"])

    # Unrelated question -> honestly reports insufficient info
    r_miss = client.post(
        f"/api/chat/conversations/{conv['id']}/messages",
        headers=headers,
        json={"content": "zxqvbnm quantum banana spaceship price"},
    )
    miss = r_miss.json()["assistant_message"]
    assert miss["answered"] is False
    assert "does not contain sufficient information" in miss["content"].lower()

    # Feedback & regenerate
    fb = client.post(f"/api/chat/messages/{msg['id']}/feedback", headers=headers, json={"rating": "up"})
    assert fb.status_code == 200
    regen = client.post(f"/api/chat/messages/{msg['id']}/regenerate", headers=headers)
    assert regen.status_code == 200
    assert regen.json()["citations"]


def test_document_upload_lifecycle_and_validation(client: TestClient):
    admin_tok = _login(client, "a.mercer@university.edu", "Admin@123")
    headers = {"Authorization": f"Bearer {admin_tok}"}

    # Reject disallowed extension
    bad = client.post(
        "/api/documents/upload",
        headers=headers,
        files={"file": ("malware.exe", b"MZ...", "application/octet-stream")},
    )
    assert bad.status_code == 400

    # Upload real TXT handbook
    txt_body = b"Robotics Lab Workshop opens for Spring registration on March 10, 2027 at Innovation Hub Room 302."
    up = client.post(
        "/api/documents/upload",
        headers=headers,
        files={"file": ("Robotics_Workshop_2027.txt", txt_body, "text/plain")},
        data={"title": "Robotics Workshop 2027", "department": "Robotics", "category": "campus", "access_level": "public"},
    )
    assert up.status_code == 201, up.text
    doc = up.json()
    assert doc["status"] == "indexed"
    assert doc["chunk_count"] >= 1

    # Preview & download work
    prev = client.get(f"/api/documents/{doc['id']}/content", headers=headers)
    assert prev.status_code == 200
    assert "March 10, 2027" in prev.json()["content"]

    dl = client.get(f"/api/documents/{doc['id']}/download", headers=headers)
    assert dl.status_code == 200
    assert b"Innovation Hub Room 302" in dl.content

    # Newly indexed doc is immediately searchable via RAG
    conv = client.post("/api/chat/conversations", headers=headers, json={"title": "Robotics"}).json()
    ans = client.post(
        f"/api/chat/conversations/{conv['id']}/messages",
        headers=headers,
        json={"content": "When does the Robotics Lab Workshop registration open?"},
    ).json()["assistant_message"]
    assert "March 10, 2027" in ans["content"]

    # Re-index & delete
    ri = client.post(f"/api/documents/{doc['id']}/reindex", headers=headers)
    assert ri.status_code == 200
    assert ri.json()["status"] == "indexed"

    delete_r = client.delete(f"/api/documents/{doc['id']}", headers=headers)
    assert delete_r.status_code == 204


def test_announcements_academics_and_analytics(client: TestClient):
    admin_tok = _login(client, "a.mercer@university.edu", "Admin@123")
    headers = {"Authorization": f"Bearer {admin_tok}"}

    assert len(client.get("/api/academics/courses").json()) == 4
    assert len(client.get("/api/academics/exams").json()) == 4
    assert len(client.get("/api/academics/resources").json()) == 9

    # Notices pinned with important first; events soonest first
    notices = client.get("/api/announcements?is_event=false&limit=3").json()
    assert len(notices) == 3
    assert notices[0]["priority"] == "important"
    events = client.get("/api/announcements?is_event=true").json()
    assert [e["event_date"] for e in events[:3]] == ["JAN 08", "JAN 15", "FEB 18"]

    # Admin cannot downgrade own role
    me = client.get("/api/auth/me", headers=headers).json()
    self_downgrade = client.patch(f"/api/admin/users/{me['id']}/role", headers=headers, json={"role": "student"})
    assert self_downgrade.status_code == 400

    created = client.post(
        "/api/announcements",
        headers=headers,
        json={"title": "Test Notice", "body": "Body text", "category": "university", "priority": "normal"},
    )
    assert created.status_code == 201
    ann_id = created.json()["id"]
    assert client.delete(f"/api/announcements/{ann_id}", headers=headers).status_code == 204

    ov = client.get("/api/admin/overview", headers=headers).json()
    assert ov["total_queries"] >= 1
    summary = client.get("/api/analytics/summary", headers=headers).json()
    assert summary["total_questions_30d"] >= 1
    assert len(summary["trends"]) == 7
    assert any("quantum banana" in u["question"].lower() for u in summary["unanswered"])


def test_notifications_on_upload_and_rbac_scoping(client: TestClient):
    student_tok = _login(client, "dakshin@university.edu", "Student@123")
    faculty_tok = _login(client, "e.vance@university.edu", "Faculty@123")
    admin_tok = _login(client, "a.mercer@university.edu", "Admin@123")
    sh = {"Authorization": f"Bearer {student_tok}"}
    fh = {"Authorization": f"Bearer {faculty_tok}"}
    ah = {"Authorization": f"Bearer {admin_tok}"}

    # 1. Public doc upload notifies BOTH students and faculty
    up = client.post(
        "/api/documents/upload",
        headers=ah,
        files={"file": ("AI_ML_Syllabus_2027.txt", b"AI and Machine Learning syllabus covers supervised learning and neural networks.", "text/plain")},
        data={"title": "AI ML Syllabus 2027", "department": "Computer Science", "category": "academic", "access_level": "public"},
    )
    assert up.status_code == 201
    doc_id = up.json()["id"]

    s_notif = client.get("/api/notifications", headers=sh).json()
    f_notif = client.get("/api/notifications", headers=fh).json()
    assert s_notif["unread_count"] >= 1
    assert f_notif["unread_count"] >= 1
    assert any("AI ML Syllabus 2027" in n["title"] for n in s_notif["items"])
    assert any("AI ML Syllabus 2027" in n["title"] for n in f_notif["items"])

    # 2. Faculty-only doc notifies faculty ONLY (NOT students!)
    up_fac = client.post(
        "/api/documents/upload",
        headers=ah,
        files={"file": ("Faculty_Exam_Rubric.txt", b"Faculty grading rubric: 40% midterm, 60% final.", "text/plain")},
        data={"title": "Faculty Exam Rubric", "department": "Examination Cell", "category": "exam", "access_level": "faculty"},
    )
    assert up_fac.status_code == 201
    fac_doc_id = up_fac.json()["id"]

    s_after = client.get("/api/notifications", headers=sh).json()
    f_after = client.get("/api/notifications", headers=fh).json()
    assert not any("Faculty Exam Rubric" in n["title"] for n in s_after["items"])
    assert any("Faculty Exam Rubric" in n["title"] for n in f_after["items"])

    # 3. Mark one read + mark all read
    first_id = s_after["items"][0]["id"]
    assert client.post(f"/api/notifications/{first_id}/read", headers=sh).status_code == 200
    assert client.post("/api/notifications/read-all", headers=fh).status_code == 200
    assert client.get("/api/notifications", headers=fh).json()["unread_count"] == 0

    # Cleanup
    assert client.delete(f"/api/documents/{doc_id}", headers=ah).status_code == 204
    assert client.delete(f"/api/documents/{fac_doc_id}", headers=ah).status_code == 204


def test_ai_chat_subjects_faculty_greetings_and_live_db(client: TestClient):
    student_tok = _login(client, "dakshin@university.edu", "Student@123")
    faculty_tok = _login(client, "e.vance@university.edu", "Faculty@123")
    sh = {"Authorization": f"Bearer {student_tok}"}
    fh = {"Authorization": f"Bearer {faculty_tok}"}

    s_conv = client.post("/api/chat/conversations", headers=sh, json={"title": "Student Subject QA"}).json()["id"]
    f_conv = client.post("/api/chat/conversations", headers=fh, json={"title": "Faculty QA"}).json()["id"]

    # Greeting answered warmly (not marked unanswered)
    hi = client.post(f"/api/chat/conversations/{s_conv}/messages", headers=sh, json={"content": "vanakkam"}).json()["assistant_message"]
    assert hi["answered"] is True
    assert "CampusGPT" in hi["content"]

    # Live DB courses & instructors table
    courses = client.post(f"/api/chat/conversations/{s_conv}/messages", headers=sh, json={"content": "List all courses and instructors."}).json()["assistant_message"]
    assert courses["answered"] is True
    assert "CS-301" in courses["content"] and "CS-309" in courses["content"] and "Prof. Elena Vance" in courses["content"]

    # Subject concepts: CS-305 Deadlocks
    os_ans = client.post(f"/api/chat/conversations/{s_conv}/messages", headers=sh, json={"content": "Explain deadlocks in CS-305"}).json()["assistant_message"]
    assert os_ans["answered"] is True
    assert "Circular Wait" in os_ans["content"] or "Banker" in os_ans["content"]

    # Subject concepts: CS-301 Complexity
    dsa_ans = client.post(f"/api/chat/conversations/{s_conv}/messages", headers=sh, json={"content": "Show Big-O complexity table CS-301"}).json()["assistant_message"]
    assert dsa_ans["answered"] is True
    assert "O(log n)" in dsa_ans["content"]

    # Faculty handbook accessible to faculty, NOT students
    s_fac = client.post(f"/api/chat/conversations/{s_conv}/messages", headers=sh, json={"content": "What are the faculty leave requests rules 3 days in advance?"}).json()["assistant_message"]
    assert not any(c["document_name"] == "Faculty_Teaching_Guidelines.txt" for c in s_fac["citations"])

    f_fac = client.post(f"/api/chat/conversations/{f_conv}/messages", headers=fh, json={"content": "What are the faculty office hours and grading deadlines?"}).json()["assistant_message"]
    assert f_fac["answered"] is True
    assert any(c["document_name"] == "Faculty_Teaching_Guidelines.txt" for c in f_fac["citations"])

    # Faculty still CANNOT access Admin-only hotline 8899
    f_adm = client.post(f"/api/chat/conversations/{f_conv}/messages", headers=fh, json={"content": "confidential incident escalation hotline 8899"}).json()["assistant_message"]
    assert "8899" not in f_adm["content"]


def _make_text_png_bytes(text_line: str) -> bytes:
    """Create a crisp white PNG containing black printed text via Windows System.Drawing."""
    import subprocess
    out_path = Path(_TMP) / "ocr_sample.png"
    safe = text_line.replace("'", "''")
    ps = (
        "Add-Type -AssemblyName System.Drawing; "
        "$bmp = New-Object System.Drawing.Bitmap(900, 180); "
        "$g = [System.Drawing.Graphics]::FromImage($bmp); "
        "$g.Clear([System.Drawing.Color]::White); "
        "$font = New-Object System.Drawing.Font('Arial', 28, [System.Drawing.FontStyle]::Bold); "
        f"$g.DrawString('{safe}', $font, [System.Drawing.Brushes]::Black, 30, 60); "
        f"$bmp.Save('{str(out_path)}', [System.Drawing.Imaging.ImageFormat]::Png); "
        "$g.Dispose(); $bmp.Dispose();"
    )
    proc = subprocess.run(["powershell", "-NoProfile", "-Command", ps], capture_output=True, text=True)
    assert proc.returncode == 0, proc.stderr
    return out_path.read_bytes()


def test_faculty_attendance_and_student_tracker(client: TestClient):
    student_tok = _login(client, "dakshin@university.edu", "Student@123")
    faculty_tok = _login(client, "e.vance@university.edu", "Faculty@123")
    sh = {"Authorization": f"Bearer {student_tok}"}
    fh = {"Authorization": f"Bearer {faculty_tok}"}

    courses = client.get("/api/attendance/courses", headers=fh).json()
    assert len(courses) >= 4
    cs301 = next(c for c in courses if c["code"] == "CS-301")

    # Student blocked from faculty roster & marking
    assert client.get(f"/api/attendance/roster?course_id={cs301['id']}&date=2026-12-30", headers=sh).status_code == 403
    assert client.post(
        "/api/attendance/mark",
        headers=sh,
        json={"course_id": cs301["id"], "date": "2026-12-30", "records": []},
    ).status_code == 403

    # Faculty loads roster & marks Dakshin absent
    roster = client.get(f"/api/attendance/roster?course_id={cs301['id']}&date=2026-12-30", headers=fh)
    assert roster.status_code == 200
    students = roster.json()["students"]
    assert len(students) >= 4
    dakshin = next(s for s in students if s["email"] == "dakshin@university.edu")

    mark_res = client.post(
        "/api/attendance/mark",
        headers=fh,
        json={
            "course_id": cs301["id"],
            "date": "2026-12-30",
            "records": [{"student_id": dakshin["student_id"], "status": "absent", "note": "Medical checkup"}],
        },
    )
    assert mark_res.status_code == 200
    assert mark_res.json()["saved"] == 1

    # Student sees updated live attendance + absent notification
    my_att = client.get("/api/attendance/my", headers=sh)
    assert my_att.status_code == 200
    body = my_att.json()
    assert body["total_classes"] >= 1
    assert any(r["date"] == "2026-12-30" and r["status"] == "absent" for r in body["recent"])
    notifs = client.get("/api/notifications", headers=sh).json()["items"]
    assert any("CS-301" in n["title"] for n in notifs)


def test_student_tasks_crud(client: TestClient):
    sh = {"Authorization": f"Bearer {_login(client, 'dakshin@university.edu', 'Student@123')}"}
    created = client.post(
        "/api/tasks",
        headers=sh,
        json={"title": "Prepare OS Lab Viva", "course_code": "CS-305", "due_date": "2027-01-10", "priority": "high"},
    )
    assert created.status_code == 201
    tid = created.json()["id"]

    toggled = client.patch(f"/api/tasks/{tid}", headers=sh, json={"completed": True})
    assert toggled.status_code == 200 and toggled.json()["completed"] is True

    listing = client.get("/api/tasks", headers=sh).json()
    assert any(t["id"] == tid for t in listing)

    assert client.delete(f"/api/tasks/{tid}", headers=sh).status_code == 204


def test_study_studio_notes_quiz_flashcards(client: TestClient):
    sh = {"Authorization": f"Bearer {_login(client, 'dakshin@university.edu', 'Student@123')}"}
    fh = {"Authorization": f"Bearer {_login(client, 'e.vance@university.edu', 'Faculty@123')}"}

    docs = client.get("/api/documents", headers=sh).json()
    os_doc = next(d for d in docs if "OS" in d["title"] or "CS_305" in d["filename"])

    # Deep researched student notes
    notes = client.post(
        "/api/study/generate",
        headers=sh,
        json={"document_id": os_doc["id"], "mode": "notes", "audience": "student"},
    )
    assert notes.status_code == 201
    assert "Overview" in notes.json()["content_md"]
    assert "Revision Checklist" in notes.json()["content_md"]

    # Interactive quiz
    quiz = client.post(
        "/api/study/generate",
        headers=sh,
        json={"document_id": os_doc["id"], "mode": "quiz", "audience": "student"},
    )
    assert quiz.status_code == 201
    assert len(quiz.json()["structured"]) >= 3

    # Flashcards for faculty
    fc = client.post(
        "/api/study/generate",
        headers=fh,
        json={"document_id": os_doc["id"], "mode": "flashcards", "audience": "faculty"},
    )
    assert fc.status_code == 201
    assert len(fc.json()["structured"]) >= 3


def test_image_ocr_analysis_and_sse_streaming(client: TestClient):
    sh = {"Authorization": f"Bearer {_login(client, 'dakshin@university.edu', 'Student@123')}"}
    fh = {"Authorization": f"Bearer {_login(client, 'e.vance@university.edu', 'Faculty@123')}"}

    png_bytes = _make_text_png_bytes("Deadlock: Circular Wait Process")

    # Student Study Studio photo upload & OCR analysis
    study_img = client.post(
        "/api/study/analyze-image",
        headers=sh,
        files={"file": ("os_slide.png", png_bytes, "image/png")},
        data={"prompt": "Give clear exam notes", "audience": "student"},
    )
    assert study_img.status_code == 201, study_img.text
    s_body = study_img.json()
    assert s_body["image_url"].startswith("/api/chat/attachments/")
    assert s_body["ocr_line_count"] >= 1
    assert "Deadlock" in s_body["content_md"] or "Circular" in s_body["content_md"]

    # Faculty AI Chat photo upload & analysis
    f_conv = client.post("/api/chat/conversations", headers=fh, json={"title": "Faculty Photo QA"}).json()["id"]
    chat_img = client.post(
        f"/api/chat/conversations/{f_conv}/messages/image",
        headers=fh,
        files={"file": ("lecture_board.png", png_bytes, "image/png")},
        data={"prompt": "Analyze for lecture notes"},
    )
    assert chat_img.status_code == 200, chat_img.text
    asst = chat_img.json()["assistant_message"]
    assert "Faculty Lecture" in asst["content"]

    # Attachment is servable
    att_url = chat_img.json()["user_message"]["attachment_url"]
    assert client.get(att_url).status_code == 200

    # SSE streaming endpoint emits meta -> delta -> done
    s_conv = client.post("/api/chat/conversations", headers=sh, json={"title": "SSE QA"}).json()["id"]
    with client.stream(
        "POST",
        f"/api/chat/conversations/{s_conv}/messages/stream",
        headers=sh,
        json={"content": "What are the library opening hours?"},
    ) as resp:
        assert resp.status_code == 200
        raw_stream = "".join(resp.iter_text())
    assert '"type": "meta"' in raw_stream
    assert '"type": "delta"' in raw_stream
    assert '"type": "done"' in raw_stream
    assert "7:00 AM" in raw_stream


def test_admin_academics_crud_profile_and_global_search(client: TestClient):
    sh = {"Authorization": f"Bearer {_login(client, 'dakshin@university.edu', 'Student@123')}"}
    ah = {"Authorization": f"Bearer {_login(client, 'a.mercer@university.edu', 'Admin@123')}"}

    # Student blocked from admin academics CRUD
    assert client.post(
        "/api/academics/courses",
        headers=sh,
        json={"code": "IT-499", "name": "Blocked", "instructor": "X", "credits": 3},
    ).status_code == 403

    # Admin creates, updates, deletes a course
    c = client.post(
        "/api/academics/courses",
        headers=ah,
        json={"code": "IT-499", "name": "Cloud Computing", "instructor": "Dr. Naveen", "credits": 4, "department": "Information Technology"},
    )
    assert c.status_code == 201
    cid = c.json()["id"]
    upd = client.put(
        f"/api/academics/courses/{cid}",
        headers=ah,
        json={"code": "IT-499", "name": "Cloud & Edge Computing", "instructor": "Dr. Naveen", "credits": 4, "department": "Information Technology"},
    )
    assert upd.status_code == 200 and upd.json()["name"] == "Cloud & Edge Computing"
    assert client.get("/api/search?q=Edge", headers=sh).json()["results"]
    assert client.delete(f"/api/academics/courses/{cid}", headers=ah).status_code == 204

    # Profile update & password change (then revert cleanly)
    prof = client.patch("/api/auth/profile", headers=sh, json={"full_name": "Dakshin", "department": "B.Tech IT", "semester": "Semester 5"})
    assert prof.status_code == 200 and prof.json()["department"] == "B.Tech IT"
    pw = client.post("/api/auth/change-password", headers=sh, json={"current_password": "Student@123", "new_password": "NewPassword@456"})
    assert pw.status_code == 200
    assert client.post("/api/auth/change-password", headers=sh, json={"current_password": "NewPassword@456", "new_password": "Student@123"}).status_code == 200


def test_admin_timetable_upload_and_rbac(client: TestClient):
    sh = {"Authorization": f"Bearer {_login(client, 'dakshin@university.edu', 'Student@123')}"}
    ah = {"Authorization": f"Bearer {_login(client, 'a.mercer@university.edu', 'Admin@123')}"}

    csv_data = (
        "course_code,title,day,time_range,location\n"
        "IT-401,Cloud Architecture,Monday,09:00 AM - 10:00 AM,IT Lab 1\n"
        "IT-402,Cyber Security,Wednesday,11:00 AM - 12:00 PM,Hall C\n"
    ).encode("utf-8")

    # Student blocked
    assert client.post(
        "/api/academics/timetable/upload",
        headers=sh,
        files={"file": ("tt.csv", csv_data, "text/csv")},
        data={"replace_existing": "true"},
    ).status_code == 403

    # Admin uploads & replaces weekly timetable
    up = client.post(
        "/api/academics/timetable/upload",
        headers=ah,
        files={"file": ("tt.csv", csv_data, "text/csv")},
        data={"replace_existing": "true"},
    )
    assert up.status_code == 200, up.text
    assert up.json()["count"] == 2

    tt = client.get("/api/academics/timetable").json()
    assert len(tt) == 2
    assert any(c["course_code"] == "IT-401" for c in tt)

    # Students received timetable notification
    notifs = client.get("/api/notifications", headers=sh).json()["items"]
    assert any("Timetable Updated" in n["title"] for n in notifs)
