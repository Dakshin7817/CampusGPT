# CampusGPT — Intelligent University AI Assistant

## Full Project Report

---

### Cover & Academic Metadata

| Field | Details |
| --- | --- |
| **Project Title** | **CampusGPT — Your University, One Intelligent Assistant** |
| **Student Name** | **Dakshin** |
| **Degree & Branch** | **B.Tech — Information Technology (B.Tech IT)** |
| **Register Number** | `[Your Register Number]` |
| **Institution / University** | `[Your College / University Name]` |
| **Department** | Department of Information Technology |
| **Project Guide** | `[Faculty Guide Name & Designation]` |
| **Academic Year** | 2026 – 2027 |
| **Submission Date** | December 28, 2026 |
| **Source Repository** | [github.com/Dakshin7817/CampusGPT](https://github.com/Dakshin7817/CampusGPT) |
| **Commit Reference** | `e8ea60953813d5a31a489a77bbfc66f1e54243d4` (`main` branch, 90 tracked files) |

---

## Table of Contents

1. [Abstract](#1-abstract)
2. [Problem Statement & Objectives](#2-problem-statement--objectives)
3. [Scope & Target Users](#3-scope--target-users)
4. [Technology Stack](#4-technology-stack)
5. [System Architecture](#5-system-architecture)
6. [Module-by-Module Implementation](#6-module-by-module-implementation)
7. [Database Schema Design (12 Tables)](#7-database-schema-design-12-tables)
8. [REST API Reference](#8-rest-api-reference)
9. [Retrieval-Augmented Generation (RAG) Pipeline](#9-retrieval-augmented-generation-rag-pipeline)
10. [Real-Time Document Upload Notifications](#10-real-time-document-upload-notifications)
11. [UI/UX Design System & Frontend Pages](#11-uiux-design-system--frontend-pages)
12. [Security & Role-Based Access Control (RBAC)](#12-security--role-based-access-control-rbac)
13. [Knowledge Base & Seeded Official Content](#13-knowledge-base--seeded-official-content)
14. [Challenges Faced & Engineering Solutions](#14-challenges-faced--engineering-solutions)
15. [Testing, QA & Verification Results](#15-testing-qa--verification-results)
16. [Setup, VS Code Auto-Run & Deployment Guide](#16-setup-vs-code-auto-run--deployment-guide)
17. [Limitations & Future Enhancements](#17-limitations--future-enhancements)
18. [Conclusion](#18-conclusion)

---

## 1. Abstract

**CampusGPT** is a full-stack, role-based university AI assistant developed by **Dakshin (B.Tech IT)** to centralize fragmented campus information into one intelligent, trustworthy conversational platform. Students, faculty members, and administrators routinely navigate multiple portals, PDFs, notice boards, and department emails to locate timetables, examination schedules, attendance rules, subject study guides, library hours, hostel guidelines, and faculty office hours.

CampusGPT solves this by combining a **React + TypeScript + Vite + Tailwind CSS** frontend styled with a **dreamy pastel iOS light glass theme** and a **Python FastAPI + SQLAlchemy** backend integrated with **LangChain text chunking**, **vector similarity search (ChromaDB / persistent NumPy cosine store)**, **live relational database querying**, **configurable LLM providers (Google Gemini / OpenAI / grounded local extractive synthesis)**, **JWT-based RBAC**, and **in-app real-time notifications** whenever new university documents or announcements are published.

Every factual response is strictly grounded in official uploaded documents and live database records, includes traceable document/page citations, respects document access permissions (`public`, `student`, `faculty`, `admin`), and logs unanswered questions to an administrative analytics queue instead of hallucinating answers.

---

## 2. Problem Statement & Objectives

### Problem Statement
University stakeholders face information fragmentation across disparate sources:
- Students waste time searching PDFs and portals for exam halls, attendance rules, deadlines, bus routes, library timings, and subject study notes.
- Faculty members repeatedly answer routine syllabus, office-hour, and grading-deadline queries while lacking a single RBAC-protected document hub.
- Administrators lack visibility into what students ask most, which questions go unanswered due to missing documentation, and whether uploaded files are indexed cleanly.
- Generic chatbots hallucinate university policies and cannot enforce role-based access to confidential faculty or administrative documents.

### Core Objectives
1. Deliver a unified, responsive web portal covering **Landing, Authentication, Student/Faculty Portal, AI Chat, Academics, Announcements/Events, Campus Resources, Document Center, Admin Console, Knowledge Base Management, and Analytics**.
2. Build a real **document ingestion & RAG pipeline** supporting **PDF, DOCX, and TXT** uploads with text extraction, chunking, vector embeddings, similarity search, and source citations.
3. Combine **live SQL database lookups** (courses, instructors, timetables, deadlines, events, notices, resources, documents) with RAG document retrieval for accurate, real-time answers.
4. Enforce **JWT authentication and Role-Based Access Control (RBAC)** across API endpoints, document downloads, vector retrieval, and notification delivery.
5. Automatically send **in-app notifications** to eligible students and faculty whenever documents are uploaded or announcements are published.
6. Provide **real, database-backed analytics** (active users, query trends, categories, feedback satisfaction, answer rate, and unanswered questions queue) with zero fabricated usage figures.
7. Package the project cleanly for **local execution, one-click VS Code startup, Docker Compose deployment (PostgreSQL 16 + native ChromaDB), and GitHub source control**.

---

## 3. Scope & Target Users

| User Role | Portal Capabilities | Document Access Scope |
| --- | --- | --- |
| **Student** | Personalized dashboard, AI Chat assistant (academic + campus + subject study guides), courses/timetable/exams/deadlines, announcements/events, campus resources, document preview & download, live notifications, feedback | `public`, `student` |
| **Faculty** | Everything available to students plus faculty-tailored AI prompts, teaching guidelines, office-hour policies, grading deadlines, ability to upload course materials (`public`/`student`/`faculty`) | `public`, `student`, `faculty` |
| **Administrator** | Dedicated dark-indigo Admin Console: live KPIs, user role/status management, announcement & event publishing/deletion, drag-and-drop Knowledge Base management (upload/re-index/retry/delete), feedback review, real analytics & unanswered queue | `public`, `student`, `faculty`, `admin` |

---

## 4. Technology Stack

| Layer | Technologies Used | Purpose |
| --- | --- | --- |
| **Frontend** | React 18, TypeScript 5.7, Vite 6, Tailwind CSS 3.4, React Router 6, Axios, Lucide React | Responsive SPA, routing, API client with JWT interceptor, icons, pastel iOS light glass UI |
| **Backend** | Python (3.15 local / 3.12 Docker), FastAPI, Pydantic v2, Pydantic Settings, Uvicorn | Modular REST APIs, request validation, automatic Swagger/OpenAPI docs (`/docs`) |
| **Database / ORM** | SQLAlchemy 2, PostgreSQL 16 (Docker/production), SQLite (zero-config local dev) | 12 normalized relational tables with foreign keys, indexes, and UTC timestamps |
| **Document Processing** | `pypdf`, `python-docx`, `python-multipart` | Safe upload validation and text extraction with 1-based page numbers |
| **RAG & AI** | LangChain (`langchain-text-splitters`), Google GenAI SDK (`google-genai` / Gemini), OpenAI SDK (`openai`), NumPy | Chunking, configurable embeddings, cosine similarity retrieval, grounded synthesis & conversation memory |
| **Vector Store** | ChromaDB (`PersistentClient` on Docker / Python 3.11–3.13) + Persistent NumPy cosine fallback (`chroma_db/`) | Persistent vector storage with metadata & RBAC `access_level` filtering |
| **Auth & Security** | Salted PBKDF2-SHA256 (`200,000` iterations), PyJWT (`HS256`), OAuth2 Bearer | Secure password hashing, stateless JWT sessions, Swagger OAuth2 compatibility |
| **DevOps & Tooling** | Git, GitHub (`gh` CLI), Docker, Docker Compose, Nginx, `pytest`, VS Code workspace/tasks | Automated testing, containerization, one-click startup, version control |

---

## 5. System Architecture

```mermaid
flowchart LR
    U["Browser (Student / Faculty / Admin)"] --> FE["React + TypeScript + Vite\n(Pastel iOS Light Glass UI)"]
    FE -->|"REST + JWT Bearer (Axios)"| API["FastAPI Backend (:8000)"]
    API --> SEC["JWT + RBAC Security\n(PBKDF2-SHA256)"]
    API --> DB[("PostgreSQL 16 / SQLite\n(12 SQLAlchemy Tables)")]
    API --> NOTIF["Notification Service\n(Access-Level Scoped Alerts)"]
    API --> DOC["Document Ingestion\n(PDF / DOCX / TXT)"]
    DOC --> SPLIT["Recursive Text Splitter\n(LangChain / Fallback)"]
    SPLIT --> EMB["Embedding Provider\n(OpenAI / Gemini / Local Hashing)"]
    EMB --> VDB[("ChromaDB / Persistent\nNumPy Vector Store")]
    API --> RAG["RAG & Live-DB Engine"]
    RAG --> VDB
    RAG --> DB
    RAG --> LLM["Configurable LLM\n(Gemini / OpenAI / Grounded Synthesis)"]
```

### Repository Layout

```text
CampusGPT/
├── frontend/                   # React + TypeScript + Vite + Tailwind SPA
│   ├── public/images/          # Deduplicated visual assets (3 PNGs)
│   ├── src/
│   │   ├── components/         # PortalLayout, NotificationBell, MarkdownMessage, SettingsModal, Badge, BrandLogo, ProtectedRoute
│   │   ├── context/            # AuthContext, ToastContext
│   │   ├── lib/                # Axios instance + JWT interceptor (api.ts)
│   │   ├── pages/              # 11 full-featured application pages
│   │   ├── types/              # Shared TypeScript interfaces
│   │   ├── App.tsx             # React Router route definitions
│   │   └── index.css           # Pastel iOS light glass theme tokens
│   ├── Dockerfile & nginx.conf
│   └── package.json
├── backend/
│   ├── app/
│   │   ├── core/               # config.py, security.py
│   │   ├── database/           # connection.py, models.py, seed.py
│   │   ├── routers/            # auth, chat, documents, academics, announcements, admin, analytics, notifications
│   │   ├── schemas/            # Pydantic v2 DTOs
│   │   ├── services/           # document, embedding, vector, llm, rag
│   │   └── main.py             # FastAPI entry point, CORS, lifespan seeding & optional dev reset
│   ├── tests/test_api.py       # 8 automated pytest integration suites
│   ├── requirements.txt
│   ├── requirements-chroma.txt # Optional ChromaDB + psycopg extras (Docker)
│   └── Dockerfile
├── documents/                  # 10 default seeded official handbooks & study guides
├── docker-compose.yml          # PostgreSQL 16 + FastAPI + React/Nginx stack
├── CampusGPT.code-workspace    # VS Code workspace
├── start_campusgpt.bat / .ps1  # One-click Windows launcher
├── PROJECT_ARCHITECTURE.md
├── DEVELOPMENT_PLAN.md
├── PROJECT_REPORT.md
└── README.md
```

---

## 6. Module-by-Module Implementation

### Frontend Modules (`frontend/src/`)
- **`AuthContext.tsx`** — Manages JWT storage (`localStorage`), `/api/auth/me` session hydration, login/register/logout, and automatic logout on `401 Unauthorized`.
- **`api.ts`** — Shared Axios client injecting `Authorization: Bearer <token>` and centralizing FastAPI error message parsing.
- **`PortalLayout.tsx`** — Responsive shell with persistent 256px sidebar (frosted white for Student/Faculty, deep royal-indigo gradient for Admin), mobile slide-over drawer, sticky header, `NotificationBell`, Settings modal trigger, and smooth scroll-to-section / instant scroll-to-top route navigation.
- **`NotificationBell.tsx`** — Real-time header bell with unread counter badge, 15-second visibility-aware polling, instant refresh event listener (`campusgpt:notifications-updated`), mark-as-read navigation, and **Mark all read**.
- **`MarkdownMessage.tsx`** — XSS-safe custom Markdown renderer supporting headings, paragraphs, bullet/ordered lists, **bold**, *italics*, `` `inline code` ``, horizontal rules, and academic pipe-delimited **Markdown tables**.
- **`ProtectedRoute.tsx`** — Blocks unauthenticated users (redirecting to `/login` with return path) and guards `/admin/*` strictly to `admin` role users.

### Backend Modules (`backend/app/`)
- **`core/config.py`** — Pydantic `BaseSettings` reading `.env` for DB URL, JWT secrets, CORS origins, upload/vector paths, file size limits, LLM/embedding providers, RAG chunking/scoring thresholds, `SEED_DEMO_DATA`, and `CLEAR_UPLOADS_ON_RESTART`.
- **`core/security.py`** — PBKDF2-SHA256 hashing (`hmac.compare_digest`), HS256 JWT creation/verification, `OAuth2PasswordBearer`, `require_roles(...)` dependency factory, and `allowed_access_levels_for_role(...)`.
- **`services/document_service.py`** — Extension allowlist (`.pdf`, `.docx`, `.txt`), empty-file & max-size enforcement, UUID filename sanitization, path-traversal protection, and page-preserving text extraction.
- **`services/embedding_service.py`** — Configurable OpenAI / Gemini embeddings with a deterministic 512-dim L2-normalized local feature-hashing fallback featuring unigrams, bigrams, suffix stemming, and **30+ academic synonym expansions** (e.g., `prof/teacher/lecturer → instructor/faculty`, `bus → shuttle/transport`, `marks → grade/cgpa`, `dsa/os/se/stats`).
- **`services/vector_service.py`** — Unified vector adapter using native **ChromaDB** when installed, automatically falling back to a **persistent NumPy cosine-similarity store** (`local_vectors.json` + `local_vectors.npy`) with RBAC `access_level` filtering.
- **`services/rag_service.py`** — Orchestrates chunk indexing (contextualized with document title + department), conversational greetings (English & Tanglish), live SQL table queries, follow-up detection, RBAC vector retrieval, citation deduplication, trailing-bullet trimming, and unanswered logging.
- **`services/llm_service.py`** — Natural, helpful system prompts for both RAG-grounded institutional questions and general academic questions (supporting Gemini `gemini-2.5-flash`, OpenAI `gpt-4o-mini`, and clean local grounded synthesis with zero technical disclaimer noise in the chat UI).

---

## 7. Database Schema Design (12 Tables)

| # | Table | Purpose | Key Columns & Relationships |
| --- | --- | --- | --- |
| 1 | `roles` | Canonical roles | `id`, `name` (`student`, `faculty`, `admin`), `description` |
| 2 | `users` | Registered accounts | `id`, `email` (unique, indexed), `full_name`, `password_hash`, `role_id` (FK), `department`, `semester`, `is_active`, `created_at` |
| 3 | `conversations` | Persistent chat threads | `id`, `user_id` (FK, cascade delete), `title`, `created_at`, `updated_at` |
| 4 | `chat_messages` | Messages & metadata | `id`, `conversation_id` (FK), `role`, `content`, `citations_json`, `follow_ups_json`, `category`, `answered`, `retrieval_ms`, `provider_used`, `feedback`, `created_at` |
| 5 | `documents` | Uploaded KB documents | `id`, `title`, `filename`, `file_path`, `mime_type`, `file_size`, `department`, `category`, `access_level`, `status`, `error_message`, `chunk_count`, `uploaded_by_id` (FK), `created_at`, `updated_at` |
| 6 | `document_chunks` | Indexed chunk audit log | `id`, `document_id` (FK), `chunk_index`, `page_number`, `content_preview`, `token_estimate` |
| 7 | `announcements` | Notices & campus events | `id`, `title`, `body`, `category`, `is_event`, `event_date`, `location`, `priority`, `created_by_id` (FK), `created_at` |
| 8 | `courses` | Academic courses | `id`, `code` (unique), `name`, `instructor`, `credits`, `department`, `semester`, `attendance_pct`, `description` |
| 9 | `schedule_items` | Timetable, exams, deadlines, calendar | `id`, `kind` (`class`/`exam`/`deadline`/`calendar`), `course_code`, `title`, `day_or_date`, `time_range`, `location`, `status` |
| 10 | `campus_resources` | 9 Campus service hubs | `id`, `name` (unique), `category`, `hours`, `summary`, `details`, `contact`, `icon` |
| 11 | `user_feedback` | Message ratings | `id`, `message_id` (FK), `user_id` (FK), `rating` (`up`/`down`), `comment`, `created_at` |
| 12 | `usage_logs` | Real analytics events | `id`, `user_id` (FK), `event_type`, `category`, `query_text`, `answered`, `latency_ms`, `doc_hits`, `created_at` |
| 13* | `notifications` | In-app upload & notice alerts | `id`, `user_id` (FK), `title`, `message`, `category`, `link`, `document_id` (FK nullable), `is_read`, `created_at` |

*\*Added as an enhancement beyond the original 12-table baseline to power real-time student/faculty upload alerts (13 ORM tables total).*

---

## 8. REST API Reference

| Router | Method & Endpoint | Access | Description |
| --- | --- | --- | --- |
| **Health** | `GET /api/health` | Public | Server health, vector backend, active LLM/embedding providers |
| **Auth** | `POST /api/auth/register` | Public | Register `student` or `faculty` account and issue JWT |
| | `POST /api/auth/login` | Public | JSON login returning JWT bearer token + user profile |
| | `POST /api/auth/token` | Public | OAuth2 form login for Swagger UI Authorize button |
| | `GET /api/auth/me` | Authenticated | Return current user profile & role |
| | `POST /api/auth/forgot-password` | Public | Non-leaking password reset acknowledgment |
| **Chat** | `GET /api/chat/conversations` | Authenticated | List user's saved conversations |
| | `POST /api/chat/conversations` | Authenticated | Create new conversation thread |
| | `GET /api/chat/conversations/{id}` | Owner | Load conversation with full message history |
| | `DELETE /api/chat/conversations/{id}` | Owner | Delete conversation thread |
| | `POST /api/chat/conversations/{id}/messages` | Owner | Send message, execute RAG + live-DB lookup, persist turn & log analytics |
| | `POST /api/chat/messages/{id}/feedback` | Owner | Submit/update thumbs-up or thumbs-down rating |
| | `POST /api/chat/messages/{id}/regenerate` | Owner | Re-run RAG generation against latest indexed documents |
| **Documents** | `GET /api/documents` | Authenticated | RBAC-filtered listing with category, status & search filters |
| | `POST /api/documents/upload` | Admin / Faculty | Validate, save, extract, chunk, embed, index & notify eligible users |
| | `GET /api/documents/{id}` | Permitted | Document metadata |
| | `GET /api/documents/{id}/content` | Permitted | Extracted text preview |
| | `GET /api/documents/{id}/download` | Permitted | Secure file download stream |
| | `POST /api/documents/{id}/reindex` | Admin | Re-extract and re-index into vector store |
| | `DELETE /api/documents/{id}` | Admin | Remove file from disk, SQL DB, and vector store |
| **Academics** | `GET /api/academics/overview` | Authenticated | Department, semester, total credits, avg attendance |
| | `GET /api/academics/courses` | Public | Enrolled courses & instructors |
| | `GET /api/academics/timetable` | Public | Weekly class schedule |
| | `GET /api/academics/exams` | Public | Midterm examination timetable |
| | `GET /api/academics/deadlines` | Public | Assignment deadlines |
| | `GET /api/academics/calendar` | Public | Academic calendar highlights |
| | `GET /api/academics/resources` | Public | 9 campus resource hubs |
| **Announcements** | `GET /api/announcements` | Public | Notices (`important` pinned first) & events (chronological) with `?is_event=` & `?category=` |
| | `POST /api/announcements` | Admin | Publish notice/event & notify students/faculty |
| | `DELETE /api/announcements/{id}` | Admin | Delete notice/event |
| **Notifications** | `GET /api/notifications` | Authenticated | Fetch user notifications & `unread_count` |
| | `POST /api/notifications/{id}/read` | Owner | Mark one notification as read |
| | `POST /api/notifications/read-all` | Authenticated | Mark all notifications as read |
| **Admin** | `GET /api/admin/overview` | Admin | Real DB KPIs, recent documents, popular questions, feedback totals |
| | `GET /api/admin/users` | Admin | User directory |
| | `PATCH /api/admin/users/{id}/role` | Admin | Update role (blocks self-downgrade lockout) |
| | `PATCH /api/admin/users/{id}/status` | Admin | Activate / deactivate user (blocks self-deactivation) |
| | `GET /api/admin/feedback` | Admin | Recent user feedback joined with user email & question |
| **Analytics** | `GET /api/analytics/summary` | Admin | Real 24h active users, 30d queries, satisfaction %, KB answer rate, avg latency, 7-day trends, category breakdown & unanswered queue |

---

## 9. Retrieval-Augmented Generation (RAG) Pipeline

```mermaid
flowchart TD
    A["Admin / Faculty Uploads PDF, DOCX, or TXT"] --> B["Validate Extension, Size & Sanitize Name"]
    B --> C["Extract Text with 1-Based Page Numbers"]
    C --> D["Recursive Text Chunking (size=750, overlap=120)"]
    D --> E["Contextual Embedding (title + department + chunk)"]
    E --> F["Persist Vectors + Metadata (access_level) in Vector Store"]
    F --> G["Trigger In-App Notifications to Permitted Roles"]

    Q["User Asks Question in AI Chat"] --> H{"Greeting / Thanks / Bye?"}
    H -->|Yes| I["Warm Role-Aware Conversational Reply"]
    H -->|No| J["Smart Follow-Up Expansion (pronouns/short replies only)"]
    J --> K["Query Embedding + Academic Synonym Expansion"]
    K --> L["RBAC-Filtered Vector Search (top_k=4)"]
    J --> M["Live SQL Table Lookup (Courses / Timetable / Deadlines / Events / Docs)"]
    L --> N["Combine Strong Chunks + Live DB Context"]
    M --> N
    N --> O{"Any Grounded Match?"}
    O -->|Yes| P["Synthesize Answer (Gemini / OpenAI / Clean Grounded Synthesis) + Deduplicated Citations"]
    O -->|No + LLM Key Set| Q2["General Academic LLM Reply (no invented campus policies)"]
    O -->|No + No Key| R["Honest Insufficient-Info Reply + Log to Admin Unanswered Queue"]
```

### Grounding & Quality Guarantees
- **Deduplicated Citations:** Multiple chunks from the same `(document_id, page_number)` collapse into a single citation chip showing the highest-scoring excerpt with trailing incomplete bullets trimmed.
- **Role-Safe Retrieval:** Every vector query filters strictly by `allowed_access_levels_for_role(role)` so confidential faculty or admin documents can never leak into a student's context.
- **Contextual Multi-Chunk Indexing:** Embedding `"{doc.title} {doc.department} {chunk}"` ensures later chunks of multi-page study guides (such as `Deadlocks` inside `CS_305_Operating_Systems_Notes.txt`) stay discoverable by course code.
- **Accurate Follow-Up Handling:** Standalone 4-word questions (e.g., `"Explain deadlocks in CS-305"`) are no longer polluted with previous turns; only genuine follow-ups containing pronouns/continuations inherit prior context.

---

## 10. Real-Time Document Upload Notifications

- Uploading a document via `POST /api/documents/upload` automatically calls `notify_users_for_access_level()`:
  - `public` / `student` documents notify **all active Students and Faculty**.
  - `faculty` documents notify **Faculty only** (never leaking existence to students).
  - `admin` documents notify **Admins only**.
- Publishing an announcement or campus event via `POST /api/announcements` notifies active Students and Faculty.
- On the frontend, `NotificationBell.tsx` polls every 15 seconds while the tab is visible, listens for instant upload/publish events, shows a red unread badge count, marks items read on click, navigates directly to `/documents` or `/announcements`, and supports **Mark all read**.

---

## 11. UI/UX Design System & Frontend Pages

### Visual Theme — Dreamy Pastel iOS Light Glass
- **Color Palette:** Light pastel sky blue (`#E0F2FE`) → soft lavender (`#EDE9FE`) → subtle blush rose (`#FCE7F3`) aurora mesh backdrop with faint aqua mint highlights.
- **Glass Surfaces:** Translucent milky frosted-white glass cards (`rgba(255, 255, 255, 0.58)` with `backdrop-filter: blur(22px) saturate(165%)`), specular white borders, and soft indigo ambient shadows.
- **Navigation & Accents:** Silky royal-navy → indigo → violet Admin sidebar; vibrant ocean-blue → violet gradients on primary buttons, welcome hero banner, active navigation pills, and user chat bubbles.
- **Typography:** `Inter` (display/headings/body/labels) + `Red Hat Mono` (course codes, timestamps, document filenames, numeric metrics).
- **Login Portal (`/login`, `/register`):** Inspired by the referenced university portal layout — full-screen campus building background photo with subtle scrim, single centered frosted-glass card (`max-width: 430px`, `border-radius: 22px`), circular gold-rimmed **CampusGPT** emblem (`#e0ae00` ring), clean inputs with password visibility toggle, vibrant blue **`LOGIN >`** button, **`Forgot Password?`**, **`Sign In` / `Create Account`** tabs, and quick-fill **Student / Faculty / Admin** demo buttons.

### All 11 Implemented Screens
1. **Landing Page (`/`)** — Hero with live chat preview card & query handoff, capabilities strip, features grid, How It Works, role benefits, Campus Voices (Dakshin & Dr. Alan Mercer), mobile drawer, footer.
2. **Authentication (`/login`, `/register`)** — Frosted-glass campus portal card, login, registration, forgot-password flow, role-based redirect, quick demo buttons.
3. **Student / Faculty Dashboard (`/student`)** — Welcome banner (`Welcome back, Dakshin`), quick Ask AI bar, 4 quick-action cards, upcoming classes, deadlines, pinned important announcements, recent AI threads, quick resource links.
4. **AI Chat Assistant (`/chat`)** — Persistent thread sidebar + mobile thread chips, role-tailored suggested prompts, Markdown tables/bullets/italics rendering, expandable source citation chips, follow-up buttons, real clipboard copy, regenerate, thumbs-up/down feedback, Enter-to-send composer.
5. **Academic Information (`/academics`)** — Overview KPIs, **4 enrolled courses** (`CS-301`, `CS-305`, `MA-204`, `CS-309`), **5-day weekly timetable**, **4 midterm exams**, academic calendar highlights.
6. **Campus Resources (`/resources`)** — Searchable directory of **9 campus hubs** (Library, Laboratories, Departments, Hostel, Transportation, Cafeteria, Sports Facilities, Student Support, Placement Cell) with accessible detail modal (`role="dialog"`) and `"Ask AI More"` handoff.
7. **Announcements & Events (`/announcements`)** — Search, category filtering, empty state, priority-pinned notices, chronological events (`JAN 08`, `JAN 15`, `FEB 18`), plus Admin create/delete modal.
8. **Document Center (`/documents`)** — Category pills, live search, RBAC-filtered document table, extracted-text Preview modal, real authenticated file download.
9. **Admin Dashboard (`/admin`)** — Real DB KPIs, Popular Questions, Recent Activity & Feedback summary, Role-Based Access Directory with role switcher (self-downgrade protected).
10. **Knowledge Base Management (`/admin/knowledge-base`)** — Pastel glass drag-and-drop PDF/DOCX/TXT uploader with department/category/access-level controls, live entry counter, status filter, search, re-index/retry, error display, and delete.
11. **Analytics Dashboard (`/admin/analytics`)** — Real 24h active users, 30d queries, satisfaction %, KB answer rate, avg retrieval latency, 7-day trend bar chart, category breakdown bars, unanswered questions queue, and recent user feedback.

---

## 12. Security & Role-Based Access Control (RBAC)

- **Password Hashing:** Salted PBKDF2-SHA256 (`200,000` rounds) with constant-time comparison (`hmac.compare_digest`).
- **Stateless JWT Sessions:** HS256 signed tokens with configurable expiry (`ACCESS_TOKEN_EXPIRE_MINUTES=120`).
- **Strict RBAC Guards:** FastAPI `Depends(require_roles(...))` protects all admin endpoints, upload routes, re-index, delete, and user management; administrators cannot downgrade or deactivate themselves.
- **Permission-Aware RAG & Downloads:** Vector search, document listing, text previews, downloads, and upload notifications all enforce `access_level`.
- **Safe File Handling:** Allowlist validation (`.pdf`, `.docx`, `.txt`), empty-file & 15 MB size checks, UUID-prefixed filenames, resolved path-traversal validation.
- **XSS-Safe Rendering:** Custom React Markdown renderer avoids `dangerouslySetInnerHTML`.
- **Secret Hygiene:** Zero API keys or passwords hardcoded in frontend; `.env`, `*.db`, `chroma_db/`, `.venv/`, and `node_modules/` are excluded via `.gitignore`.

---

## 13. Knowledge Base & Seeded Official Content

10 clean official default documents are automatically created in `documents/` and indexed into the vector store on startup:

| # | Document | Department | Access Level | Content Covered |
| --- | --- | --- | --- | --- |
| 1 | `Campus_Library_Handbook.txt` | Library Services | `public` | Regular & 24/7 exam hours, borrowing limits, study pod booking |
| 2 | `Exam_Schedule_Spring_2027.txt` | Examination Cell | `student` | Spring midterm table (`CS-301`, `CS-305`, `MA-204`, `CS-309`), hall rules |
| 3 | `Academic_Regulations_2026.txt` | Registrar Office | `student` | 75% attendance policy, medical exemptions, timetable, add/drop deadline |
| 4 | `Admission_Hostel_Transport_Guide.txt` | Student Affairs | `public` | Admissions steps, hostel curfew & facilities, dining, shuttle routes, events |
| 5 | `Admin_Governance_Internal.txt` | Administration | `admin` | Confidential admin audit schedule & escalation hotline (`8899`) |
| 6 | `CS_301_Data_Structures_Notes.txt` | Computer Science | `student` | Big-O complexity table, trees/heaps, BFS/DFS/Dijkstra, DP, NP-completeness |
| 7 | `CS_305_Operating_Systems_Notes.txt` | Computer Science | `student` | Processes/threads, CPU scheduling, Coffman deadlocks, Banker's algorithm, paging |
| 8 | `MA_204_CS_309_Study_Guide.txt` | Computer Science | `student` | Bayes' theorem, distributions, hypothesis testing, SDLC/Agile, testing pyramid, SOLID |
| 9 | `Grading_Scholarships_Placement_IT.txt` | Student Affairs | `public` | CGPA grading table, merit/need scholarships, placements, CampusNet-5G Wi-Fi & IT helpdesk |
| 10 | `Faculty_Teaching_Guidelines.txt` | Academic Affairs | `faculty` | Office hours (4/week), CS faculty directory (`Dr. Kavya Nair`, etc.), grading deadlines, leave policy |

*Note: `backend/.env` is currently set to `CLEAR_UPLOADS_ON_RESTART=true` for clean demo testing so temporary uploaded test files auto-clear on backend restart. Change it to `false` when deploying for permanent document retention.*

---

## 14. Challenges Faced & Engineering Solutions

| Challenge | Root Cause | Solution Implemented |
| --- | --- | --- |
| **Python 3.15 native wheel gaps (`chromadb`)** | `chroma-hnswlib` lacked cp315 wheels on local Windows Python 3.15 | Built unified `vector_service.py` adapter using native ChromaDB in Docker (`python:3.12-slim`) with an automatic persistent NumPy cosine-similarity store locally (`chroma_db/`). |
| **Windows Application Control blocking DLLs** | Unsigned transitive DLLs (`xxhash`, `uuid_utils`) in `langchain_core` blocked locally | Added a pure-Python recursive character splitter fallback in `rag_service.py` preserving identical chunk size, overlap, and separator hierarchy. |
| **Follow-up expansion polluting 4-word questions** | `"Explain deadlocks in CS-305"` matched `len <= 4` and appended the prior turn | Restricted query expansion strictly to genuine short follow-ups with pronouns/continuations + prefixed embeddings with document title & department. |
| **Blank Important Announcements card** | `/api/announcements?limit=3` returned 3 newest events before client filtered notices out | Added server-side `?is_event=false` filtering, pinned `important` notices first, and sorted events chronologically (`JAN 08`, `JAN 15`, `FEB 18`). |
| **Duplicate citations & dangling bullets** | Multiple chunks from the same PDF/page appeared side by side; 420-char slice cut bullets | Deduplicated citations by `(document_id, page_number)` and trimmed incomplete trailing bullets. |
| **Raw `*italic*` asterisks & toast overlapping Send** | Markdown renderer lacked `*...*` support; bottom-right toast covered chat Send button | Added italic/horizontal-rule rendering to `MarkdownMessage.tsx` and moved toast to top-right below the sticky header. |
| **Cross-route hash scroll & sticky-header clipping** | `html { scroll-behavior: smooth }` interfered with route resets; 64px header overlapped anchors | Used instant top-scroll on non-hash route transitions, retried smooth scroll for async hash sections, and added `scroll-mt-20`. |
| **Table overflow at 790px–1280px** | Wide multi-column tables clipped `Actions` / `Download` / `Delete` | Made secondary columns responsive (`hidden md/lg/xl:table-cell`) and constrained filename widths with `truncate`. |
| **Git push hung on browser auth prompt** | Non-interactive terminal couldn't finish Git Credential Manager popup | Pushed all 90 tracked files cleanly via the connected official `gh` CLI Git Data API (fast-forward commit `e8ea609` on `main`). |

---

## 15. Testing, QA & Verification Results

### Automated Backend Integration Tests (`backend/tests/test_api.py`)
Command: `PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 backend\.venv\Scripts\python.exe -m pytest backend\tests\test_api.py -v`

| Test Suite | Result | Verified Coverage |
| --- | --- | --- |
| `test_health` | **PASS** | API health, active vector backend & provider reporting |
| `test_auth_flow_and_oauth2` | **PASS** | Register, duplicate `409`, wrong password `401`, JWT `/me`, OAuth2 `/token` |
| `test_rbac_protection_and_vector_permissions` | **PASS** | Student blocked (`403`) from admin/upload/analytics; confidential admin doc `8899` excluded from student RAG & included for admin |
| `test_rag_chat_citations_unanswered_and_feedback` | **PASS** | Library hours + citations, honest insufficient-info fallback, feedback & regenerate |
| `test_document_upload_lifecycle_and_validation` | **PASS** | `.exe` rejected (`400`), real TXT uploaded/indexed/previewed/downloaded/RAG-queried/re-indexed/deleted |
| `test_announcements_academics_and_analytics` | **PASS** | 4 courses, 4 exams, 9 resources, pinned notices, chronological events, admin self-downgrade `400`, real analytics & unanswered queue |
| `test_notifications_on_upload_and_rbac_scoping` | **PASS** | `public` upload notifies both Student & Faculty; `faculty` doc notifies Faculty only; mark-read & read-all |
| `test_ai_chat_subjects_faculty_greetings_and_live_db` | **PASS** | Tanglish greeting (`vanakkam`), live DB course/instructor table, `CS-305` deadlocks, `CS-301` Big-O, faculty handbook RBAC isolation |

**Result:** **8 / 8 Passed** (`3.93s`).

### Frontend Production Build
Command: `npm.cmd --prefix frontend run build`
- **Result:** **PASS** — TypeScript (`tsc -b`) + Vite (`vite build`) completed with **0 errors** (`dist/index.html 0.91 kB`, `dist/assets/index-*.css 33.58 kB`, `dist/assets/index-*.js 388.57 kB`).

### Live Browser QA (Desktop `1280×800`, Tablet `790×736`, Mobile `390×844`)
- Verified all 11 routes, modal accessibility (`role="dialog"`, `aria-modal="true"`), responsive tables, frosted pastel light glass theme contrast, DSU-inspired login card, real file upload → live Student & Faculty notification bells → RAG retrieval, and cleanup.
- **Result:** **22 / 22 checks PASS**, **0 console errors**, **0 failed HTTP requests (`4xx`/`5xx`)**.

---

## 16. Setup, VS Code Auto-Run & Deployment Guide

### Option A — One-Click VS Code Auto-Run
1. Open **`CampusGPT.code-workspace`** in VS Code (`File → Open Workspace from File...`).
2. Click **Allow** when prompted for *Allow Automatic Tasks* (or press **`Ctrl + Shift + B`**).
3. Both **Backend (`:8000`)** and **Frontend (`:5173`)** launch automatically in dedicated terminals.

### Option B — Windows Batch Launcher
Double-click **`start_campusgpt.bat`** (or run `.\start_campusgpt.bat` in PowerShell) to launch both servers and open `http://127.0.0.1:5173/` automatically.

### Option C — Manual Local Terminals
```powershell
# Terminal 1 — FastAPI Backend
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000

# Terminal 2 — React Frontend
cd frontend
npm.cmd run dev
```

### Option D — Docker Compose (PostgreSQL 16 + Native ChromaDB + Nginx)
```powershell
copy .env.example .env
# Set a strong JWT_SECRET_KEY and optional GEMINI_API_KEY / OPENAI_API_KEY
docker compose up --build
```

### Demo Credentials (Override via `SEED_DEMO_DATA=false` in `.env` for production)
| Role | Email | Password |
| --- | --- | --- |
| **Student** | `dakshin@university.edu` | `Student@123` |
| **Faculty** | `e.vance@university.edu` | `Faculty@123` |
| **Admin** | `a.mercer@university.edu` | `Admin@123` |

### Enabling Optional Live LLM Generation
Add either key to `backend/.env` and restart the backend:
```env
# Google Gemini
LLM_PROVIDER=gemini
EMBEDDING_PROVIDER=gemini
GEMINI_API_KEY=your_gemini_api_key_here

# Or OpenAI
LLM_PROVIDER=openai
EMBEDDING_PROVIDER=openai
OPENAI_API_KEY=your_openai_api_key_here
```

---

## 17. Limitations & Future Enhancements

1. **External LLM Key:** In the current local demo without an API key, responses use grounded local retrieval + live SQL tables. Adding a personal `GEMINI_API_KEY` or `OPENAI_API_KEY` unlocks open-ended generative tutoring in both English and Tanglish.
2. **Voice Input & Text-to-Speech:** Integrate Web Speech API / Whisper for hands-free campus voice queries.
3. **Real Email / WhatsApp / Push Notifications:** Connect SMTP or Firebase Cloud Messaging to mirror in-app upload & exam alerts to student phones/email.
4. **Google OAuth2 University SSO & Password Reset Email:** Complete end-to-end SSO verification and tokenized reset links via SMTP.
5. **OCR for Scanned PDFs:** Add Tesseract / Vision OCR so scanned circulars become searchable inside the Knowledge Base.
6. **Student-Specific SIS Integration:** Connect real ERP/LMS APIs (attendance, internal marks, fee receipts, hall tickets) per student register number.
7. **Streaming Token Responses (SSE):** Stream LLM responses word-by-word for lower perceived latency.

---

## 18. Conclusion

**CampusGPT** delivers a complete, tested, security-hardened, and visually refined full-stack university AI assistant tailored for students, faculty, and administrators. Built cleanly with **React, TypeScript, Vite, Tailwind CSS, FastAPI, SQLAlchemy, LangChain, ChromaDB/persistent vector search, JWT RBAC, and real-time notifications**, the project successfully demonstrates practical Generative AI, Retrieval-Augmented Generation, full-stack systems architecture, automated testing, and deployment readiness for academic evaluation and real-world campus demos.

---

*Prepared for **Dakshin (B.Tech IT)** — CampusGPT Project Repository: [https://github.com/Dakshin7817/CampusGPT](https://github.com/Dakshin7817/CampusGPT)*
