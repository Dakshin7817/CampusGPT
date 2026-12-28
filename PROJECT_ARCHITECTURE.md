# CampusGPT — System Architecture

## 1. High-Level Architecture

CampusGPT is a full-stack university AI assistant built with a cleanly separated **React + TypeScript + Vite** frontend and a **Python FastAPI** backend backed by **SQLAlchemy** (PostgreSQL in production / Docker, SQLite supported for zero-config local runs), **ChromaDB** vector storage, **LangChain** RAG orchestration, and a configurable LLM/embedding provider (**Gemini API**, **OpenAI API**, or honest **Local Extractive Retrieval** mode when no API key is set).

```mermaid
flowchart LR
    U["Browser (Student / Faculty / Admin)"] --> FE["React + Vite + TypeScript + Tailwind"]
    FE -->|"REST + JWT Bearer (Axios)"| API["FastAPI Backend"]
    API --> AUTH["JWT + RBAC Security"]
    API --> DB[("PostgreSQL / SQLite\n(SQLAlchemy ORM)")]
    API --> DOC["Document Ingestion\n(PDF / DOCX / TXT)"]
    DOC --> CHUNK["LangChain Text Splitter"]
    CHUNK --> EMB["Embedding Provider\n(OpenAI / Gemini / Local TF-IDF Hashing)"]
    EMB --> VDB[("ChromaDB Vector Store\n+ Persistent Metadata")]
    API --> RAG["LangChain RAG Service"]
    RAG --> VDB
    RAG --> LLM["Configurable LLM Provider\n(Gemini / OpenAI / Extractive Fallback)"]
```

## 2. Frontend Modules (`frontend/`)

Preserves the exact Google Stitch **CampusGPT Academic SaaS** design system (`#0F2942` deep navy, `#2563EB` soft blue, `#6D28D9` academic purple, `#F8FAFC` canvas, `#FFFFFF` elevated cards, `Inter` + `Red Hat Mono`).

- `src/lib/api.ts` — Axios instance with JWT interceptor, auto-logout on `401`, and typed API helpers.
- `src/context/AuthContext.tsx` — Session persistence, login/register/logout, current user & role checks (`student`, `faculty`, `admin`).
- `src/components/` — Reusable UI primitives:
  - `BrandLogo.tsx` — CampusGPT academic cap SVG logo.
  - `PortalLayout.tsx` — Persistent 256px sidebar (white for Student/Faculty, deep navy for Admin) + mobile slide-over drawer + sticky header.
  - `ProtectedRoute.tsx` — JWT + role-based route guard.
  - `MarkdownMessage.tsx` — Renders paragraphs, bullet lists, tables, inline code, and citation chips safely.
  - `Toast.tsx`, `Modal.tsx`, `SettingsModal.tsx`, `Badge.tsx`.
- `src/pages/` — 11 pages matching the Stitch screens:
  - `LandingPage.tsx` (`/`)
  - `AuthPage.tsx` (`/login`, `/register`, `/forgot-password`)
  - `StudentDashboard.tsx` (`/student`)
  - `AiChatPage.tsx` (`/chat`)
  - `AcademicsPage.tsx` (`/academics`)
  - `CampusResourcesPage.tsx` (`/resources`)
  - `AnnouncementsPage.tsx` (`/announcements`)
  - `DocumentsPage.tsx` (`/documents`)
  - `AdminDashboard.tsx` (`/admin`)
  - `KnowledgeBasePage.tsx` (`/admin/knowledge-base`)
  - `AnalyticsPage.tsx` (`/admin/analytics`)

## 3. Backend Modules (`backend/app/`)

```text
backend/
├── app/
│   ├── main.py                  # FastAPI app, CORS, lifespan seeding, router registration
│   ├── core/
│   │   ├── config.py            # Pydantic BaseSettings reading .env
│   │   └── security.py          # Password hashing (PBKDF2/bcrypt), JWT, OAuth2Bearer, RBAC deps
│   ├── database/
│   │   ├── connection.py        # SQLAlchemy engine, SessionLocal, Base, get_db
│   │   ├── models.py            # ORM tables (10+ entities, indexes, timestamps)
│   │   └── seed.py              # Idempotent demo data + sample official handbook docs
│   ├── schemas/                 # Pydantic request/response DTOs
│   ├── routers/
│   │   ├── auth.py              # Register, Login (OAuth2 + JSON), Me, Forgot-password flow
│   │   ├── chat.py              # Conversations CRUD, RAG chat, citations, feedback
│   │   ├── documents.py         # Upload, list, download, preview text, re-index, delete
│   │   ├── academics.py         # Courses, timetable, exams, deadlines, calendar, resources
│   │   ├── announcements.py     # Notices & campus events (public read, admin CRUD)
│   │   ├── admin.py             # Overview KPIs, users CRUD/role toggle, feedback review
│   │   └── analytics.py         # Real aggregated query metrics, categories, unanswered queue
│   └── services/
│       ├── document_service.py  # Safe file validation, PDF/DOCX/TXT extraction with page metadata
│       ├── embedding_service.py # Configurable embeddings (OpenAI / Gemini / local deterministic)
│       ├── vector_service.py    # ChromaDB persistent store (with safe fallback if unavailable)
│       ├── llm_service.py       # Configurable LLM (Gemini / OpenAI / grounded extractive synthesizer)
│       └── rag_service.py       # End-to-end LangChain chunking + retrieval + RBAC filtering + citations
├── tests/                       # Pytest automated test suite
├── requirements.txt
├── Dockerfile
└── .env.example
```

## 4. Relational Database Schema

| Table | Purpose | Key Columns & Relationships |
| --- | --- | --- |
| `roles` | Canonical roles | `id`, `name` (`student`, `faculty`, `admin`), `description` |
| `users` | Accounts | `id`, `email` (unique, indexed), `full_name`, `password_hash`, `role_id` (FK), `department`, `semester`, `is_active`, `created_at` |
| `conversations` | Chat threads | `id`, `user_id` (FK), `title`, `created_at`, `updated_at` |
| `chat_messages` | Messages | `id`, `conversation_id` (FK), `role` (`user`/`assistant`), `content`, `citations_json`, `category`, `answered`, `retrieval_ms`, `feedback` (`up`/`down`/null), `created_at` |
| `documents` | Uploaded KB files | `id`, `title`, `filename`, `file_path`, `mime_type`, `file_size`, `department`, `category`, `access_level` (`public`/`student`/`faculty`/`admin`), `status` (`uploaded`/`processing`/`indexed`/`failed`), `error_message`, `chunk_count`, `uploaded_by` (FK), `created_at`, `updated_at` |
| `document_chunks` | Metadata audit trail | `id`, `document_id` (FK), `chunk_index`, `page_number`, `content_preview`, `token_estimate` |
| `announcements` | Notices & events | `id`, `title`, `body`, `category` (`exam`/`department`/`university`/`event`), `is_event`, `event_date`, `location`, `priority`, `created_by` (FK), `created_at` |
| `courses` | Enrolled courses | `id`, `code`, `name`, `instructor`, `credits`, `department`, `semester`, `attendance_pct`, `description` |
| `schedule_items` | Timetable, exams, deadlines | `id`, `kind` (`class`/`exam`/`deadline`/`calendar`), `course_code`, `title`, `day_or_date`, `time_range`, `location`, `status` |
| `campus_resources` | Campus hubs | `id`, `name`, `category`, `hours`, `summary`, `details`, `contact`, `icon` |
| `user_feedback` | Detailed feedback log | `id`, `message_id` (FK), `user_id` (FK), `rating`, `comment`, `created_at` |
| `usage_logs` | Real analytics events | `id`, `user_id` (FK nullable), `event_type`, `category`, `query_text`, `answered`, `latency_ms`, `doc_hits`, `created_at` |

## 5. REST API Endpoints

- **Auth (`/api/auth`)**: `POST /register`, `POST /login` (JSON), `POST /token` (OAuth2 form for Swagger), `GET /me`, `POST /forgot-password`
- **Chat (`/api/chat`)**: `GET /conversations`, `POST /conversations`, `GET /conversations/{id}`, `DELETE /conversations/{id}`, `POST /conversations/{id}/messages`, `POST /messages/{id}/feedback`, `POST /messages/{id}/regenerate`
- **Documents (`/api/documents`)**: `GET /`, `GET /{id}`, `GET /{id}/download`, `GET /{id}/content`, `POST /upload` (admin/faculty), `POST /{id}/reindex` (admin), `DELETE /{id}` (admin)
- **Academics (`/api/academics`)**: `GET /overview`, `GET /courses`, `GET /timetable`, `GET /exams`, `GET /deadlines`, `GET /calendar`, `GET /resources`
- **Announcements (`/api/announcements`)**: `GET /`, `POST /` (admin), `PUT /{id}` (admin), `DELETE /{id}` (admin)
- **Admin (`/api/admin`)**: `GET /overview`, `GET /users`, `PATCH /users/{id}/role`, `PATCH /users/{id}/status`, `GET /feedback`
- **Analytics (`/api/analytics`)**: `GET /summary`, `GET /trends`, `GET /categories`, `GET /popular-questions`, `GET /unanswered`
- **Health**: `GET /api/health`

## 6. RAG Pipeline & AI Safety Rules

1. **Upload & Validation:** Check extension (`.pdf`, `.docx`, `.txt`), MIME type, and max file size (`MAX_UPLOAD_MB`), sanitize filename, store under `documents/` using UUID prefix.
2. **Text Extraction:** `pypdf` for PDF (preserving 1-based page numbers), `python-docx` for DOCX, UTF-8/latin-1 decoding for TXT.
3. **Preprocessing & Chunking:** Normalize whitespace and split via LangChain `RecursiveCharacterTextSplitter` with overlap, preserving `document_id`, `document_name`, `page_number`, `department`, `category`, and `access_level`.
4. **Embeddings & Vector Store:** Store embeddings in ChromaDB (`chroma_db/`) via configurable provider (`EMBEDDING_PROVIDER=openai|gemini|local`).
5. **Permission-Aware Retrieval:** Query ChromaDB filtered by the caller's allowed `access_level` values (`admin` sees all; `faculty` sees `public`, `student`, `faculty`; `student` sees `public`, `student`).
6. **Grounded Generation & Strict Honesty:**
   - System prompt instructs the LLM to answer **strictly** from retrieved chunks, preserve tables/lists, and cite document names + page numbers.
   - If no chunk meets the similarity threshold, return an explicit *"insufficient information in the knowledge base"* answer and log `answered=False` to `usage_logs` so it appears in the Admin Unanswered Queue.
   - When no external API key (`OPENAI_API_KEY` or `GEMINI_API_KEY`) is configured, the system runs in **Local Extractive RAG Mode** — it still performs real chunk retrieval from ChromaDB and formats verbatim sourced excerpts with citations while clearly informing the user no external LLM key is configured.

## 7. Security Controls

- Salted password hashing (PBKDF2-SHA256 via stdlib/passlib with constant-time compare — avoids fragile C-extension failures while remaining cryptographically strong and NIST-aligned).
- Signed HS256 JWT tokens with expiration (`ACCESS_TOKEN_EXPIRE_MINUTES`), secret read from `.env`.
- FastAPI `Depends` RBAC guards on every admin/faculty endpoint and document access checks on downloads & RAG retrieval.
- Strict CORS allowlist from `ALLOWED_ORIGINS`.
- File path traversal protection via resolved path checks, extension allowlist, and size cap.
- Zero API keys or secrets anywhere in `frontend/`.
