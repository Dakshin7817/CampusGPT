# CampusGPT — Development Plan (Phases 1–12)

| Phase | Scope | Key Deliverables |
| --- | --- | --- |
| 1 | Project analysis & architecture | Workspace audit, `README.md`, `PROJECT_ARCHITECTURE.md`, `DEVELOPMENT_PLAN.md`, `.env.example`, `docker-compose.yml` |
| 2 | Frontend setup & design system | React + TypeScript + Vite + Tailwind CSS v3 + Lucide React + Axios + React Router; Stitch design tokens & images ported 1:1 |
| 3 | Landing page, auth & dashboards | All 11 responsive pages matching Google Stitch UI (`LandingPage`, `Auth`, `StudentDashboard`, `AiChat`, `Academics`, `Resources`, `Announcements`, `Documents`, `AdminDashboard`, `KnowledgeBase`, `Analytics`) |
| 4 | FastAPI backend & database setup | Modular `backend/app/`, SQLAlchemy ORM (PostgreSQL + SQLite fallback), idempotent seed data, Swagger docs |
| 5 | Auth & role management | Password hashing, JWT bearer tokens, OAuth2 `/api/auth/token`, RBAC guards (`student`, `faculty`, `admin`), forgot-password endpoint |
| 6 | Document upload & extraction | Validated upload (`.pdf`, `.docx`, `.txt`), safe storage under `documents/`, text extraction with page numbers |
| 7 | ChromaDB & embedding integration | Configurable embedding provider (`openai` / `gemini` / `local`), persistent `chroma_db/` storage, metadata & RBAC filtering |
| 8 | LangChain RAG & LLM integration | Recursive chunking, retrieval with citations, conversation memory, OpenAI / Gemini / grounded extractive fallback, unanswered logging |
| 9 | Frontend & backend integration | Live Axios wiring across auth, chat, documents, academics, announcements, resources, admin, and analytics |
| 10 | Admin dashboard & analytics | Real DB-backed KPIs, daily query trends, category breakdown, popular questions, unanswered queue, announcement & user CRUD |
| 11 | Testing, debugging & security | Automated `pytest` backend suite (auth, RBAC, uploads, RAG, chat, analytics), TypeScript + Vite production build check, security audit |
| 12 | Deployment & documentation | `Dockerfile`s, `docker-compose.yml` (Postgres + Backend + Frontend), updated `README.md` with env & credential setup guide |
