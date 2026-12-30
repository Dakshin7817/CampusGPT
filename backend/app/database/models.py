"""SQLAlchemy ORM models for CampusGPT (12 tables with indexes and relationships)."""
from datetime import datetime, timezone

from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from app.database.connection import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Role(Base):
    __tablename__ = "roles"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(32), unique=True, nullable=False, index=True)
    description = Column(String(255), default="")

    users = relationship("User", back_populates="role")


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, nullable=False, index=True)
    full_name = Column(String(150), nullable=False)
    password_hash = Column(String(255), nullable=False)
    role_id = Column(Integer, ForeignKey("roles.id"), nullable=False)
    department = Column(String(120), nullable=True, default="Computer Science")
    semester = Column(String(60), nullable=True, default="Semester 5")
    avatar_url = Column(String(500), nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)

    role = relationship("Role", back_populates="users")
    conversations = relationship("Conversation", back_populates="user", cascade="all, delete-orphan")


class Conversation(Base):
    __tablename__ = "conversations"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(200), nullable=False, default="New conversation")
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False)

    user = relationship("User", back_populates="conversations")
    messages = relationship(
        "ChatMessage",
        back_populates="conversation",
        cascade="all, delete-orphan",
        order_by="ChatMessage.created_at",
    )


class ChatMessage(Base):
    __tablename__ = "chat_messages"

    id = Column(Integer, primary_key=True, index=True)
    conversation_id = Column(
        Integer, ForeignKey("conversations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    role = Column(String(20), nullable=False)  # user | assistant
    content = Column(Text, nullable=False)
    citations_json = Column(Text, default="[]", nullable=False)
    follow_ups_json = Column(Text, default="[]", nullable=False)
    category = Column(String(64), nullable=True, index=True)
    answered = Column(Boolean, default=True, nullable=False)
    retrieval_ms = Column(Integer, nullable=True)
    provider_used = Column(String(64), nullable=True)
    feedback = Column(String(16), nullable=True)  # up | down | None
    attachment_url = Column(String(500), nullable=True)
    attachment_name = Column(String(255), nullable=True)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)

    conversation = relationship("Conversation", back_populates="messages")


class Document(Base):
    __tablename__ = "documents"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255), nullable=False)
    filename = Column(String(255), nullable=False, index=True)
    file_path = Column(String(500), nullable=False)
    mime_type = Column(String(120), nullable=False, default="text/plain")
    file_size = Column(Integer, nullable=False, default=0)
    department = Column(String(120), nullable=False, default="General", index=True)
    category = Column(String(64), nullable=False, default="academic", index=True)
    access_level = Column(String(32), nullable=False, default="student", index=True)  # public|student|faculty|admin
    status = Column(String(32), nullable=False, default="uploaded", index=True)  # uploaded|processing|indexed|failed
    error_message = Column(Text, nullable=True)
    chunk_count = Column(Integer, default=0, nullable=False)
    uploaded_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False)

    uploaded_by = relationship("User")
    chunks = relationship("DocumentChunk", back_populates="document", cascade="all, delete-orphan")


class DocumentChunk(Base):
    __tablename__ = "document_chunks"

    id = Column(Integer, primary_key=True, index=True)
    document_id = Column(Integer, ForeignKey("documents.id", ondelete="CASCADE"), nullable=False, index=True)
    chunk_index = Column(Integer, nullable=False)
    page_number = Column(Integer, nullable=True)
    content_preview = Column(Text, nullable=False)
    token_estimate = Column(Integer, nullable=False, default=0)

    document = relationship("Document", back_populates="chunks")


class Announcement(Base):
    __tablename__ = "announcements"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255), nullable=False)
    body = Column(Text, nullable=False)
    category = Column(String(64), nullable=False, default="university", index=True)  # exam|department|university|event
    is_event = Column(Boolean, default=False, nullable=False, index=True)
    event_date = Column(String(64), nullable=True)
    location = Column(String(160), nullable=True)
    priority = Column(String(32), default="normal", nullable=False)  # normal|important
    created_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)


class Course(Base):
    __tablename__ = "courses"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(32), unique=True, nullable=False, index=True)
    name = Column(String(180), nullable=False)
    instructor = Column(String(120), nullable=False)
    credits = Column(Integer, default=3, nullable=False)
    department = Column(String(120), nullable=False, default="Computer Science")
    semester = Column(String(60), nullable=False, default="Semester 5")
    attendance_pct = Column(Float, default=90.0, nullable=False)
    description = Column(String(255), default="")


class ScheduleItem(Base):
    __tablename__ = "schedule_items"

    id = Column(Integer, primary_key=True, index=True)
    kind = Column(String(32), nullable=False, index=True)  # class|exam|deadline|calendar
    course_code = Column(String(32), nullable=True)
    title = Column(String(200), nullable=False)
    day_or_date = Column(String(80), nullable=False)
    time_range = Column(String(80), default="")
    location = Column(String(160), default="")
    status = Column(String(40), nullable=True)


class CampusResource(Base):
    __tablename__ = "campus_resources"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), unique=True, nullable=False)
    category = Column(String(64), nullable=False, index=True)
    hours = Column(String(80), nullable=False)
    summary = Column(String(255), nullable=False)
    details = Column(Text, nullable=False)
    contact = Column(String(160), default="")
    icon = Column(String(40), default="departments")


class UserFeedback(Base):
    __tablename__ = "user_feedback"

    id = Column(Integer, primary_key=True, index=True)
    message_id = Column(Integer, ForeignKey("chat_messages.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    rating = Column(String(16), nullable=False)  # up | down
    comment = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)

    user = relationship("User")
    message = relationship("ChatMessage")


class UsageLog(Base):
    __tablename__ = "usage_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    event_type = Column(String(40), nullable=False, default="chat_query", index=True)
    category = Column(String(64), nullable=False, default="general", index=True)
    query_text = Column(Text, nullable=True)
    answered = Column(Boolean, default=True, nullable=False, index=True)
    latency_ms = Column(Integer, nullable=True)
    doc_hits = Column(Integer, default=0, nullable=False)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False, index=True)


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(200), nullable=False)
    message = Column(Text, nullable=False)
    category = Column(String(40), nullable=False, default="document")  # document | announcement | system
    link = Column(String(200), nullable=False, default="/documents")
    document_id = Column(Integer, ForeignKey("documents.id", ondelete="SET NULL"), nullable=True)
    is_read = Column(Boolean, default=False, nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False, index=True)

    user = relationship("User")


class AttendanceRecord(Base):
    __tablename__ = "attendance_records"
    __table_args__ = (
        UniqueConstraint("student_id", "course_id", "date", name="uq_attendance_student_course_date"),
    )

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    course_id = Column(Integer, ForeignKey("courses.id", ondelete="CASCADE"), nullable=False, index=True)
    date = Column(String(16), nullable=False, index=True)  # YYYY-MM-DD
    status = Column(String(20), nullable=False, default="present")  # present | absent | late | excused
    marked_by_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    note = Column(String(255), nullable=True)
    updated_at = Column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False)

    student = relationship("User", foreign_keys=[student_id])
    course = relationship("Course", foreign_keys=[course_id])
    marked_by = relationship("User", foreign_keys=[marked_by_id])


class StudentTask(Base):
    __tablename__ = "student_tasks"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(220), nullable=False)
    course_code = Column(String(32), nullable=True)
    due_date = Column(String(32), nullable=True)  # YYYY-MM-DD
    priority = Column(String(20), nullable=False, default="medium")  # low | medium | high
    completed = Column(Boolean, default=False, nullable=False, index=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False)

    user = relationship("User")


class StudyNote(Base):
    __tablename__ = "study_notes"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(255), nullable=False)
    source_type = Column(String(32), nullable=False, default="topic")  # document | topic | image
    document_id = Column(Integer, ForeignKey("documents.id", ondelete="SET NULL"), nullable=True)
    mode = Column(String(32), nullable=False, default="notes")  # notes | quiz | flashcards | summary
    audience = Column(String(20), nullable=False, default="student")  # student | faculty
    content_md = Column(Text, nullable=False, default="")
    structured_json = Column(Text, nullable=False, default="[]")
    image_url = Column(String(500), nullable=True)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)

    user = relationship("User")
    document = relationship("Document")


class AttendanceQrSession(Base):
    __tablename__ = "attendance_qr_sessions"

    id = Column(Integer, primary_key=True, index=True)
    course_id = Column(Integer, ForeignKey("courses.id", ondelete="CASCADE"), nullable=False, index=True)
    date = Column(String(16), nullable=False, index=True)
    code = Column(String(12), unique=True, nullable=False, index=True)
    created_by_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    is_active = Column(Boolean, default=True, nullable=False, index=True)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)

    course = relationship("Course")
    created_by = relationship("User")
