# AGH Internship Project

Projects completed during the **AGH Winter Internship — AI Full Stack Development (December 2026)**.

## Projects

| Folder | Description | Stack |
|---|---|---|
| [`student-management-dashboard/`](./student-management-dashboard/) | Full-stack, AI-powered **Student Management System (SIS)** with cleanly separated [`frontend/`](./student-management-dashboard/frontend/) and [`backend/`](./student-management-dashboard/backend/) apps: 3-role RBAC (`admin`, `faculty`, `student`), normalized 27-table Supabase PostgreSQL (`pgvector`) schema, Attendance, Marks/GPA/CGPA, Assignments, Timetable (`409` overlap detection), Calendar, Analytics (Recharts + deterministic insights), Announcements & Notifications, Demo Fees, Private Storage Documents, Reports & formula-safe CSV exports, Audit Logs, Global Search (`Ctrl+K`), read-only **Groq AI Assistant** (`/chatbot`, 10 tools), and dedicated **RAG Document Assistant** (`/rag`, **10 grounded Study Tools** + EN/TA embeddings + local OCR). | React 19, Vite 8, Recharts 3, Express 5, Node.js, Groq SDK, Transformers.js, Tesseract.js, Supabase (Auth + PostgreSQL + `pgvector` + Storage + RLS) |

## Quick Start — Student Management System

See [`student-management-dashboard/README.md`](./student-management-dashboard/README.md) for Supabase setup, ordered SQL migrations + `seed.sql`, environment variable templates, supported RAG formats, and API groups. See [`TEST_REPORT.md`](./student-management-dashboard/TEST_REPORT.md) for full verification results.

```bash
# Terminal 1 — Backend (http://localhost:3000)
cd student-management-dashboard/backend
npm install
npm start

# Terminal 2 — Frontend (http://localhost:5173)
cd student-management-dashboard/frontend
npm install
npm run dev
```

> Environment files (`frontend/.env`, `backend/.env`) are intentionally excluded from this repository. Copy `frontend/.env.example` and `backend/.env.example` privately before running.
