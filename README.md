# AGH Internship Project

Projects completed during the **AGH Winter Internship — AI Full Stack Development (December 2026)**.

## Projects

| Folder | Description | Stack |
|---|---|---|
| [`student-management-dashboard/`](./student-management-dashboard/) | Full-stack **Student Management Dashboard** with REST CRUD API, Supabase PostgreSQL (`pgvector`) persistence, Supabase Auth (login, registration with email verification, forgot/reset password), protected routes, Admin/Student RBAC, Row Level Security, light/dark theme toggle, read-only **Groq AI Student Assistant** (`/chatbot`), and a dedicated multi-format **RAG Document Assistant** (`/rag` — PDF/DOCX/XLSX/PPTX/OCR/EN+TA local 384-dim embeddings, hybrid vector+FTS search, grounded citations). | React 19, Vite 8, React Router, Node.js, Express 5, Groq SDK, Transformers.js, Tesseract.js, Supabase (Auth + PostgreSQL + `pgvector` + RLS), Postman v2.1 |

## Quick Start — Student Management Dashboard

See [`student-management-dashboard/README.md`](./student-management-dashboard/README.md) for full Supabase setup, SQL migrations, environment variable templates, supported file formats, and API endpoint documentation. See [`AI_ARCHITECTURE.md`](./student-management-dashboard/AI_ARCHITECTURE.md) for the student-DB AI design and [`TEST_REPORT.md`](./student-management-dashboard/TEST_REPORT.md) for RAG evaluation and security verification results.

```bash
# Terminal 1 — Backend (http://localhost:3000)
cd student-management-dashboard/backend
npm install
npm start

# Terminal 2 — Frontend (http://localhost:5173)
cd student-management-dashboard
npm install
npm run dev
```

> Environment files (`.env`, `backend/.env`) are intentionally excluded from this repository. Copy `.env.example` and `backend/.env.example` privately before running.
