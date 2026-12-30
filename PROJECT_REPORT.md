# CampusGPT — Intelligent University AI Assistant

## Full Updated Project Report (Version 2.1 — Live Deployed Edition)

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
| **Report Version & Date** | **Version 2.1 (Live Deployed Edition)** — December 30, 2026 |
| **Live Production URL** | **[https://campusgpt-tau.vercel.app](https://campusgpt-tau.vercel.app)** (Public — Frontend + FastAPI + Gemini 3.5) |
| **Source Repository** | [github.com/Dakshin7817/CampusGPT](https://github.com/Dakshin7817/CampusGPT) |
| **Commit Reference** | `b177076a011a983f5f62463b973597fa13842b21` (`main` branch, includes `50cb64e` & `dfff2b7`) |
| **Vercel Deployment ID** | `dpl_Ds6761DD2s32zr3iRi59h3QecbbY` (`READY`, `iad1`, public access enabled) |

---

## Table of Contents

1. [Abstract](#1-abstract)
2. [Problem Statement & Objectives](#2-problem-statement--objectives)
3. [Scope & Target Users](#3-scope--target-users)
4. [Technology Stack](#4-technology-stack)
5. [System Architecture](#5-system-architecture)
6. [Module-by-Module Implementation](#6-module-by-module-implementation)
7. [Database Schema Design (17 Tables)](#7-database-schema-design-17-tables)
8. [REST API Reference (13 Routers)](#8-rest-api-reference-13-routers)
9. [Retrieval-Augmented Generation (RAG) & Vision Pipeline](#9-retrieval-augmented-generation-rag--vision-pipeline)
10. [Creative AI Suite (5 Flagship Modules)](#10-creative-ai-suite-5-flagship-modules)
11. [Faculty Attendance, Live QR & Circular Rings](#11-faculty-attendance-live-qr--circular-rings)
12. [Admin Timetable Upload & Visual Grid Editor](#12-admin-timetable-upload--visual-grid-editor)
13. [Real-Time Notifications & Global Search](#13-real-time-notifications--global-search)
14. [UI/UX Design System, 3D Glass & All 18 Routes](#14-uiux-design-system-3d-glass--all-18-routes)
15. [Security & Role-Based Access Control (RBAC)](#15-security--role-based-access-control-rbac)
16. [Knowledge Base & Seeded Official Content](#16-knowledge-base--seeded-official-content)
17. [Challenges Faced & Engineering Solutions](#17-challenges-faced--engineering-solutions)
18. [Testing, Live E2E QA & Verification Results](#18-testing-live-e2e-qa--verification-results)
19. [Cloud Production Deployment (Vercel Services Beta)](#19-cloud-production-deployment-vercel-services-beta)
20. [Setup, VS Code Auto-Run & Local Guide](#20-setup-vs-code-auto-run--local-guide)
21. [Limitations & Future Enhancements](#21-limitations--future-enhancements)
22. [Conclusion](#22-conclusion)

---

## 1. Abstract

**CampusGPT (Version 2.0)** is an advanced, full-stack, role-based university AI assistant developed by **Dakshin (B.Tech IT)**. It unifies academic information, real-time attendance, personalized exam preparation, career coaching, document intelligence, and administrative automation into one responsive platform powered by **Google Gemini (`gemini-3.5-flash-lite`)** and **3072-dimensional semantic embeddings (`gemini-embedding-001`)**.

The platform pairs a **React 18 + TypeScript + Vite + Tailwind CSS** frontend featuring **dual glass themes (Dreamy Pastel iOS Light Glass & Midnight Glass Dark Mode)** and **subtle Apple VisionOS-style 3D hover tilt & depth micro-interactions** with a modular **Python FastAPI + SQLAlchemy** backend spanning **13 REST routers** and **17 relational ORM tables**.

Beyond a cited **RAG Chatbot** with **SSE streaming, voice input/output, and photo/image inch-by-inch analysis** (Gemini Vision + offline **Windows WinRT OCR** fallback), Version 2.0 delivers: **Faculty Attendance Register with Live QR Check-In & Circular Subject Rings**, **Smart Study Studio (Deep Researched Notes, Summary, MCQ Quiz, 3D Flip Flashcards, Photo OCR & Interactive SVG Mind Maps)**, **AI Exam Paper & Mock Viva Voice Evaluator**, **Smart Exam Countdowns & Personalized Day-by-Day Study Planner**, **AI Placement Resume ATS Reviewer**, **GPA/CGPA & Study Task Tracker**, **Admin Bulk Timetable Upload (CSV/PDF/DOCX/TXT) & Visual Weekly Grid Editor**, **`Ctrl+K` Global Search**, and **Account Profile/Password/Avatar management**.

---

## 2. Problem Statement & Objectives

### Problem Statement
- Students juggle fragmented portals, PDFs, timetables, notice boards, and unorganized lecture photos while preparing for exams and placements.
- Faculty spend excessive time taking roll calls manually, answering repetitive syllabus questions, and drafting lecture guides, quizzes, and viva questions.
- Administrators lack a single live workspace to upload/edit weekly timetables, publish notices, monitor unanswered AI queries, and enforce role-based access control.
- Generic AI chatbots hallucinate institutional policies and cannot integrate with live university databases, attendance records, or role-restricted handbooks.

### Core Objectives (All Achieved in v2.0)
1. Deliver a unified **18-route web platform** tailored for **Students, Faculty, and Administrators**.
2. Integrate **live Google Gemini (`gemini-3.5-flash-lite`) + Vision + `gemini-embedding-001` (3072-dim)** with graceful offline fallbacks (local NumPy cosine vector store + **Windows WinRT OCR**).
3. Support **inch-by-inch photo/notes/slide analysis** inside both **AI Chat** and **Smart Study Studio** for Students and Faculty.
4. Digitize attendance with a **Faculty Register (all subjects), Edit auto-scroll, Live QR Check-In (6-char code + 90s timer), Circular Progress Rings, and Safe Skip / Recovery Calculator**.
5. Ship a **5-module Creative AI Suite** (Mind Maps, Exam Paper Generator, Voice Mock Viva Evaluator, Personalized Study Planner, Placement Resume ATS Coach).
6. Enable **Admin Bulk Timetable Upload (CSV/PDF/DOCX/TXT with Gemini parsing)** + **Visual Weekly Grid Editor** + full Academics CRUD.
7. Maintain **strict JWT + RBAC security**, real database-backed analytics, **14/14 automated pytest suites**, and **0-error production builds**.

---

## 3. Scope & Target Users

| User Role | Portal Capabilities | Document Access Scope |
| --- | --- | --- |
| **Student** | Dashboard with live circular attendance rings, Gemini AI Chat (streaming, voice, photo notes), Smart Study Studio (notes/quiz/flashcards/mind maps/photo OCR), Exam & Viva Voice Lab, Study Planner, Career Resume ATS Coach, Live QR Check-In, Attendance Calculator, GPA/CGPA & Task Tracker, Academics, Resources, Docs & Notices | `public`, `student` |
| **Faculty** | All student study & AI tools plus **Faculty Attendance Register (all subjects)**, **Live QR Class Check-In Generator**, Session History **Edit**, Faculty Lecture Guides & Teaching Notes (audience toggle), faculty handbooks & material uploads | `public`, `student`, `faculty` |
| **Administrator** | Dedicated royal-indigo Admin Console: **Manage Timetable (CSV/PDF/DOCX/TXT upload + visual Mon–Sat grid)**, **Manage Academics CRUD** (courses, exams, deadlines, calendar, resources), Attendance Register, Knowledge Base Management (upload/re-index/delete), Announcements/Events publishing, User role/status management, Feedback & real Analytics | `public`, `student`, `faculty`, `admin` |

---

## 4. Technology Stack

| Layer | Technologies Used | Purpose |
| --- | --- | --- |
| **Frontend** | React 18, TypeScript 5.7, Vite 6, Tailwind CSS 3.4, React Router 6, Axios, Lucide React, `qrcode.react` | Responsive 18-route SPA, dual glass themes, VisionOS-style 3D tilt, scannable QR SVGs, interactive Mind Map SVG |
| **Backend** | Python (3.15 local / 3.12 Docker), FastAPI, Pydantic v2, Pydantic Settings, Uvicorn | 13 modular REST routers, validation, SSE streaming, automatic Swagger docs (`/docs`) |
| **Database / ORM** | SQLAlchemy 2, PostgreSQL 16 (Docker/prod), SQLite (zero-config local dev) | **17 normalized relational ORM tables** with safe automatic schema column migration |
| **AI & LLM** | Google GenAI SDK (`google-genai` — **`gemini-3.5-flash-lite`**), OpenAI SDK (`openai` optional), LangChain text splitters | Conversational English/Tanglish RAG, Vision analysis, Mind Maps, Exam Papers, Viva scoring, Study Plan, ATS Review, PDF timetable parsing |
| **Embeddings & Vector Store** | **`gemini-embedding-001` (3072-dim)** + ChromaDB (Docker) / Persistent NumPy cosine store (`chroma_db/`) | Semantic RBAC-filtered document retrieval (`19 chunks × 3072`) |
| **Document & OCR** | `pypdf`, `python-docx`, `python-multipart`, **Windows built-in WinRT OCR (`Windows.Media.Ocr`)** | PDF/DOCX/TXT extraction + pure-Python image header parser + offline OCR fallback |
| **Browser APIs** | Server-Sent Events (SSE), Web Speech Recognition (`en-IN`), Web Speech Synthesis (TTS) | Live token streaming, hands-free voice chat & oral mock viva exams |
| **Auth & Security** | Salted PBKDF2-SHA256 (`200,000` iterations), PyJWT (`HS256`), OAuth2 Bearer | Secure hashing, stateless JWT sessions, strict RBAC & safe path-traversal guards |
| **DevOps & QA** | Git, GitHub (`gh` CLI), Docker Compose, Nginx, `pytest`, VS Code workspace/tasks | Automated 14-test suite, one-click startup, version control (`50cb64e`) |

---

## 5. System Architecture

```mermaid
flowchart LR
    U["Browser (Student / Faculty / Admin)"] --> FE["React + TS + Vite SPA\n(Dual Glass + 3D Tilt + QR)"]
    FE -->|"REST + SSE + JWT"| API["FastAPI Backend (:8000)\n(13 Modular Routers)"]
    API --> SEC["JWT + RBAC Security\n(PBKDF2-SHA256)"]
    API --> DB[("PostgreSQL 16 / SQLite\n(17 ORM Tables)")]
    API --> GEM["Google Gemini 3.5 Flash Lite\n(Chat / Vision / JSON Suite)"]
    API --> VDB[("ChromaDB / Persistent\nNumPy Store (3072-d)")]
    API --> OCR["Windows WinRT OCR\n(Offline Image Fallback)"]
    API --> NOTIF["Notification Service\n(Docs / Notices / Attendance)"]
```

### Repository Structure

```text
CampusGPT/
├── frontend/
│   ├── public/images/          # Campus visual assets & default avatars
│   ├── src/
│   │   ├── components/         # PortalLayout, AttendanceRing, TiltCard, MindMapView,
│   │   │                       # CommandPalette, NotificationBell, SettingsModal, MarkdownMessage, Badge, BrandLogo
│   │   ├── context/            # AuthContext, ThemeContext, ToastContext
│   │   ├── lib/                # Axios client + JWT interceptor (api.ts)
│   │   ├── pages/              # 18 route views (incl. Attendance, StudyStudio, ExamLab, Planner, Career, AdminAcademics)
│   │   ├── App.tsx             # React Router v6 definitions
│   │   └── index.css           # Pastel Light Glass, Midnight Glass Dark Mode & VisionOS 3D tokens
│   └── package.json            # Includes qrcode.react
├── backend/
│   ├── app/
│   │   ├── core/               # config.py, security.py
│   │   ├── database/           # connection.py, models.py (17 tables), seed.py
│   │   ├── routers/            # 13 routers: auth, chat, documents, academics, announcements, admin,
│   │   │                       # analytics, notifications, attendance, tasks, study, search, creative
│   │   ├── schemas/            # Pydantic v2 DTOs
│   │   ├── services/           # document, embedding, vector, llm, rag, vision, study, creative
│   │   └── main.py             # FastAPI entry, CORS, lifespan seeding & safe column migrations
│   ├── tests/test_api.py       # 14 automated pytest integration suites
│   └── requirements.txt
├── documents/                  # 10 seeded official university handbooks & study guides
├── docker-compose.yml          # PostgreSQL 16 + FastAPI + React/Nginx stack
├── PROJECT_REPORT.md           # Full project report source (v2.0)
├── CampusGPT_Project_Report.pdf
└── README.md
```

---

## 6. Module-by-Module Implementation

### Core Frontend Components (`frontend/src/components/`)
- **`AttendanceRing.tsx`** — Reusable SVG circular progress ring with dynamic emerald/amber/rose health thresholds, smooth stroke-dashoffset animation, inverted white hero variant, and automatic **Midnight Glass dark-mode contrast adaptation**.
- **`TiltCard.tsx`** — Lightweight 60fps Apple VisionOS-style **3D glass pointer-tilt** (`perspective(950px) rotateX/Y ±4.5°`) with moving radial specular glare and `prefers-reduced-motion` support.
- **`MindMapView.tsx`** — Interactive curved Bezier **SVG Mind Map viewer** with clickable nodes, detail popover card, zoom (`65%–150%`), and **one-click SVG export**.
- **`CommandPalette.tsx`** — Global **`Ctrl+K` / `Cmd+K` Quick Search** querying pages, live courses, documents, notices, events, campus resources, chats, and study notes.
- **`SettingsModal.tsx`** — Tabbed modal for **Profile editing** (name, department, semester), **Avatar photo upload**, **Password change**, **Pastel Light / Midnight Glass theme toggle**, and portal preferences.
- **`NotificationBell.tsx`** — Real-time bell with unread badge, 15s polling, mark-as-read navigation, and **Mark all read**.
- **`MarkdownMessage.tsx`** — XSS-safe Markdown renderer supporting headings, bold/italic, code, lists, rules, and academic pipe tables.

### Core Backend Services (`backend/app/services/`)
- **`llm_service.py`** — Calls **`gemini-3.5-flash-lite`** (or OpenAI / local grounded synthesis fallback) with warm natural English & Tanglish tutoring prompts and strict grounding rules.
- **`embedding_service.py`** — Calls **`gemini-embedding-001` (3072-dim)** with deterministic 512-dim hashing + 30+ academic synonym fallback.
- **`vector_service.py`** — Unified **ChromaDB / Persistent NumPy cosine store** enforcing RBAC `access_level` filtering.
- **`vision_service.py`** — Pure-Python PNG/JPEG/WEBP dimension inspector, **Gemini Vision inch-by-inch analyzer**, and verified offline **Windows WinRT `OcrEngine`** fallback (`AsRandomAccessStream` + `Bgra8` conversion) enriched with Knowledge Base cross-references.
- **`study_service.py`** — Deep multi-section researched notes, high-yield summaries, interactive MCQ quiz generator, and flashcard generator for both **Student** and **Faculty** audiences.
- **`creative_service.py`** — Structured JSON Gemini generators for **Mind Maps**, **Model University Question Papers**, **Mock Viva Questions & `/10` Evaluators**, **Personalized Study Plans**, and **ATS Placement Resume Reviews**.

---

## 7. Database Schema Design (17 Tables)

| # | Table | Purpose | Key Columns & Relationships |
| --- | --- | --- | --- |
| 1 | `roles` | Canonical roles | `id`, `name` (`student`/`faculty`/`admin`), `description` |
| 2 | `users` | Accounts & avatars | `id`, `email` (unique), `full_name`, `password_hash`, `role_id` (FK), `department`, `semester`, `avatar_url`, `is_active`, `created_at` |
| 3 | `conversations` | Persistent chat threads | `id`, `user_id` (FK), `title`, `created_at`, `updated_at` |
| 4 | `chat_messages` | Messages & photo attachments | `id`, `conversation_id` (FK), `role`, `content`, `citations_json`, `follow_ups_json`, `category`, `answered`, `retrieval_ms`, `provider_used`, `feedback`, `attachment_url`, `attachment_name` |
| 5 | `documents` | Uploaded KB documents | `id`, `title`, `filename`, `file_path`, `mime_type`, `file_size`, `department`, `category`, `access_level`, `status`, `chunk_count`, `uploaded_by_id` (FK) |
| 6 | `document_chunks` | Indexed chunk audit log | `id`, `document_id` (FK), `chunk_index`, `page_number`, `content_preview`, `token_estimate` |
| 7 | `announcements` | Notices & campus events | `id`, `title`, `body`, `category`, `is_event`, `event_date`, `location`, `priority`, `created_at` |
| 8 | `courses` | Academic courses | `id`, `code` (unique), `name`, `instructor`, `credits`, `department`, `semester`, `attendance_pct`, `description` |
| 9 | `schedule_items` | Timetable, exams, deadlines, calendar | `id`, `kind`, `course_code`, `title`, `day_or_date`, `time_range`, `location`, `status` |
| 10 | `campus_resources` | 9 Campus service hubs | `id`, `name` (unique), `category`, `hours`, `summary`, `details`, `contact`, `icon` |
| 11 | `user_feedback` | Message ratings | `id`, `message_id` (FK), `user_id` (FK), `rating`, `comment`, `created_at` |
| 12 | `usage_logs` | Real analytics events | `id`, `user_id` (FK), `event_type`, `category`, `query_text`, `answered`, `latency_ms`, `doc_hits` |
| 13 | `notifications` | Real-time bell alerts | `id`, `user_id` (FK), `title`, `message`, `category`, `link`, `document_id` (FK), `is_read` |
| 14 | `attendance_records` | Faculty-marked attendance | `id`, `student_id` (FK), `course_id` (FK), `date`, `status` (`present`/`absent`/`late`/`excused`), `marked_by_id` (FK), `note`, unique `(student_id, course_id, date)` |
| 15 | `attendance_qr_sessions` | Live QR check-in codes | `id`, `course_id` (FK), `date`, `code` (6-char unique), `created_by_id` (FK), `is_active`, `expires_at` |
| 16 | `student_tasks` | Personal study tasks | `id`, `user_id` (FK), `title`, `course_code`, `due_date`, `priority`, `completed`, `notes` |
| 17 | `study_notes` | Saved notes, quizzes, flashcards & photo analyses | `id`, `user_id` (FK), `title`, `source_type`, `document_id` (FK), `mode`, `audience`, `content_md`, `structured_json`, `image_url` |

---

## 8. REST API Reference (13 Routers)

| Router | Method & Endpoint | Access | Description |
| --- | --- | --- | --- |
| **Health** | `GET /api/health` | Public | Server health, vector store, active LLM (`gemini`) & embeddings (`gemini`) |
| **Auth** | `POST /api/auth/register`, `login`, `token` | Public | Registration, JSON login, Swagger OAuth2 token |
| | `GET /api/auth/me` · `PATCH /profile` · `POST /change-password` | Auth | Profile lookup, update & secure password change |
| | `POST /api/auth/avatar` · `GET /avatars/{filename}` | Auth / Public | Safe user avatar photo upload & serving |
| **Chat** | `GET/POST/DELETE /api/chat/conversations` | Owner | Persistent conversation threads |
| | `POST /conversations/{id}/messages` | Owner | Standard RAG + live-DB turn |
| | `POST /conversations/{id}/messages/stream` | Owner | **Real SSE word-by-word streaming** (`meta` → `delta` → `done`) |
| | `POST /conversations/{id}/messages/image` | Owner | **Photo/image upload → inch-by-inch Vision/OCR notes** |
| | `GET /api/chat/attachments/{filename}` | Public | Safe attachment media serving |
| | `POST /messages/{id}/feedback` · `regenerate` | Owner | Thumbs rating & re-generation |
| **Documents** | `GET /api/documents` · `POST /upload` · `POST /{id}/reindex` · `DELETE /{id}` | RBAC | Upload PDF/DOCX/TXT, preview, download, re-index & notify |
| **Academics** | `GET /api/academics/{overview,courses,timetable,exams,deadlines,calendar,resources}` | Auth/Public | Live academic & campus data |
| | `POST/PUT/DELETE /api/academics/{courses,schedule,resources}` | Admin | Full Admin CRUD synced across app & AI Chat |
| | `POST /api/academics/timetable/upload` | Admin | **Bulk CSV/PDF/DOCX/TXT upload** (Gemini-parsed) + replace toggle + student/faculty notification |
| **Attendance** | `GET /api/attendance/courses` · `GET /my` | Auth | Subject list & student live stats + Safe Skip / Recovery math |
| | `GET /roster` · `POST /mark` · `GET /history` | Faculty/Admin | Roster marking, bulk upsert, session history & absent alerts |
| | `POST /qr/start` · `GET /qr/active` · `POST /qr/stop/{id}` | Faculty/Admin | Live 90s QR attendance session & checked-in list |
| | `POST /api/attendance/qr/checkin` | Auth | Student 6-character live QR check-in |
| **Tasks** | `GET/POST/PATCH/DELETE /api/tasks` | Owner | Personal assignment & study task tracker CRUD |
| **Study** | `POST /api/study/generate` · `POST /analyze-image` · `GET/DELETE /notes` | Auth | Researched notes, summary, quiz, flashcards & photo OCR library |
| **Creative AI** | `POST /api/creative/mindmap` | Auth | Interactive Mind Map JSON tree |
| | `POST /api/creative/exam-paper` | Auth | University-pattern model exam paper + answer key |
| | `POST /api/creative/viva/{question,evaluate}` | Auth | Spoken viva examiner & `/10` scorer |
| | `GET /countdowns` · `POST /study-plan` | Auth | Live exam countdowns & personalized day-by-day schedule |
| | `POST /api/creative/resume-review` | Auth | Multipart PDF/DOCX/TXT ATS score, rewrites & mock interview Qs |
| **Search** | `GET /api/search?q=...` | Auth | RBAC-aware global quick search for `Ctrl+K` |
| **Other** | `/api/announcements`, `/api/notifications`, `/api/admin/*`, `/api/analytics/summary` | RBAC | Notices/events, real-time bell alerts, user management & real analytics |

---

## 9. Retrieval-Augmented Generation (RAG) & Vision Pipeline

```mermaid
flowchart TD
    A["PDF / DOCX / TXT Upload"] --> B["Extract Pages & Recursive Chunk (750/120)"]
    B --> C["Gemini Embedding 001 (3072-dim)"]
    C --> D["Persistent Vector Store + access_level"]

    Q["User Text / Voice / Photo Query"] --> T{"Photo Attached?"}
    T -->|Yes| V["Gemini 3.5 Flash Lite Vision\n(or Offline Windows WinRT OCR)"]
    T -->|No| R["Embedding + RBAC Vector Search\n+ Live SQL Table Lookup"]
    V --> R
    R --> G["Gemini 3.5 Flash Lite Synthesis\n(English / Tanglish + Citations)"]
    G --> S["SSE Stream (meta → delta → done)\n+ Unanswered Logging"]
```

- **Live Performance Tuning:** Upgraded from `gemini-2.5-flash` (retired 404 for new keys) and `gemini-3.5-flash` (`68.1s`) to **`gemini-3.5-flash-lite`** (**4.6× faster**) paired with **`gemini-embedding-001` (3072-dim)** (`19 chunks × 3072`).
- **Offline Vision Safety Net:** When running without an external API key, `vision_service.py` invokes Windows built-in `Windows.Media.Ocr` via `AsRandomAccessStream` + `Bgra8` conversion to read printed lines accurately offline.

---

## 10. Creative AI Suite (5 Flagship Modules)

1. **Interactive Mind Map Generator (`/study-studio` → `Mind Map`):** Gemini builds a 4–6 branch radial/tree JSON rendered as a curved Bezier SVG (`MindMapView.tsx`) with clickable node detail popovers, zoom controls, and **SVG export**.
2. **AI Exam Paper Generator (`/exam-lab` → `Question Paper`):** Produces university-style **Part A (5×2 marks), Part B (3×10 marks), and Part C (1×16-mark Case Study)** with **Show/Hide Answer Key** toggle and **Print/PDF**.
3. **Mock Viva Voice Simulator (`/exam-lab` → `Mock Viva Voice`):** Reads the examiner's question aloud via Web Speech TTS; student answers via **microphone (English/Tanglish)** or text; receives a **`/10` circular score ring**, Strengths, Improvements, and Ideal Model Answer.
4. **Smart Exam Countdown & AI Study Planner (`/planner`):** Computes real **`days_left`** from DB exam dates, detects weak attendance (`<75%`) subjects and pending tasks, and generates a personalized **day-by-day study timetable**.
5. **AI Placement Resume & Interview Coach (`/career`):** Parses uploaded PDF/DOCX/TXT resumes and returns an **ATS Readiness Circular Ring (`0–100`)**, Strengths, Missing Keywords, Section Score Bars, **Before → After bullet rewrites**, and tailored mock interview Qs linking directly to the **Mock Viva Voice Lab**.

---

## 11. Faculty Attendance, Live QR & Circular Rings

- **Faculty Attendance Register (`/attendance`):** Select any course (`CS-301`, `CS-305`, `MA-204`, `CS-309`) & date, toggle **Present / Absent / Late / Excused**, bulk **Mark All Present / Absent**, add remarks, save (auto-notifies absent students!), and click **`Edit`** on any row in **Recent Attendance Sessions** for instant smooth auto-scroll, blue highlight ring, **`Editing`** badge, and reload.
- **QR Code Live Class Check-In:** Faculty clicks **`Start Live QR`** to display a scannable `QRCodeSVG` (`?checkin=XXXXXX`), giant **6-character code**, **90-second live countdown**, and real-time checked-in student list polling every 3s. Students enter the code (or scan) to mark themselves **Present** instantaneously.
- **Student Circular Progress Rings (`/student` & `/attendance`):** Reusable SVG `AttendanceRing.tsx` displays overall (`92% OVERALL`) and **every individual subject's percentage inside a circular progress ring** (green `≥75%`, amber `65–74%`, rose `<65%`) with **Safe Skip / Recovery Calculator** math and glowing dark-mode text contrast.

---

## 12. Admin Timetable Upload & Visual Grid Editor

Accessible via Admin Sidebar → **`Manage Timetable`** (`/admin/academics?tab=timetable`):
- **Bulk Upload (`POST /api/academics/timetable/upload`):** Supports **`CSV`, `PDF`, `DOCX`, and `TXT`** files, **Gemini AI structured extraction** for PDFs/DOCX/TXT, one-click **`Sample CSV`** template download, **`Replace existing weekly classes`** toggle, and automatic **notification bell broadcast** to all active Students & Faculty.
- **Visual Mon–Sat Grid Editor:** Quick **`+ Add`** button per day, **Edit (pencil)** and **Delete (trash)** controls on every class card, synced instantaneously to `/academics#timetable`, dashboards, and AI Chat live-DB lookups.

---

## 13. Real-Time Notifications & Global Search

- **Notifications (`NotificationBell.tsx`):** Fires automatically on **Document Uploads** (scoped strictly by `access_level`), **Announcements/Events**, **Absent Attendance Marks**, and **Timetable Updates** — polling every 15s with unread badge and **Mark all read**.
- **Global Search (`CommandPalette.tsx`, `Ctrl+K`):** Searches navigation links, courses, documents, notices, events, resources, saved conversations, and study notes simultaneously with one-click **"Ask CampusGPT AI"** handoff.

---

## 14. UI/UX Design System, 3D Glass & All 18 Routes

- **Dual Glass Theme (`ThemeContext.tsx`):** Switch cleanly between **Dreamy Pastel iOS Light Glass** (`#E0F2FE → #EDE9FE → #FCE7F3`) and **Midnight Glass Dark Mode** (`#0B1120 → #111827 → #1E1B4B`) with persisted `localStorage`.
- **Apple VisionOS-Style 3D Micro-Interactions (`TiltCard.tsx`, `index.css`):** Subtle 60fps pointer tilt (`±4.5°`), moving radial specular glare, layered elevation shadows, and tactile button press feedback — zero WebGL bloat, fully honoring `prefers-reduced-motion: reduce`.
- **All 18 Active Routes:** `/`, `/login`, `/register`, `/student`, `/chat`, `/study-studio`, `/exam-lab`, `/planner`, `/career`, `/attendance`, `/tools`, `/academics`, `/resources`, `/announcements`, `/documents`, `/admin`, `/admin/academics`, `/admin/knowledge-base`, `/admin/analytics`.

---

## 15. Security & Role-Based Access Control (RBAC)

- Salted **PBKDF2-SHA256 (`200,000` rounds)** + **HS256 JWT** sessions.
- Strict `Depends(require_roles(...))` across all Admin, Faculty Attendance, QR start/stop, Upload, and Academics CRUD endpoints.
- RBAC-filtered vector retrieval, document previews/downloads, global search, and upload notifications.
- Safe UUID-prefixed file handling, extension allowlists, size limits, and path-traversal checks.
- **Secret Hygiene:** `backend/.env` (containing the Gemini API key), `*.db`, `chroma_db/`, `documents/chat_media/`, and `documents/avatars/` are strictly excluded via `.gitignore` and **never pushed to GitHub**.

---

## 16. Knowledge Base & Seeded Official Content

10 official default handbooks and study guides are automatically indexed into the vector store with **Gemini 3072-dim embeddings (`19 chunks`)**:
1. `Campus_Library_Handbook.txt` (`public`)
2. `Exam_Schedule_Spring_2027.txt` (`student`)
3. `Academic_Regulations_2026.txt` (`student`)
4. `Admission_Hostel_Transport_Guide.txt` (`public`)
5. `Admin_Governance_Internal.txt` (`admin` — confidential)
6. `CS_301_Data_Structures_Notes.txt` (`student`)
7. `CS_305_Operating_Systems_Notes.txt` (`student`)
8. `MA_204_CS_309_Study_Guide.txt` (`student`)
9. `Grading_Scholarships_Placement_IT.txt` (`public`)
10. `Faculty_Teaching_Guidelines.txt` (`faculty`)

---

## 17. Challenges Faced & Engineering Solutions

| Challenge | Root Cause | Solution Implemented |
| --- | --- | --- |
| **`gemini-2.5-flash` returned `404 NOT_FOUND`** | Model retired for new Gemini API keys | Listed key's live models and upgraded to **`gemini-3.5-flash-lite`** + **`gemini-embedding-001` (3072-dim)** (`config.py` + `.env`) and re-indexed all 10 docs. |
| **`gemini-3.5-flash` latency (`68.1s`)** | Deep reasoning default slowed chat turns | Benchmarked and switched to **`gemini-3.5-flash-lite`** (**4.6× faster** at `14.6s` with crisp Tanglish quality). |
| **Offline Windows OCR failed (`StorageFile` exception)** | WinRT async file loader failed in restricted runtime | Switched to `[System.IO.File]::OpenRead` + `AsRandomAccessStream` + `SoftwareBitmap::Convert(Bgra8, Premultiplied)` — **verified reading PNG text offline**. |
| **Dark-mode ring contrast looked dim** | Hardcoded dark emerald/amber text inside SVG rings | Connected `AttendanceRing.tsx` to `ThemeContext` so dark mode renders glowing `#6EE7B7` / `#FCD34D` / `#FDA4AF` text & labels. |
| **Attendance `Edit` button appeared unresponsive** | Only called `setDate(h.date)` silently without scroll/feedback | Added `handleEditSession` setting course+date, reloading roster, smooth-scrolling up, flashing highlight ring, showing toast & **`Editing`** row badge. |
| **Transient `400` on date input clear** | `useEffect` queried `/roster?date=` while input was blank | Added `/^\d{4}-\d{2}-\d{2}$/.test(date)` guard before firing roster requests. |
| **Python 3.15 wheel gaps (`chromadb`)** | `chroma-hnswlib` lacked cp315 wheels locally | Unified `vector_service.py` using native ChromaDB in Docker (`python:3.12-slim`) with persistent NumPy cosine fallback locally. |

---

## 18. Testing, Live E2E QA & Verification Results

### Automated Backend Integration Suite (`backend/tests/test_api.py`)
Command: `$env:PYTEST_DISABLE_PLUGIN_AUTOLOAD="1"; backend\.venv\Scripts\python.exe -m pytest backend\tests\test_api.py -v`

| Test Suite | Result | Verified Coverage |
| --- | --- | --- |
| `test_health` | **PASS** | API health, vector backend & provider status |
| `test_auth_flow_and_oauth2` | **PASS** | Register, `409` dup, `401` bad login, JWT `/me`, OAuth2 `/token` |
| `test_rbac_protection_and_vector_permissions` | **PASS** | Student `403` guards; confidential admin doc `8899` excluded |
| `test_rag_chat_citations_unanswered_and_feedback` | **PASS** | Library hours + citations, fallback, feedback & regenerate |
| `test_document_upload_lifecycle_and_validation` | **PASS** | `.exe` blocked, TXT upload/index/preview/download/RAG/re-index/delete |
| `test_announcements_academics_and_analytics` | **PASS** | Courses, exams, resources, pinned notices, events, real analytics |
| `test_notifications_on_upload_and_rbac_scoping` | **PASS** | RBAC-scoped upload notifications & mark-read |
| `test_ai_chat_subjects_faculty_greetings_and_live_db` | **PASS** | Tanglish greeting, live DB tables, `CS-305`/`CS-301`, faculty isolation |
| `test_faculty_attendance_and_student_tracker` | **PASS** | Faculty marking, RBAC `403`, student live sync & absent alert |
| `test_student_tasks_crud` | **PASS** | Task create, toggle complete, list & delete |
| `test_study_studio_notes_quiz_flashcards` | **PASS** | Deep notes, interactive quiz & flashcards for student/faculty |
| `test_image_ocr_analysis_and_sse_streaming` | **PASS** | Offline Windows WinRT OCR extraction, chat image notes & SSE stream |
| `test_admin_academics_crud_profile_and_global_search` | **PASS** | Course CRUD, `Ctrl+K` search, profile edit & password change/revert |
| `test_admin_timetable_upload_and_rbac` | **PASS** | Admin CSV timetable upload, replace, Student `403` & update notification |

**Result:** **14 / 14 PASSED** (`7.77s`).

### Live Gemini & Creative AI Smoke Checks
- **Gemini Tanglish RAG (`CS-305` deadlocks):** `PROVIDER: gemini` · `ANSWERED: True` · natural Tanglish + citations (`CS_305_Operating_Systems_Notes.txt`, etc.) — **PASS**.
- **QR Live Attendance:** `QR_START: CS-309 QG9F6R 90` → `QR_CHECKIN: Checked in!` → `QR_ACTIVE_CHECKED_IN: ['Dakshin']` → `QR_STOP: OK` — **PASS**.
- **Exam Countdowns:** `[('CS-301', 15), ('CS-305', 17), ('MA-204', 19), ('CS-309', 21)]` — **PASS**.
- **Gemini Mind Map:** `MINDMAP: gemini branches= 5` — **PASS**.

### Frontend Production Build & Live Browser E2E
- **`npm.cmd --prefix frontend run build` (`tsc -b && vite build`):** **PASS** (`0` errors, `dist/assets/index-BjR88t8L.js 546.88 kB`, `index-D4zZPnyR.css 48.37 kB` in `4.42s`).
- **Live Browser E2E (Faculty `CS-305` absent mark → Student Dashboard & `/attendance` circular rings + alert bell + dark-mode contrast):** **PASS** (`92%` overall, `CS-301 100%`, `CS-305 71% ALERT`, `CS-309 100%`, `MA-204 100%`, `0` console errors, `0` failed reload requests).

---

## 19. Cloud Production Deployment (Vercel Services Beta)

**CampusGPT** is deployed live on **Vercel Services (Beta)** — combining both the **React 18 + Vite Frontend** and the **Python FastAPI Backend** inside **one single free Hobby-plan project** (`campusgpt`) with zero CORS issues and zero cold-sleep proxy delays.

### Production Deployment Metadata

| Field | Value |
| --- | --- |
| **Live Public App URL** | **[https://campusgpt-tau.vercel.app](https://campusgpt-tau.vercel.app)** |
| **API Health Endpoint** | [https://campusgpt-tau.vercel.app/api/health](https://campusgpt-tau.vercel.app/api/health) |
| **Vercel Project ID** | `prj_T6A8MDgdbkNehMdb7qX6CfbqpLkV` (`campusgpt`, `framework: "services"`) |
| **Latest Production Deployment** | `dpl_Ds6761DD2s32zr3iRi59h3QecbbY` (`READY` in `41s`, region `iad1`) |
| **GitHub Commit Deployed** | `b177076` (`Dakshin7817/CampusGPT`, `main` branch) |
| **Public Access Setting** | `ssoProtection: false` (accessible without Vercel login for viva & evaluators) |
| **Alias Domains** | `campusgpt-tau.vercel.app`, `campusgpt-jeeda12021-2538.vercel.app` |

### How Single-Project Full-Stack Routing Works (`vercel.json`)
- Top-level rewrite `/api/(.*)` routes directly to the **FastAPI Python service** (`backend/app/main.py` → `app.main:app`, `maxDuration: 60s`).
- Catch-all rewrite `/(.*)` routes to the **React Vite SPA** (`frontend/dist`), ensuring direct refreshes on routes like `/attendance`, `/study-studio`, `/exam-lab`, and `/admin/academics` never return `404`.
- Cross-domain production fixes shipped prior to deploy (`dfff2b7`): `resolveMediaUrl()` helper for uploaded chat images/avatars, dynamic `API_BASE_URL` for SSE streaming, `frontend/vercel.json`, `render.yaml` backup blueprint, and dynamic `$PORT` inside `backend/Dockerfile`.

### Production Environment Variables Configured on Vercel
- **Plain Config:** `DATABASE_URL=sqlite:////tmp/campusgpt.db`, `UPLOAD_DIR=/tmp/documents`, `CHROMA_PERSIST_DIR=/tmp/chroma_db`, `LLM_PROVIDER=auto`, `EMBEDDING_PROVIDER=auto`, `GEMINI_MODEL=gemini-3.5-flash-lite`, `GEMINI_EMBEDDING_MODEL=gemini-embedding-001`, `SEED_DEMO_DATA=true`, `CLEAR_UPLOADS_ON_RESTART=false`.
- **Encrypted Secrets (`sensitive`):** `GEMINI_API_KEY`, `JWT_SECRET_KEY`.

### Live Production Verification Results
| Check | Endpoint | Observed Result |
| --- | --- | --- |
| **Backend Health & Gemini** | `GET /api/health` | **PASS** — `200 OK`, `llm_provider: "gemini"`, `embedding_provider: "gemini"`, `vector_backend: "local_numpy_persistent"` |
| **Frontend SPA** | `GET /` | **PASS** — `200 OK`, `len=912`, `has_root=True` |
| **Live Student Login** | `POST /api/auth/login` | **PASS** — Authenticated `Dakshin (student)` |
| **Live Attendance API** | `GET /api/attendance/my` | **PASS** — `95.8%` overall across `4 subjects` |

### Note on Serverless Persistence
On Vercel serverless functions, `/tmp` SQLite storage is ephemeral across cold starts and automatically re-seeds the 10 official documents, demo accounts, courses, exams, and baseline attendance records cleanly on startup. For permanent cross-deploy storage, attach a free **Neon Postgres** or **Supabase Postgres** database via Vercel Marketplace and set `DATABASE_URL`.

---

## 20. Setup, VS Code Auto-Run & Local Guide

### One-Click VS Code / Windows Startup
- Open **`CampusGPT.code-workspace`** in VS Code (press **`Ctrl + Shift + B`**) OR double-click **`start_campusgpt.bat`**.
- **App:** `http://127.0.0.1:5173/` · **Swagger API Docs:** `http://127.0.0.1:8000/docs`

### Manual Startup
```powershell
# Terminal 1 — Backend
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000

# Terminal 2 — Frontend
cd frontend
npm.cmd run dev
```

### Demo Credentials (Override via `SEED_DEMO_DATA=false` for production)
| Role | Email | Password |
| --- | --- | --- |
| **Student** | `dakshin@university.edu` | `Student@123` |
| **Faculty** | `e.vance@university.edu` | `Faculty@123` |
| **Admin** | `a.mercer@university.edu` | `Admin@123` |

### Environment Configuration (`backend/.env` — gitignored)
```env
LLM_PROVIDER=auto
EMBEDDING_PROVIDER=auto
GEMINI_MODEL=gemini-3.5-flash-lite
GEMINI_EMBEDDING_MODEL=gemini-embedding-001
GEMINI_API_KEY=your_gemini_api_key_here
CLEAR_UPLOADS_ON_RESTART=true
```

---

## 21. Limitations & Future Enhancements

1. **Serverless Storage Ephemerality:** Vercel `/tmp` SQLite resets on cold starts; connect free **Neon Postgres** via Vercel Marketplace for permanent cloud persistence.
2. **Key Rotation Reminder:** API keys pasted during development demos should be rotated in Google AI Studio before long-term public use.
3. **SMTP / WhatsApp / Push Notifications:** Mirror in-app document, timetable, and absent alerts to real email/SMS/mobile push.
4. **Institutional ERP / SIS Integration:** Pull real college register numbers, internal marks, fee receipts, and hall tickets.
5. **Native Mobile Companion (PWA / React Native):** Offline timetable & camera QR scanning directly inside the app.
6. **Code-Splitting (`manualChunks`):** Optimize Vite bundle chunk sizes below 500 kB for faster mobile first load.

---

## 22. Conclusion

**CampusGPT (Version 2.1 — Live Deployed Edition)** brings together **live Google Gemini AI & Vision**, **3072-dim semantic RAG**, **QR-powered live attendance with circular progress rings**, **5 creative AI learning & placement tools**, **Admin bulk timetable upload & visual editing**, **dual glass theming with VisionOS-style 3D tilt**, **17 ORM tables**, **13 modular routers**, **14/14 passing automated backend tests**, a **clean GitHub repository (`b177076`)**, and a **verified live public production deployment at [https://campusgpt-tau.vercel.app](https://campusgpt-tau.vercel.app)**. The application is complete, publicly accessible, verified end-to-end, visually polished, and ready for B.Tech IT final project demonstration and viva evaluation.

---

*Prepared for **Dakshin (B.Tech IT)** — Live App: [https://campusgpt-tau.vercel.app](https://campusgpt-tau.vercel.app) · GitHub: [https://github.com/Dakshin7817/CampusGPT](https://github.com/Dakshin7817/CampusGPT) (Commit `b177076`)*
