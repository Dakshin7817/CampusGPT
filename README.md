# 🎓 CampusGPT — Your University, One Intelligent Assistant

> **A full-stack, role-based University AI Assistant** powered by **Google Gemini 3.5 Flash Lite + Vision**, **3072-dim Semantic RAG**, **Live QR Attendance with Circular Rings**, **5 Creative AI Study & Placement Tools**, and **Dual Glass UI with Apple VisionOS-Style 3D Micro-Interactions**.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-campusgpt--tau.vercel.app-2563EB?style=for-the-badge&logo=vercel)](https://campusgpt-tau.vercel.app)
[![GitHub Repo](https://img.shields.io/badge/Source-Dakshin7817%2FCampusGPT-0F172A?style=for-the-badge&logo=github)](https://github.com/Dakshin7817/CampusGPT)
[![Built By](https://img.shields.io/badge/Developer-Dakshin%20(B.Tech%20IT)-7C3AED?style=for-the-badge)](#)

---

## 🌐 Live Links

| Resource | URL |
| --- | --- |
| **Live Production App** | https://campusgpt-tau.vercel.app |
| **API Health Check** | https://campusgpt-tau.vercel.app/api/health |
| **Swagger API Docs** | https://campusgpt-tau.vercel.app/docs |
| **Source Code** | https://github.com/Dakshin7817/CampusGPT |

---

## ✨ Key Features

### 🤖 AI Chat Assistant (`/chat`)
- Powered by **Google Gemini (`gemini-3.5-flash-lite`)** with **3072-dim embeddings (`gemini-embedding-001`)**
- Grounded **Retrieval-Augmented Generation (RAG)** with clickable document & page citations
- Natural **English & Tanglish** conversation support + **live SQL database lookups**
- **Real SSE token streaming**, **Voice Input (Mic)**, **Read-Aloud (TTS)**, and **MD / PDF Export**
- **Photo / Notes Upload** → inch-by-inch visual analysis via **Gemini Vision** (with offline **Windows WinRT OCR** fallback)

### 📅 Attendance Register, Live QR & Circular Rings (`/attendance`)
- **Faculty / Admin:** Mark **Present / Absent / Late / Excused** across all subjects, bulk mark, session history **Edit** with smooth auto-scroll, and **automatic absent alerts**
- **Live QR Check-In:** Generate a scannable **QR code + 6-character code** (90s timer) with live checked-in student list
- **Students:** Live **circular SVG attendance rings** on both `/student` and `/attendance` + **Safe Skip / Recovery Calculator** (75% exam eligibility)

### 🧠 Smart Study Studio (`/study-studio`)
- Works for both **Students & Faculty** (`Student Notes` vs `Faculty Lecture Guide` toggle)
- Inputs: **Indexed KB Document**, **Custom Topic / Pasted Text**, or **Photo OCR**
- Outputs: **Deep Researched Notes**, **High-Yield Summary**, **Interactive MCQ Quiz**, **3D Flip Flashcards**, and **Interactive SVG Mind Map Generator**

### 🚀 Creative AI Suite
- **Exam Paper & Mock Viva Voice Lab (`/exam-lab`):** University-pattern question paper (5×2, 3×10, 1×16) with Answer Key toggle + spoken Viva examiner scoring answers out of 10
- **Smart Study Planner (`/planner`):** Live exam countdown cards + personalized day-by-day Gemini study schedule
- **Placement Resume & Interview Coach (`/career`):** Upload PDF/DOCX/TXT resume for **ATS Score Ring (0–100)**, missing keywords, before → after rewrites & tailored mock interview questions
- **GPA / CGPA & Task Tracker (`/tools`):** Live SGPA/CGPA calculator + persistent assignment/study task CRUD

### 🛠 Admin Console (`/admin`)
- **Manage Timetable (`/admin/academics?tab=timetable`):** Bulk upload **CSV / PDF / DOCX / TXT** (Gemini-parsed) + interactive **Monday–Saturday visual grid editor** + automatic student/faculty alerts
- **Academics CRUD:** Create, edit, and delete courses, exams, deadlines, calendar events & 9 campus resource hubs
- **Knowledge Base (`/admin/knowledge-base`):** Drag-and-drop PDF/DOCX/TXT ingestion, re-index, RBAC permissions (`public` / `student` / `faculty` / `admin`) & delete
- **Analytics (`/admin/analytics`):** Real database-backed query trends, active users, satisfaction %, latency & unanswered question queue

### 🎨 UI/UX & Security
- **Dual Glass Themes:** Dreamy Pastel iOS Light Glass ↔ Midnight Glass Dark Mode
- **Apple VisionOS-Style 3D Micro-Interactions:** Subtle 60fps pointer tilt & specular glare
- **`Ctrl + K` Global Quick Search**, **Profile / Avatar / Password Change**, and **Real-Time Notifications**
- **JWT (`HS256`) + Salted PBKDF2-SHA256** authentication with strict **RBAC** enforcement

---

## 🛠 Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 18, TypeScript 5.7, Vite 6, Tailwind CSS 3.4, React Router 6, Axios, Lucide React, `qrcode.react` |
| **Backend** | Python (3.12 prod / 3.15 local), FastAPI, SQLAlchemy 2, Pydantic v2, Uvicorn |
| **AI & RAG** | Google Gemini (`gemini-3.5-flash-lite`), `gemini-embedding-001` (3072-d), LangChain splitters, ChromaDB / persistent NumPy cosine store |
| **Database** | SQLite (zero-config local / Vercel `/tmp`) · PostgreSQL 16 (Docker / production) — **17 ORM tables** |
| **Deployment** | **Vercel Services (Beta)** — single-project React Frontend + FastAPI Backend + GitHub CI |

---

## 🔑 Demo Credentials

> Try all three portals live at **[https://campusgpt-tau.vercel.app](https://campusgpt-tau.vercel.app)**

| Role | Email | Password |
| --- | --- | --- |
| **Student** | `dakshin@university.edu` | `Student@123` |
| **Faculty** | `e.vance@university.edu` | `Faculty@123` |
| **Admin** | `a.mercer@university.edu` | `Admin@123` |

---

## 💻 Local Setup

```bash
# 1. Clone repository
git clone https://github.com/Dakshin7817/CampusGPT.git
cd CampusGPT

# 2. Backend (FastAPI)
cd backend
python -m venv .venv
.\.venv\Scripts\activate      # Windows
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# 3. Frontend (React + Vite)
cd ../frontend
npm install
npm run dev
```

Configure `backend/.env` with your own `GEMINI_API_KEY` (never commit `.env` files to GitHub):

```env
LLM_PROVIDER=auto
EMBEDDING_PROVIDER=auto
GEMINI_MODEL=gemini-3.5-flash-lite
GEMINI_EMBEDDING_MODEL=gemini-embedding-001
GEMINI_API_KEY=your_gemini_api_key_here
```

---

## ✅ Testing & Verification

- **Backend Automated Tests (`pytest`):** **14 / 14 PASSED**
- **Frontend Production Build (`tsc -b && vite build`):** **0 errors**
- **Live Vercel Production Checks:** `/api/health`, `/`, `/api/auth/login`, and `/api/attendance/my` all **200 OK**

---

## 📚 Project Documentation

- Full Architecture: [`PROJECT_ARCHITECTURE.md`](https://github.com/Dakshin7817/CampusGPT/blob/main/PROJECT_ARCHITECTURE.md)
- Development Roadmap: [`DEVELOPMENT_PLAN.md`](https://github.com/Dakshin7817/CampusGPT/blob/main/DEVELOPMENT_PLAN.md)
- Final Project Report: [`PROJECT_REPORT.md`](https://github.com/Dakshin7817/CampusGPT/blob/main/PROJECT_REPORT.md) · [`CampusGPT_Project_Report.pdf`](https://github.com/Dakshin7817/CampusGPT/blob/main/CampusGPT_Project_Report.pdf)

---

*Developed by **Dakshin — B.Tech Information Technology (B.Tech IT)** · Academic Year 2026–2027*
