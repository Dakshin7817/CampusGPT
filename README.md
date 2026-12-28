# CampusGPT — Your Intelligent University Assistant

Full-stack University AI Assistant built with **React + TypeScript + Vite + Tailwind CSS** (`frontend/`) and **Python FastAPI + SQLAlchemy + LangChain + ChromaDB** (`backend/`), preserving the Google Stitch **CampusGPT Academic SaaS** design system.

> All original Google Stitch exports (`campusgpt_*` folders and `campusgpt_design_system.md`) remain **untouched** as backups. The earlier static HTML prototype is preserved under `legacy_static_frontend/`.

## Project Structure

```text
stitch_campusgpt_university_ai_platform/
├── frontend/                   # React + TypeScript + Vite + Tailwind + Lucide + Axios + Router
├── backend/                    # Python FastAPI + SQLAlchemy + LangChain + RAG + JWT/RBAC
│   ├── app/
│   │   ├── core/               # config.py, security.py (PBKDF2 + JWT + RBAC)
│   │   ├── database/           # connection.py, models.py (12 tables), seed.py
│   │   ├── routers/            # auth, chat, documents, academics, announcements, admin, analytics
│   │   ├── schemas/            # Pydantic v2 DTOs
│   │   └── services/           # document, embedding, vector, llm, rag
│   ├── tests/                  # Pytest automated test suite
│   ├── requirements.txt
│   ├── requirements-chroma.txt # Optional ChromaDB + PostgreSQL driver (Docker / Python 3.11-3.13)
│   └── Dockerfile
├── chroma_db/                  # Persistent vector index storage
├── documents/                  # Uploaded & seeded official university documents
├── docker-compose.yml          # PostgreSQL 16 + FastAPI (ChromaDB) + React/Nginx
├── PROJECT_ARCHITECTURE.md     # System architecture, schema, API map & RAG pipeline
├── DEVELOPMENT_PLAN.md         # 12-phase roadmap
├── .env.example                # Environment variable template (NO secrets committed)
├── campusgpt_*/                # Untouched original Google Stitch backups
└── legacy_static_frontend/     # Archived Phase 1 static HTML version
```

## Quick Start (Local Development — Zero API Keys Required)

### 1. Start the Backend (FastAPI)

```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

- Swagger API Docs: `http://127.0.0.1:8000/docs`
- Health Check: `http://127.0.0.1:8000/api/health`
- On first startup, the backend automatically creates the SQLite database (`backend/campusgpt.db`), seeds demo users/courses/timetables/notices/resources, writes **5 sample official university documents** into `documents/`, and chunks/embeds/indexes them into the persistent vector store.

### 2. Start the Frontend (React + Vite)

```powershell
cd frontend
npm.cmd run dev
```

Open `http://localhost:5173/`. Vite proxies `/api` requests automatically to `http://127.0.0.1:8000`.

### Seeded Demo Accounts (Configurable via `SEED_DEMO_DATA=false` in `.env`)

| Role | Email | Password |
| --- | --- | --- |
| Student | `dakshin@university.edu` | `Student@123` |
| Faculty | `e.vance@university.edu` | `Faculty@123` |
| Admin | `a.mercer@university.edu` | `Admin@123` |

## Configuring Optional LLM & Embedding API Keys

By default (with no API keys set), CampusGPT runs in **Local Extractive RAG Mode**: it still performs real LangChain chunking, vector embeddings, cosine-similarity retrieval, RBAC permission filtering, and page/document citations — while honestly displaying retrieved excerpts instead of pretending an external LLM was called.

To enable live LLM generation & semantic embeddings, copy `backend/.env.example` to `backend/.env` and set **either**:

```env
# Option A: OpenAI
LLM_PROVIDER=openai
EMBEDDING_PROVIDER=openai
OPENAI_API_KEY=your_openai_key_here

# Option B: Google Gemini
LLM_PROVIDER=gemini
EMBEDDING_PROVIDER=gemini
GEMINI_API_KEY=your_gemini_key_here
```

## Production / Docker Compose (PostgreSQL + Native ChromaDB)

```powershell
copy .env.example .env
# Edit .env with a strong JWT_SECRET_KEY and optional OPENAI_API_KEY / GEMINI_API_KEY
docker compose up --build
```

- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:8000/docs`
- PostgreSQL 16: `localhost:5432`
- Note: On local **Python 3.15**, `chromadb`'s native C++ dependency (`chroma-hnswlib`) does not yet ship cp315 wheels, so local runs automatically use the persistent NumPy cosine-similarity store in `chroma_db/` with the exact same metadata and RBAC filtering. Inside Docker (`python:3.12-slim`), native **ChromaDB** + **PostgreSQL** (`psycopg`) are installed automatically.

## Running Automated Tests & Production Build

```powershell
# Backend tests (auth, RBAC, upload validation, RAG citations, unanswered queue, analytics)
.\backend\.venv\Scripts\python.exe -m pytest backend\tests\test_api.py -v

# Frontend TypeScript check + production Vite build
npm.cmd --prefix frontend run build
```
