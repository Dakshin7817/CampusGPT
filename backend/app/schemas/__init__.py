"""Pydantic v2 request and response schemas."""
from datetime import datetime
from typing import List, Literal, Optional
from pydantic import BaseModel, Field


UserRoleStr = Literal["student", "faculty", "admin"]
AccessLevelStr = Literal["public", "student", "faculty", "admin"]


class UserOut(BaseModel):
    id: int
    email: str
    full_name: str
    role: str
    department: Optional[str] = None
    semester: Optional[str] = None
    avatar_url: Optional[str] = None
    is_active: bool
    created_at: datetime


class ProfileUpdateRequest(BaseModel):
    full_name: str = Field(..., min_length=1, max_length=150)
    department: Optional[str] = Field(default=None, max_length=120)
    semester: Optional[str] = Field(default=None, max_length=60)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=1, max_length=128)
    new_password: str = Field(..., min_length=6, max_length=128)


class RegisterRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=255)
    password: str = Field(..., min_length=6, max_length=128)
    full_name: str = Field(..., min_length=1, max_length=150)
    role: Literal["student", "faculty"] = "student"
    department: Optional[str] = "Computer Science"
    semester: Optional[str] = "Semester 5"


class LoginRequest(BaseModel):
    email: str
    password: str


class ForgotPasswordRequest(BaseModel):
    email: str


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class CitationOut(BaseModel):
    document_id: int
    document_name: str
    page_number: Optional[int] = None
    score: float
    excerpt: str


class ChatMessageOut(BaseModel):
    id: int
    conversation_id: int
    role: str
    content: str
    citations: List[CitationOut] = []
    follow_ups: List[str] = []
    category: Optional[str] = None
    answered: bool = True
    retrieval_ms: Optional[int] = None
    provider_used: Optional[str] = None
    feedback: Optional[str] = None
    attachment_url: Optional[str] = None
    attachment_name: Optional[str] = None
    created_at: datetime


class ConversationCreate(BaseModel):
    title: str = Field(default="New conversation", max_length=200)


class ConversationOut(BaseModel):
    id: int
    title: str
    created_at: datetime
    updated_at: datetime
    message_count: int = 0
    messages: Optional[List[ChatMessageOut]] = None


class ChatMessageCreate(BaseModel):
    content: str = Field(..., min_length=1, max_length=4000)


class ChatTurnResponse(BaseModel):
    user_message: ChatMessageOut
    assistant_message: ChatMessageOut


class FeedbackRequest(BaseModel):
    rating: Literal["up", "down"]
    comment: Optional[str] = Field(default=None, max_length=500)


class DocumentOut(BaseModel):
    id: int
    title: str
    filename: str
    mime_type: str
    file_size: int
    department: str
    category: str
    access_level: str
    status: str
    error_message: Optional[str] = None
    chunk_count: int
    uploaded_by_name: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class AnnouncementCreate(BaseModel):
    title: str = Field(..., min_length=2, max_length=255)
    body: str = Field(..., min_length=2, max_length=4000)
    category: Literal["exam", "department", "university", "event"] = "university"
    is_event: bool = False
    event_date: Optional[str] = None
    location: Optional[str] = None
    priority: Literal["normal", "important"] = "normal"


class AnnouncementOut(BaseModel):
    id: int
    title: str
    body: str
    category: str
    is_event: bool
    event_date: Optional[str] = None
    location: Optional[str] = None
    priority: str
    created_at: datetime


class RoleUpdateRequest(BaseModel):
    role: UserRoleStr


class StatusUpdateRequest(BaseModel):
    is_active: bool


class AttendanceEntry(BaseModel):
    student_id: int
    status: Literal["present", "absent", "late", "excused"]
    note: Optional[str] = Field(default=None, max_length=255)


class AttendanceBulkMarkRequest(BaseModel):
    course_id: int
    date: str = Field(..., min_length=8, max_length=16)  # YYYY-MM-DD
    records: List[AttendanceEntry]


class StudentTaskCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=220)
    course_code: Optional[str] = Field(default=None, max_length=32)
    due_date: Optional[str] = Field(default=None, max_length=32)
    priority: Literal["low", "medium", "high"] = "medium"
    notes: Optional[str] = Field(default=None, max_length=2000)


class StudentTaskUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=220)
    course_code: Optional[str] = Field(default=None, max_length=32)
    due_date: Optional[str] = Field(default=None, max_length=32)
    priority: Optional[Literal["low", "medium", "high"]] = None
    completed: Optional[bool] = None
    notes: Optional[str] = Field(default=None, max_length=2000)


class StudentTaskOut(BaseModel):
    id: int
    title: str
    course_code: Optional[str] = None
    due_date: Optional[str] = None
    priority: str
    completed: bool
    notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class StudyGenerateRequest(BaseModel):
    document_id: Optional[int] = None
    topic: Optional[str] = Field(default=None, max_length=200)
    raw_text: Optional[str] = Field(default=None, max_length=20000)
    mode: Literal["notes", "quiz", "flashcards", "summary"] = "notes"
    audience: Literal["student", "faculty"] = "student"


class CourseUpsertRequest(BaseModel):
    code: str = Field(..., min_length=2, max_length=32)
    name: str = Field(..., min_length=2, max_length=180)
    instructor: str = Field(..., min_length=2, max_length=120)
    credits: int = Field(default=3, ge=1, le=10)
    department: str = Field(default="Computer Science", max_length=120)
    semester: str = Field(default="Semester 5", max_length=60)
    attendance_pct: float = Field(default=90.0, ge=0.0, le=100.0)
    description: str = Field(default="", max_length=255)


class ScheduleUpsertRequest(BaseModel):
    kind: Literal["class", "exam", "deadline", "calendar"]
    course_code: Optional[str] = Field(default=None, max_length=32)
    title: str = Field(..., min_length=2, max_length=200)
    day_or_date: str = Field(..., min_length=2, max_length=80)
    time_range: str = Field(default="", max_length=80)
    location: str = Field(default="", max_length=160)
    status: Optional[str] = Field(default=None, max_length=40)


class ResourceUpsertRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    category: str = Field(default="academic", max_length=64)
    hours: str = Field(..., min_length=2, max_length=80)
    summary: str = Field(..., min_length=2, max_length=255)
    details: str = Field(..., min_length=2, max_length=4000)
    contact: str = Field(default="", max_length=160)
    icon: str = Field(default="departments", max_length=40)
