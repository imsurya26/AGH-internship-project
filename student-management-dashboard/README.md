# Student Management Dashboard (Auth + RBAC + Groq AI Assistant)

A full-stack Student Management Dashboard built with **React + Vite**, **Node.js + Express.js**, **Supabase** (PostgreSQL + Auth + Row Level Security), and a read-only **Groq AI Intelligence Assistant** (`openai/gpt-oss-120b`). Upgraded incrementally across the AGH internship while preserving all earlier frontend, REST CRUD, Supabase Auth, and RBAC features.

## Features

- **Database-Aware Groq AI Assistant (Read-Only)**:
  - Floating **Assistant** launcher with docked side panel, fullscreen toggle, and responsive mobile full-screen sheet (inside authenticated `/dashboard` only).
  - Real-time Server-Sent Events (**SSE**) streaming from `POST /chat/stream` backed by the official `groq-sdk` and **6 allowlisted read-only database tools** executed through a **user-scoped Supabase JWT client** (PostgreSQL RLS enforced on every query — never the service-role key).
  - Deterministic server-side aggregations (`get_student_count`, `get_department_statistics`, `get_city_statistics`, `get_dashboard_summary`), filtered search (`search_students`), and single-record lookup (`get_student_details`).
  - Honest boundaries: separates the legacy `"Unassigned"` department placeholder from real departments, returns `"This information is not available in the current student database."` for non-existent fields (`courses`, `marks`, `grades`, `GPA`, `attendance`), handles ambiguous duplicate names by asking for clarification, and blocks write/delete/SQL requests.
  - Sanitized Markdown and wrapped GFM table rendering (`react-markdown` + `remark-gfm`, zero `dangerouslySetInnerHTML`, strict `http:`/`https:`/`/` link filter), tool-source badges, **Stop**, **Retry**, **Copy**, **New conversation**, manual-scroll-respecting auto-scroll, and session-only conversation memory (cleared on sign-out or user switch).
  - Reasoning tokens (`delta.reasoning`) are stripped server-side before streaming to clients; prompts, PII, tool arguments, and API keys are never logged.
- **Supabase Auth (official `@supabase/supabase-js` SDK)**:
  - Responsive **Sign in** (`/login`) with email/password, show/hide toggle, validation, and friendly error banners.
  - **User registration** (`/register`) with email verification; new accounts receive the least-privileged **`student`** role by default (server trigger ignores `user_metadata.role`).
  - **Forgot password** (`/forgot-password`) and **Password reset** (`/reset-password`) supporting `PASSWORD_RECOVERY` sessions.
  - Persistent session management with automatic token refresh and **Sign out**.
- **Protected routes & RBAC**:
  - Unauthenticated users visiting `/dashboard` (or `/` or unknown routes) redirect to `/login`; authenticated users redirect to `/dashboard`.
  - **Admin (`role = 'admin'`)**: full CRUD (`GET`, `POST`, `PUT`, `DELETE`) across all students, plus school-wide AI statistics and lookup tools.
  - **Student (`role = 'student'`)**: read-only access restricted strictly to their own linked student record (`user_id` or email match) across REST routes, Supabase RLS, and AI tools. School-wide AI aggregate tools return `restricted`.
- **Light & Dark Theme + Preserved Dashboard UX**:
  - Navbar Sun/Moon toggle persisting `smd-theme` in `localStorage` (`data-theme="dark"`), WCAG AA contrast in both themes, authenticated profile dropdown with role badge, Overview Statistics, real-time case-insensitive search, Grid/List view toggle, Add/Edit/View Details/Delete modals (Admin), loading skeletons, error/retry/empty states, and responsive Swiss-inspired layout.

## Technology Stack

- **Frontend:** React 19, Vite 8, React Router DOM, JavaScript (ES6+/JSX), plain CSS3 custom properties, `@supabase/supabase-js`, `react-markdown`, `remark-gfm`, `lucide-react`, Oxlint
- **Backend:** Node.js (`v24.13.1`), Express.js (`^5.3.0`, CommonJS), `@supabase/supabase-js` (`^2.121.0`), `groq-sdk` (`^1.6.0`), `cors` (`^2.8.6`), `dotenv` (`^18.0.10`)
- **Database & Auth:** Supabase PostgreSQL 17 (`ap-south-1`, Free plan), Supabase Auth, Row Level Security (RLS)
- **AI Provider:** Groq API (`openai/gpt-oss-120b`, configurable via `GROQ_MODEL`)
- **API Collection:** Postman Collection v2.1 (`postman/Student-Management-API.postman_collection.json`)

## Architecture

```text
React Frontend (Vite :5173)
  ├─ Supabase Auth SDK (signUp / signIn / resetPassword / updateUser / signOut)
  │    └─ Uses public VITE_SUPABASE_PUBLISHABLE_KEY only (subject to RLS)
  ├─ Protected CRUD calls -> Vite proxy (/students, /auth) -> Express Backend (:3000)
  │    ├─ requireAuth (verifies JWT via Supabase + loads authoritative role from public.profiles)
  │    ├─ requireRole('admin') (guards POST / PUT / DELETE)
  │    └─ studentController -> studentService -> Supabase PostgreSQL
  └─ AI Assistant SSE -> Vite proxy (/chat) -> Express Backend (:3000)
       ├─ requireAuth -> chatRateLimiter (15 req / 60s per user) -> validateChatRequest
       ├─ chatController -> chatService (Groq SDK streaming + max 4 tool rounds)
       ├─ systemPrompt.js (dynamic role-scoped prompt, zero user-controlled profile text)
       └─ studentTools.js (6 read-only tools via createUserScopedClient(accessToken) + RLS)
```

For full details on model selection, tool schemas, prompt design, and security controls, see [`AI_ARCHITECTURE.md`](./AI_ARCHITECTURE.md). For verification results and screenshots, see [`TEST_REPORT.md`](./TEST_REPORT.md) and [`screenshots/`](./screenshots/).

## Project Structure

```text
student-management-dashboard/
├── .env.example                       # Frontend public env template
├── backend/
│   ├── .env.example                   # Backend server-only env template
│   ├── ai/
│   │   ├── chatService.js             # Streaming orchestration & context bounds
│   │   ├── groqClient.js              # Groq SDK wrapper, retries, timeout, error mapping
│   │   ├── studentTools.js            # 6 allowlisted read-only RLS-scoped DB tools
│   │   └── systemPrompt.js            # Dynamic role-scoped system instructions
│   ├── config/supabase.js             # Service client (CRUD) & user-scoped JWT client (AI)
│   ├── controllers/
│   │   ├── chatController.js          # GET /chat/status & POST /chat/stream (SSE)
│   │   └── studentController.js       # Student CRUD handlers
│   ├── middleware/
│   │   ├── auth.js                    # requireAuth (sets req.accessToken) & requireRole
│   │   ├── errorHandler.js            # 404, malformed JSON, 413, 4xx/503/500 handler
│   │   ├── rateLimiter.js             # Per-user sliding-window limiter (15 req / 60s)
│   │   ├── validateChat.js            # Message role, length, and count validation
│   │   └── validateStudent.js         # Strict ID & whitelisted body validation
│   ├── routes/
│   │   ├── authRoutes.js              # GET /auth/me
│   │   ├── chatRoutes.js              # Protected /chat/status & /chat/stream
│   │   └── studentRoutes.js           # Protected GET, POST, PUT, DELETE /students
│   ├── services/studentService.js     # Role-scoped parameterized Supabase CRUD
│   ├── server.js
│   ├── package.json
│   └── package-lock.json
├── supabase/
│   └── migrations/
│       ├── 20261221_create_students_table.sql
│       ├── 20261221_seed_students.sql
│       ├── 20261223_add_auth_profiles_and_rls.sql
│       └── 20261223_harden_function_grants.sql
├── postman/
│   └── Student-Management-API.postman_collection.json
├── src/
│   ├── lib/supabase.js                # Browser Supabase client (publishable key only)
│   ├── context/AuthContext.jsx        # Session, profile, role, auth actions
│   ├── components/
│   │   ├── AuthLayout.jsx
│   │   ├── LoginPage.jsx
│   │   ├── RegisterPage.jsx
│   │   ├── ForgotPasswordPage.jsx
│   │   ├── ResetPasswordPage.jsx
│   │   ├── ProtectedRoute.jsx
│   │   ├── Navbar.jsx                 # Brand + light/dark toggle + profile dropdown
│   │   ├── Dashboard.jsx              # Role-aware dashboard
│   │   ├── ChatAssistant.jsx          # Floating AI launcher & streaming panel
│   │   ├── ChatMessage.jsx            # Sanitized Markdown/table bubble & Copy/Retry
│   │   ├── SearchBar.jsx
│   │   ├── ViewToggle.jsx
│   │   ├── StudentCard.jsx
│   │   ├── StudentList.jsx
│   │   ├── StudentForm.jsx            # Shared Add & Edit modal
│   │   └── Footer.jsx
│   ├── services/
│   │   ├── chatApi.js                 # Bearer-authenticated SSE client
│   │   └── studentApi.js              # Bearer-authenticated Fetch API client
│   ├── utils/validation.js
│   ├── App.jsx                        # React Router routes
│   ├── index.css                      # Light/dark tokens & responsive styles
│   └── main.jsx
├── index.html
├── package.json
├── package-lock.json
├── vite.config.js                     # Proxies /students, /auth, /chat -> :3000
└── README.md
```

## Supabase Setup

1. Create a Free-plan Supabase project (e.g., `ap-south-1` Mumbai, India).
2. Run the SQL migrations in order inside **SQL Editor**:
   1. `supabase/migrations/20261221_create_students_table.sql`
   2. `supabase/migrations/20261221_seed_students.sql` *(optional 10 legacy sample rows using `department: "Unassigned"`)*
   3. `supabase/migrations/20261223_add_auth_profiles_and_rls.sql`
   4. `supabase/migrations/20261223_harden_function_grants.sql`
3. Under **Authentication → URL Configuration**, add:
   - Site URL: `http://localhost:5173`
   - Redirect URLs: `http://localhost:5173/login`, `http://localhost:5173/reset-password`
4. Keep **Confirm email** enabled in **Authentication → Sign In / Providers → Email**.
5. **Promoting your first Admin** (all signups default to `'student'`): register via `/register`, verify your email, then run once in **SQL Editor**:
   ```sql
   update public.profiles
   set role = 'admin'
   where lower(btrim(email)) = lower('<your-email>');
   ```

## Environment Configuration

Copy the two `.env.example` templates and fill them privately (actual `.env` files are gitignored and excluded from submission ZIPs). **Never** add `SUPABASE_SECRET_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, or `GROQ_API_KEY` with a `VITE_` prefix.

**Frontend — `.env`** (safe public browser values only)
```env
VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<your-publishable-or-anon-key>
VITE_API_BASE_URL=
```

**Backend — `backend/.env`** (server-only secrets and AI configuration)
```env
PORT=3000
SUPABASE_URL=https://<your-project-ref>.supabase.co
SUPABASE_SECRET_KEY=<your-secret-or-service-role-key>
SUPABASE_PUBLISHABLE_KEY=<your-publishable-or-anon-key>
GROQ_API_KEY=<your-groq-api-key>
GROQ_MODEL=openai/gpt-oss-120b
```

*(Note: `backend/config/supabase.js` also accepts legacy `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`, or sibling `../.env` `VITE_SUPABASE_PUBLISHABLE_KEY` as a fallback for the user-scoped AI client.)*

## Installation & Execution

**Terminal 1 — Backend (`http://localhost:3000`)**
```bash
cd backend
npm install
npm start
```
*(Optional watch mode: `npm run dev`.)*

**Terminal 2 — Frontend (`http://localhost:5173`)**
```bash
npm install
npm run dev
```

Other frontend commands:
```bash
npm run lint     # oxlint static analysis
npm run build    # production build in dist/
npm run preview  # preview dist/ locally
```

## API Endpoints

| Method | Route | Access | Status Codes |
|---|---|---|---|
| `GET` | `/` | Public | `200` |
| `GET` | `/auth/me` | Authenticated (`admin` or `student`) | `200`, `401`, `403`, `503` |
| `GET` | `/students` | Authenticated (`admin`: all, `student`: own record) | `200`, `401`, `403`, `503` |
| `GET` | `/students/:id` | Authenticated (`admin`: any, `student`: own only) | `200`, `400`, `401`, `403`, `404`, `503` |
| `POST` | `/students` | `admin` only | `201`, `400`, `401`, `403`, `409`, `413`, `503` |
| `PUT` | `/students/:id` | `admin` only | `200`, `400`, `401`, `403`, `404`, `409`, `413`, `503` |
| `DELETE` | `/students/:id` | `admin` only | `200`, `400`, `401`, `403`, `404`, `503` |
| `GET` | `/chat/status` | Authenticated (`admin` or `student`) | `200`, `401`, `403`, `503` |
| `POST` | `/chat/stream` | Authenticated (`admin` or `student`, 15 req/60s) | `200` (SSE), `400`, `401`, `403`, `429`, `503` |

## Limitations & Security Notes

- The AI assistant is strictly **read-only** and scoped to verified `public.students` fields (`courses`, `marks`, `grades`, `GPA`, and `attendance` are not stored in this database).
- Groq's free tier on `openai/gpt-oss-120b` enforces **8,000 TPM** and **100 RPD**; rapid bursts of tool-calling queries can trigger HTTP `429` responses.
- When running `postman/Student-Management-API.postman_collection.json`, supply a valid Admin Bearer token in `Authorization: Bearer <token>`.
- Keep `.env` files, API keys, service-role keys, and database passwords private; never commit, screenshot, or include them in archives.
