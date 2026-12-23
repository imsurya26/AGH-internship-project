# Student Management Dashboard (Supabase Auth + RBAC)

A full-stack Student Management Dashboard built with **React + Vite**, **Node.js + Express.js**, and **Supabase** (PostgreSQL + Auth + Row Level Security). Upgraded incrementally for the AGH internship with email/password authentication, email verification, password reset, protected routes, server-side JWT verification, and **Admin / Student** role-based access control.

## Features

- **Supabase Auth (official `@supabase/supabase-js` SDK)**:
  - Responsive **Sign in** (`/login`) with email/password, show/hide toggle, validation, and friendly error banners (invalid credentials, unverified email, expired session, network errors).
  - **User registration** (`/register`) with email verification; new accounts receive the least-privileged **`student`** role by default (no role selector, and server trigger ignores `user_metadata.role`).
  - **Forgot password** (`/forgot-password`) and **Password reset** (`/reset-password`) supporting `PASSWORD_RECOVERY` sessions.
  - Persistent session management with automatic token refresh and **Sign out**.
- **Protected routes & RBAC**:
  - Unauthenticated users visiting `/dashboard` (or `/` or unknown routes) redirect to `/login`; authenticated users redirect to `/dashboard`.
  - **Admin (`role = 'admin'`)**: full CRUD (`GET`, `POST`, `PUT`, `DELETE`) across all student records.
  - **Student (`role = 'student'`)**: read-only access restricted strictly to their own linked student record (`user_id` or email match) at both the Express API and Supabase RLS levels.
- **Defense-in-depth security**:
  - `public.profiles` stores authoritative roles (`admin` / `student`) populated by `handle_new_user()` trigger defaulting to `'student'`.
  - Client roles (`anon`, `authenticated`) have zero write access to `public.profiles` and zero `anon` access to `public.students`.
  - Express `requireAuth` verifies every Bearer token with `supabase.auth.getUser(token)`, requires `email_confirmed_at`, fetches authoritative `role` from `public.profiles`, and returns `401` / `403` / `503`.
  - Parameterized Supabase queries, whitelisted payloads, max-length checks, case-insensitive unique email index (`409` on conflict), restricted CORS allowlist (including `Authorization`), safe request logging (method, path, status only), and generic `500` errors without stack traces.
- **Preserved dashboard UX**: Navbar with authenticated profile dropdown (initials, name, email, role badge, Sign out), Overview Statistics, real-time case-insensitive search (including `department`), Grid/List view toggle, Add/Edit/View Details/Delete modals (Admin), loading skeletons, error/retry/empty states, and responsive Swiss-inspired light UI.

## Technology Stack

- **Frontend:** React 19, Vite 8, React Router DOM, JavaScript (ES6+/JSX), plain CSS3 custom properties, `@supabase/supabase-js`, `lucide-react`, Oxlint
- **Backend:** Node.js (`v24.13.1`), Express.js (`^5.3.0`, CommonJS), `@supabase/supabase-js` (`^2.121.0`), `cors` (`^2.8.6`), `dotenv` (`^18.0.10`)
- **Database & Auth:** Supabase PostgreSQL 17 (`ap-south-1`, Free plan), Supabase Auth, Row Level Security (RLS)
- **API Collection:** Postman Collection v2.1 (`postman/Student-Management-API.postman_collection.json`)

## Architecture

```text
React Frontend (Vite :5173)
  ├─ Supabase Auth SDK (signUp / signIn / resetPassword / updateUser / signOut)
  │    └─ Uses public VITE_SUPABASE_PUBLISHABLE_KEY only (subject to RLS)
  └─ Protected API calls with Authorization: Bearer <access_token>
       └─ Vite proxy (/students, /auth) -> Express Backend (:3000)
            ├─ requireAuth (verifies JWT via Supabase + loads authoritative role from public.profiles)
            ├─ requireRole('admin') (guards POST / PUT / DELETE)
            ├─ validateStudentId / validateStudentBody
            ├─ studentController -> studentService -> Supabase PostgreSQL
            └─ RLS enforces Admin full access / Student own-record read-only / anon blocked
```

## Project Structure

```text
student-management-dashboard/
├── .env.example                       # Frontend public env template
├── backend/
│   ├── .env.example                   # Backend secret env template
│   ├── config/supabase.js             # dotenv loader & lazy server Supabase client
│   ├── controllers/studentController.js
│   ├── middleware/
│   │   ├── auth.js                    # requireAuth & requireRole
│   │   ├── errorHandler.js            # 404, malformed JSON, 413, 4xx/503/500 handler
│   │   └── validateStudent.js         # strict ID & whitelisted body validation
│   ├── routes/
│   │   ├── authRoutes.js              # GET /auth/me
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
│   │   ├── Navbar.jsx                 # Brand + authenticated profile dropdown
│   │   ├── Dashboard.jsx              # Role-aware dashboard
│   │   ├── SearchBar.jsx
│   │   ├── ViewToggle.jsx
│   │   ├── StudentCard.jsx
│   │   ├── StudentList.jsx
│   │   ├── StudentForm.jsx            # Shared Add & Edit modal
│   │   └── Footer.jsx
│   ├── services/studentApi.js         # Bearer-authenticated Fetch API client
│   ├── utils/validation.js
│   ├── App.jsx                        # React Router routes
│   ├── index.css
│   └── main.jsx
├── index.html
├── package.json
├── package-lock.json
├── vite.config.js                     # Proxies /students & /auth -> :3000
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
5. **Promoting your first Admin** (since all signups default to `'student'`): register your own account via `/register`, verify your email, then run once in **SQL Editor**:
   ```sql
   update public.profiles
   set role = 'admin'
   where lower(btrim(email)) = lower('<your-email>');
   ```

## Environment Configuration

Copy the two templates and fill them privately (`.env` files are gitignored and excluded from the ZIP):

**Frontend — `.env`** (safe public keys only; never put a secret/service-role key here)
```env
VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<your-publishable-or-anon-key>
VITE_API_BASE_URL=
```

**Backend — `backend/.env`** (server-only secret)
```env
PORT=3000
SUPABASE_URL=https://<your-project-ref>.supabase.co
SUPABASE_SECRET_KEY=<your-secret-or-service-role-key>
```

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
npm run lint     # oxlint check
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

## Screenshots

### Login Page (Desktop — 1920 × 1080)
![Login Page](./screenshots/Login_Page.png)

### Authenticated Dashboard (Desktop — 1920 × 1080, Admin View)
![Student Dashboard](./screenshots/Student_Dashboard.png)

### Login Page (Mobile — 390 × 844)
![Login Mobile](./screenshots/Login_Mobile.png)

## Test & Security Report

See [`TEST_REPORT.md`](./TEST_REPORT.md) for the full live Auth, RBAC, RLS, browser QA, lint, and build verification results.

## Notes

- When using `postman/Student-Management-API.postman_collection.json`, supply a valid Admin Bearer token in the `Authorization: Bearer <token>` header because all `/students` routes now require authentication and Admin role for writes.
- Do not commit or share `.env` files, secret keys, or passwords.
