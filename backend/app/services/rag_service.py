"""LangChain-based RAG orchestration: chunking, indexing, RBAC retrieval, and cited answers."""
import re
import time
from pathlib import Path
from typing import Dict, List, Optional, Tuple

from sqlalchemy.orm import Session

try:
    from langchain_text_splitters import RecursiveCharacterTextSplitter  # type: ignore
except Exception:
    RecursiveCharacterTextSplitter = None  # type: ignore


def _recursive_split(text: str, chunk_size: int, chunk_overlap: int) -> List[str]:
    """Use LangChain RecursiveCharacterTextSplitter when available, else identical pure-Python splitter."""
    if RecursiveCharacterTextSplitter is not None:
        splitter = RecursiveCharacterTextSplitter(
            chunk_size=chunk_size,
            chunk_overlap=chunk_overlap,
            separators=["\n\n", "\n", ". ", " ", ""],
        )
        return splitter.split_text(text)

    if len(text) <= chunk_size:
        return [text] if text.strip() else []

    separators = ["\n\n", "\n", ". ", " "]
    pieces: List[str] = [text]
    for sep in separators:
        next_pieces: List[str] = []
        for p in pieces:
            if len(p) <= chunk_size:
                next_pieces.append(p)
                continue
            parts = p.split(sep)
            buf = ""
            for part in parts:
                candidate = (buf + sep + part) if buf else part
                if len(candidate) <= chunk_size:
                    buf = candidate
                else:
                    if buf:
                        next_pieces.append(buf)
                    buf = part
            if buf:
                next_pieces.append(buf)
        pieces = next_pieces

    chunks: List[str] = []
    step = max(1, chunk_size - chunk_overlap)
    for p in pieces:
        if len(p) <= chunk_size:
            if p.strip():
                chunks.append(p.strip())
        else:
            for i in range(0, len(p), step):
                seg = p[i : i + chunk_size].strip()
                if seg:
                    chunks.append(seg)
    return chunks

from app.core.config import settings
from app.core.security import allowed_access_levels_for_role
from app.database.models import (
    Announcement,
    CampusResource,
    Course,
    Document,
    DocumentChunk,
    ScheduleItem,
)
from app.services.document_service import extract_pages
from app.services.embedding_service import embed_query, embed_texts
from app.services.llm_service import generate_grounded_answer
from app.services.vector_service import RetrievedChunk, vector_store

_CATEGORY_KEYWORDS = {
    "exams": ["exam", "midterm", "final", "hall", "seat", "timetable", "schedule", "test"],
    "library": ["library", "book", "reading", "borrow", "quiet", "pod"],
    "attendance": ["attendance", "policy", "exemption", "medical", "rule", "regulation", "credit"],
    "hostel": ["hostel", "dorm", "residence", "curfew", "warden", "mess", "cafeteria", "dining", "food", "canteen"],
    "admissions": ["admission", "apply", "enrollment", "eligibility", "tuition", "scholarship", "financial"],
    "events": ["event", "hackathon", "symposium", "fair", "colloquium", "workshop", "club"],
    "transport": ["bus", "shuttle", "transport", "route", "parking"],
    "subjects": [
        "dsa", "data structure", "algorithm", "bfs", "dfs", "dijkstra", "heap", "tree", "hash",
        "complexity", "dynamic programming", "operating system", "deadlock", "paging", "mutex",
        "semaphore", "thread", "process", "scheduling", "bayes", "probability", "distribution",
        "hypothesis", "sdlc", "agile", "scrum", "solid", "testing", "git", "cs-301", "cs-305",
        "cs-309", "ma-204", "cs301", "cs305", "cs309", "ma204",
    ],
    "faculty": ["faculty", "professor", "prof", "teacher", "instructor", "office hour", "leave", "grading deadline", "teaches"],
    "grading": ["grade", "grading", "cgpa", "gpa", "marks", "passing", "placement", "internship", "career"],
    "it_helpdesk": ["wifi", "wi-fi", "internet", "password", "helpdesk", "sports", "gym", "counseling"],
}

_FOLLOW_UPS = {
    "exams": ["What documents do I need for exam halls?", "Show my class timetable."],
    "library": ["Are reading rooms open 24/7 during exams?", "What are the hostel curfew timings?"],
    "attendance": ["How do I apply for medical attendance exemption?", "What is the CGPA grading scale?"],
    "hostel": ["What are the campus shuttle timings?", "What are the cafeteria hours?"],
    "admissions": ["What scholarships are available?", "What are the placement eligibility rules?"],
    "events": ["Where is the Winter Hackathon held?", "When is the Spring Career Fair?"],
    "transport": ["What are the hostel facilities?", "What are the library opening hours?"],
    "subjects": ["Explain deadlocks in CS-305.", "Show the Big-O complexity table from CS-301."],
    "faculty": ["What are the grading submission deadlines?", "List all courses and instructors."],
    "grading": ["What is the merit scholarship eligibility?", "When is the Spring Career Fair?"],
    "it_helpdesk": ["What is the student Wi-Fi network name?", "Where is Student Support located?"],
    "general": ["List all courses and instructors.", "What are the library opening hours?"],
}

_GREETING_PATTERN = re.compile(
    r"^\s*(hi+|hello+|hey+|vanakkam|namaste|good\s+(morning|afternoon|evening)|yo|sup|howdy|how\s+are\s+you|eppadi\s+irukka|epdi\s+iruka|what'?s\s+up)\b[\s!.,?]*$",
    re.I,
)
_THANKS_PATTERN = re.compile(r"^\s*(thanks?|thank\s+you|thx|nandri|ok\s+thanks?|super|nice|great|awesome|cool|good\s+job)\b[\s!.,?]*$", re.I)
_BYE_PATTERN = re.compile(r"^\s*(bye+|goodbye|see\s+you|cya)\b[\s!.,?]*$", re.I)
_HELP_PATTERN = re.compile(
    r"\b(who\s+are\s+you|what\s+is\s+your\s+name|what\s+can\s+you\s+do|help\s+me|how\s+to\s+use|capabilities|who\s+made\s+you)\b",
    re.I,
)


def classify_question(question: str) -> str:
    lower = question.lower()
    for cat, kws in _CATEGORY_KEYWORDS.items():
        if any(k in lower for k in kws):
            return cat
    return "general"


def index_document(db: Session, doc: Document) -> int:
    """Extract, chunk via LangChain, embed, and upsert into vector store."""
    doc.status = "processing"
    doc.error_message = None
    db.commit()

    try:
        file_path = Path(doc.file_path)
        pages = extract_pages(file_path)
        if not pages:
            raise ValueError("No readable text could be extracted from this document.")

        ids: List[str] = []
        texts: List[str] = []
        metadatas: List[Dict] = []

        # Clear old SQL chunk metadata
        db.query(DocumentChunk).filter(DocumentChunk.document_id == doc.id).delete()

        chunk_idx = 0
        for page_num, page_text in pages:
            for chunk_text in _recursive_split(
                page_text, settings.RAG_CHUNK_SIZE, settings.RAG_CHUNK_OVERLAP
            ):
                cleaned = chunk_text.strip()
                if not cleaned:
                    continue
                ids.append(f"doc_{doc.id}_chunk_{chunk_idx}")
                texts.append(cleaned)
                metadatas.append(
                    {
                        "document_id": doc.id,
                        "document_name": doc.filename,
                        "title": doc.title,
                        "page_number": int(page_num),
                        "department": doc.department,
                        "category": doc.category,
                        "access_level": doc.access_level,
                    }
                )
                db.add(
                    DocumentChunk(
                        document_id=doc.id,
                        chunk_index=chunk_idx,
                        page_number=int(page_num),
                        content_preview=cleaned[:400],
                        token_estimate=max(1, len(cleaned) // 4),
                    )
                )
                chunk_idx += 1

        if not texts:
            raise ValueError("Document produced zero searchable text chunks.")

        # Embed chunk with document title context so multi-chunk study guides stay searchable by subject/code
        embed_inputs = [f"{doc.title} {doc.department} {t}" for t in texts]
        embeddings, _ = embed_texts(embed_inputs)
        vector_store.upsert_chunks(
            document_id=doc.id,
            ids=ids,
            texts=texts,
            embeddings=embeddings,
            metadatas=metadatas,
        )

        doc.status = "indexed"
        doc.chunk_count = len(texts)
        doc.error_message = None
        db.commit()
        return len(texts)

    except Exception as exc:
        doc.status = "failed"
        doc.error_message = str(exc)[:500]
        doc.chunk_count = 0
        db.commit()
        raise


def _build_greeting_reply(user_role: str, user_name: Optional[str]) -> Dict:
    first = (user_name or "").split(" ")[0]
    hi_name = f", **{first}**" if first else ""
    if user_role == "faculty":
        content = (
            f"Hello{hi_name}! I am **CampusGPT**, your university AI assistant for faculty and students.\n\n"
            "I can help you with:\n"
            "- **Faculty guidelines & office hours** (teaching policies, grading deadlines, leave requests)\n"
            "- **Courses & schedules** (enrolled subjects, timetables, exam halls, deadlines)\n"
            "- **Subject study guides** (`CS-301`, `CS-305`, `MA-204`, `CS-309`)\n"
            "- **Uploaded documents, notices & campus resources** (library, Wi-Fi, hostel, transport, events)"
        )
        follow_ups = [
            "What are the faculty office hours and grading deadlines?",
            "List all courses and instructors.",
            "Show the examination timetable.",
        ]
    else:
        content = (
            f"Hello{hi_name}! I am **CampusGPT**, your university AI assistant.\n\n"
            "I can help you with:\n"
            "- **Academic schedules** (classes, exam halls, deadlines, attendance rules)\n"
            "- **Subject study guides** (`CS-301` DSA, `CS-305` OS, `MA-204` Probability, `CS-309` SE)\n"
            "- **Campus life** (library hours, hostel, shuttle routes, cafeteria, Wi-Fi, placements, scholarships)\n"
            "- **Official documents & announcements** uploaded by faculty and admins"
        )
        follow_ups = [
            "What are the library opening hours?",
            "List all courses and instructors.",
            "Explain deadlocks in CS-305.",
        ]
    return {
        "content": content,
        "citations": [],
        "follow_ups": follow_ups,
        "category": "general",
        "answered": True,
        "retrieval_ms": 1,
        "provider_used": "campusgpt-assistant",
        "doc_hits": 0,
    }


def _query_live_db_answer(
    db: Optional[Session],
    question: str,
    allowed_levels: List[str],
) -> Optional[str]:
    """Return accurate live SQL Markdown tables when the user asks about live portal records."""
    if db is None:
        return None
    q = question.lower()
    sections: List[str] = []

    if any(k in q for k in ("course", "subject", "instructor", "who teaches", "professor", "teacher", "attendance")):
        courses = db.query(Course).order_by(Course.code.asc()).all()
        if courses:
            lines = [
                "### Live Enrolled Courses & Instructors",
                "| Code | Subject | Instructor | Credits | Attendance |",
                "| --- | --- | --- | --- | --- |",
            ]
            for c in courses:
                lines.append(f"| `{c.code}` | {c.name} | {c.instructor} | {c.credits} | {c.attendance_pct:.0f}% |")
            sections.append("\n".join(lines))

    if any(k in q for k in ("class timetable", "weekly timetable", "today's class", "my classes", "class schedule", "next class")):
        items = db.query(ScheduleItem).filter(ScheduleItem.kind == "class").all()
        if items:
            lines = [
                "### Weekly Class Timetable",
                "| Day | Course | Time | Location |",
                "| --- | --- | --- | --- |",
            ]
            for s in items:
                code = f"`{s.course_code}` " if s.course_code else ""
                lines.append(f"| {s.day_or_date} | {code}{s.title} | {s.time_range} | {s.location} |")
            sections.append("\n".join(lines))

    if any(k in q for k in ("deadline", "assignment", "due")):
        items = db.query(ScheduleItem).filter(ScheduleItem.kind == "deadline").all()
        if items:
            lines = [
                "### Upcoming Assignment Deadlines",
                "| Course | Task | Due / Status | Location |",
                "| --- | --- | --- | --- |",
            ]
            for s in items:
                lines.append(f"| `{s.course_code or '-'}` | {s.title} | {s.status or s.day_or_date} ({s.day_or_date}) | {s.location} |")
            sections.append("\n".join(lines))

    if any(k in q for k in ("event", "upcoming event", "what events", "happening on campus")):
        evs = db.query(Announcement).filter(Announcement.is_event == True).all()  # noqa: E712
        if evs:
            lines = [
                "### Upcoming Campus Events",
                "| Date | Event | Location | Details |",
                "| --- | --- | --- | --- |",
            ]
            for e in evs:
                lines.append(f"| {e.event_date or 'TBD'} | {e.title} | {e.location or 'Campus'} | {e.body} |")
            sections.append("\n".join(lines))

    if any(k in q for k in ("announcement", "latest notice", "notices", "circular")):
        notices = db.query(Announcement).filter(Announcement.is_event == False).order_by(Announcement.id.desc()).limit(5).all()  # noqa: E712
        if notices:
            lines = ["### Latest Official Announcements"]
            for n in notices:
                tag = "**Important:** " if n.priority == "important" else ""
                lines.append(f"- {tag}**{n.title}** ({n.category}) — {n.body}")
            sections.append("\n".join(lines))

    if any(k in q for k in ("uploaded doc", "recent doc", "latest doc", "list doc", "what documents", "available doc")):
        docs = (
            db.query(Document)
            .filter(Document.access_level.in_(allowed_levels))
            .order_by(Document.created_at.desc())
            .limit(10)
            .all()
        )
        if docs:
            lines = [
                "### Available University Documents",
                "| Document | Department | Status |",
                "| --- | --- | --- |",
            ]
            for d in docs:
                lines.append(f"| `{d.filename}` | {d.department} | {d.status} |")
            sections.append("\n".join(lines))

    if any(k in q for k in ("campus resource", "campus hub", "all facilities")):
        hubs = db.query(CampusResource).order_by(CampusResource.id.asc()).all()
        if hubs:
            lines = [
                "### Campus Facilities Directory",
                "| Facility | Hours | Contact |",
                "| --- | --- | --- |",
            ]
            for h in hubs:
                lines.append(f"| {h.name} | {h.hours} | {h.contact} |")
            sections.append("\n".join(lines))

    return "\n\n".join(sections) if sections else None


def answer_question(
    question: str,
    user_role: str,
    history: List[Tuple[str, str]],
    db: Optional[Session] = None,
    user_name: Optional[str] = None,
) -> Dict:
    """Run conversational routing, live DB lookup, RBAC vector retrieval, and grounded answer generation."""
    t0 = time.perf_counter()
    clean_q = question.strip()

    # Fast, helpful conversational responses (not logged as unanswered)
    if _GREETING_PATTERN.match(clean_q) or _HELP_PATTERN.search(clean_q):
        return _build_greeting_reply(user_role, user_name)
    if _THANKS_PATTERN.match(clean_q):
        return {
            "content": "You're welcome! Let me know if you have any other questions about courses, subjects, exams, faculty guidelines, or campus facilities.",
            "citations": [],
            "follow_ups": _FOLLOW_UPS["faculty" if user_role == "faculty" else "general"],
            "category": "general",
            "answered": True,
            "retrieval_ms": 1,
            "provider_used": "campusgpt-assistant",
            "doc_hits": 0,
        }
    if _BYE_PATTERN.match(clean_q):
        return {
            "content": "Goodbye! Come back anytime you need schedules, study notes, or campus help.",
            "citations": [],
            "follow_ups": [],
            "category": "general",
            "answered": True,
            "retrieval_ms": 1,
            "provider_used": "campusgpt-assistant",
            "doc_hits": 0,
        }

    category = classify_question(clean_q)
    allowed_levels = allowed_access_levels_for_role(user_role)

    # Expand only genuine short follow-ups (pronouns/continuations), NOT standalone topic questions
    retrieval_query = clean_q
    words = clean_q.split()
    is_followup = len(words) <= 2 or bool(
        len(words) <= 5
        and re.search(r"\b(it|its|that|this|those|these|them|more|else|also|about|why|how so)\b", clean_q.lower())
    )
    if is_followup and history:
        last_user = next((txt for r, txt in reversed(history) if r == "user"), "")
        if last_user:
            retrieval_query = f"{last_user} {clean_q}"

    q_vec, emb_provider = embed_query(retrieval_query)
    raw_hits = vector_store.query(
        query_embedding=q_vec,
        allowed_access_levels=allowed_levels,
        top_k=settings.RAG_TOP_K,
    )

    min_score = settings.RAG_MIN_SCORE if emb_provider == "local" else 0.25
    strong_hits: List[RetrievedChunk] = [h for h in raw_hits if h.score >= min_score]
    live_db_md = _query_live_db_answer(db, clean_q, allowed_levels)

    answered = bool(strong_hits or live_db_md)

    if live_db_md and not strong_hits:
        answer_text = live_db_md
        provider_used = "campusgpt"
    elif live_db_md and strong_hits:
        rag_text, _llm_provider = generate_grounded_answer(clean_q, strong_hits, history)
        answer_text = f"{live_db_md}\n\n---\n\n{rag_text}"
        provider_used = "campusgpt"
    else:
        answer_text, provider_used = generate_grounded_answer(clean_q, strong_hits, history)

    retrieval_ms = int((time.perf_counter() - t0) * 1000)

    # Deduplicate citations by (document_id, page_number), keeping highest-scoring chunk
    seen_citations: set[tuple[int, int | None]] = set()
    citations = []
    for h in strong_hits:
        doc_id = int(h.metadata.get("document_id", 0))
        page_num = h.metadata.get("page_number")
        key = (doc_id, page_num)
        if key in seen_citations:
            continue
        seen_citations.add(key)
        raw_excerpt = h.content[:420].rstrip()
        if len(h.content) > 420:
            last_nl = raw_excerpt.rfind("\n")
            if last_nl > 120:
                raw_excerpt = raw_excerpt[:last_nl].rstrip()
        raw_excerpt = re.sub(r"(?:\r?\n)+\s*[-*]\s*$", "", raw_excerpt).strip()
        citations.append(
            {
                "document_id": doc_id,
                "document_name": str(h.metadata.get("document_name", "Document")),
                "page_number": page_num,
                "score": round(float(h.score), 3),
                "excerpt": raw_excerpt,
            }
        )

    return {
        "content": answer_text,
        "citations": citations,
        "follow_ups": _FOLLOW_UPS.get(category, _FOLLOW_UPS["general"]) if answered else [],
        "category": category,
        "answered": answered,
        "retrieval_ms": retrieval_ms,
        "provider_used": provider_used,
        "doc_hits": len(strong_hits),
    }
