# AGH Internship Project

Projects completed during the **AGH Winter Internship — AI Full Stack Development (December 2026)**.

## Projects

| Folder | Description | Stack |
|---|---|---|
| [`student-management-dashboard/`](./student-management-dashboard/) | Full-stack **Student Management Dashboard** with REST CRUD API, Supabase PostgreSQL persistence, Supabase Auth (login, registration with email verification, forgot/reset password), protected routes, Admin/Student RBAC, and Row Level Security. | React 19, Vite 8, React Router, Node.js, Express 5, Supabase (Auth + PostgreSQL + RLS), Postman v2.1 |

## Quick Start — Student Management Dashboard

See [`student-management-dashboard/README.md`](./student-management-dashboard/README.md) for full Supabase setup, SQL migrations, environment variable templates, and API endpoint documentation.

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
