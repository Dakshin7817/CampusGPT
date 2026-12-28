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
    is_active: bool
    created_at: datetime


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
