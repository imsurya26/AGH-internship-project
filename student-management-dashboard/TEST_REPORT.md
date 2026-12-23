# Student Management Dashboard — Test & Security Report

**Date:** 2026-12-23  
**Project:** Student Management Dashboard (Supabase Auth + RBAC Upgrade)  
**Environment:** Windows, Node.js `v24.13.1`, React 19, Vite 8.4.4, Express 5.3.0, Supabase PostgreSQL `17.12.0.010` (`ap-south-1`, Free plan)

---

## 1. Automated Live Security, Auth, RBAC & RLS Suite

Executed against live `http://localhost:3000` (Express), `http://localhost:5173` (Vite proxy), and live Supabase (`student-management-dashboard`, ref `urxhrcduzblhscgttmbz`) using disposable randomly-generated QA accounts that were deleted immediately after testing (`studentsCount: 10, profilesCount: 0` verified afterward).

**Result:** **41 passed, 1 failed (domain restriction on synthetic test email)**

| # | Check | Result | Observed |
|---|---|---|---|
| 1 | `GET /` health check public | PASS | `HTTP 200` (`Student Backend is Running!`) |
| 2 | `GET /auth/me` unauthenticated | PASS | `HTTP 401` |
| 3 | `GET /students` unauthenticated | PASS | `HTTP 401` |
| 4 | `GET /students/1` unauthenticated | PASS | `HTTP 401` |
| 5 | `POST /students` unauthenticated | PASS | `HTTP 401` |
| 6 | `PUT /students/1` unauthenticated | PASS | `HTTP 401` |
| 7 | `DELETE /students/1` unauthenticated | PASS | `HTTP 401` |
| 8 | `GET /students` with invalid JWT | PASS | `HTTP 401` |
| 9 | `GET /students` with non-Bearer scheme (`Basic`) | PASS | `HTTP 401` |
| 10 | Direct Supabase `anon` `SELECT public.students` | PASS | Blocked (`42501`) |
| 11 | Direct Supabase `anon` `SELECT public.profiles` | PASS | Blocked (`42501`) |
| 12 | Direct Supabase `anon` `INSERT public.students` | PASS | Blocked (`42501`) |
| 13 | Signup trigger defaults role to `'student'` | PASS | `role=student` |
| 14 | Signup `user_metadata: { role: 'admin' }` escalation blocked | PASS | `role=student` |
| 15 | Invalid login credentials rejected | PASS | `Invalid login credentials` |
| 16 | Unverified email sign-in rejected | PASS | `Email not confirmed` |
| 17 | Admin `POST /students` linked student record | PASS | `HTTP 201` |
| 18 | Student `GET /auth/me` | PASS | `HTTP 200`, `role=student` |
| 19 | Student `GET /students` returns own record only | PASS | `count=1` |
| 20 | Student `GET /students/:ownId` | PASS | `HTTP 200` |
| 21 | Student `GET /students/1` (another student) | PASS | `HTTP 403` |
| 22 | Student `POST /students` | PASS | `HTTP 403` |
| 23 | Student `PUT /students/:ownId` | PASS | `HTTP 403` |
| 24 | Student `DELETE /students/:ownId` | PASS | `HTTP 403` |
| 25 | Supabase RLS: Student `SELECT students` | PASS | Own row only (`rows=1`) |
| 26 | Supabase RLS: Student `SELECT profiles` | PASS | Own row only (`rows=1`) |
| 27 | Supabase RLS: Student `INSERT students` | PASS | Blocked (`42501`) |
| 28 | Supabase RLS: Student `UPDATE students` | PASS | Blocked (`updated=0`) |
| 29 | Supabase RLS: Student `DELETE students` | PASS | Blocked (`deleted=0`) |
| 30 | Supabase RLS: Student `UPDATE profiles.role='admin'` | PASS | Blocked (`42501`) |
| 31 | Admin `GET /auth/me` via Vite proxy | PASS | `HTTP 200`, `role=admin` |
| 32 | Admin `GET /students` via Vite proxy | PASS | `HTTP 200`, `count=11` |
| 33 | Admin `POST /students` | PASS | `HTTP 201` |
| 34 | Admin `POST /students` duplicate email | PASS | `HTTP 409` |
| 35 | Admin `PUT /students/:id` | PASS | `HTTP 200` |
| 36 | Admin `PUT /students/:id` duplicate email | PASS | `HTTP 409` |
| 37 | Admin `GET /students/abc` malformed ID | PASS | `HTTP 400` |
| 38 | Admin `DELETE /students/:id` | PASS | `HTTP 200` |
| 39 | Admin `GET /students/:deletedId` | PASS | `HTTP 404` |
| 40 | `GET /unknown-route` | PASS | `HTTP 404` |
| 41 | Password reset email API (`resetPasswordForEmail`) | FAIL (test domain) | Supabase rejected RFC-reserved `@example.com` (`Email address "...@example.com" is invalid`) |
| 42 | `supabase.auth.signOut()` clears session | PASS | `session === null` |

---

## 2. Backend Unit & Static Checks

- `node -c` passed on all 9 backend JS files (`server.js`, `config/supabase.js`, `controllers/studentController.js`, `middleware/auth.js`, `middleware/errorHandler.js`, `middleware/validateStudent.js`, `routes/authRoutes.js`, `routes/studentRoutes.js`, `services/studentService.js`).
- Mocked unit test suite (`14/14` groups passed): verified `requireAuth` (`503`/`401`/`403`/profile error mapping/`user_metadata.role` ignored), `requireRole`, `isStudentOwnedByUser`, `getStudentsForUser` (parameterized queries, LIKE escaping, dedupe, sorting), payload whitelisting, and route middleware wiring.
- Supabase Security Advisor after `20261223_harden_function_grants.sql`: revoked `EXECUTE` on `public.handle_new_user()`, `public.set_students_updated_at()`, and `public.set_profiles_updated_at()` from `public, anon, authenticated`. Only `public.is_admin()` remains callable by `authenticated` (required by RLS policies; returns only a boolean for the caller's own `auth.uid()`).

---

## 3. Browser Functional & Responsive Verification

Tested via live browser automation on `http://localhost:5173` and Chrome headless CDP:

- **Protected route redirect:** Visiting `/dashboard` while signed out redirected cleanly to `/login` (`PASS`).
- **Password visibility toggle:** Clicking `Show password` / `Hide password` toggled `type="text"` / `type="password"` (`PASS`).
- **Invalid credentials:** Wrong password stayed on `/login` and displayed `Incorrect email or password. Check your details and try again.` (`role="alert"`) (`PASS`).
- **Registration page:** Displays Full name, Email, Password, Confirm password, default Student access notice, and **0 role selectors** (`PASS`).
- **Forgot password page:** Accessible via `/login`, renders Email field and `Send reset link` button (`PASS`).
- **Student login (read-only RBAC):** Redirected to `/dashboard`, subtitle `"Viewing your authorized student record."`, showed only `Maya Verma` (`1` row), `0` `Add student` / `Edit` / `Delete` buttons, profile dropdown showed `Student — Read-only`, and `Sign out` redirected to `/login` (`PASS`).
- **Admin login & refresh persistence:** Redirected to `/dashboard`, Navbar displayed `Priya Nair` with `Admin` badge, all `11` students rendered with `Add student`, `View details`, `Edit`, and `Delete`; full browser reload stayed on `/dashboard` with session intact and `0` console errors (`PASS`).
- **Responsive captures:**
  - `Login_Page.png` — `1920 × 1080` desktop (`PASS`, visually inspected).
  - `Student_Dashboard.png` — `1920 × 1080` authenticated Admin desktop (`PASS`, visually inspected).
  - `Login_Mobile.png` — `390 × 844` @2x Retina (`780 × 1688`), `scrollWidth === 390` (`PASS`, visually inspected).

---

## 4. Build, Lint & Packaging Checks

- `npm run lint` (`oxlint`): **0 errors**, 1 expected warning (`react(only-export-components)` on `useAuth` exported alongside `AuthProvider` in `src/context/AuthContext.jsx`).
- `npm run build` (`vite build`): **PASS** (`849ms`, 2,297 modules transformed).
- **Secret scan & ZIP verification:** Verified below before delivery (zero `.env`, zero `node_modules`, zero `.git`, zero `dist`, zero secrets, extracted `npm ci && npm run build`).

---

## 5. Known Limitations

1. **Email verification & password-reset inbox round-trip:** Because automated tests used disposable `@example.com` addresses (and Supabase rejects outgoing emails to RFC-reserved `@example.com`), clicking an actual verification email or password-reset email link in a real inbox was **not** executed automatically. Test manually with your own real email address after configuring Redirect URLs in Supabase Dashboard.
2. **Legacy Postman collection:** `postman/Student-Management-API.postman_collection.json` reflects the pre-auth CRUD endpoints; pass a valid Admin `Authorization: Bearer <access_token>` header when running it against the auth-protected API.
3. **Seeded records department:** The 10 legacy JSONPlaceholder rows use `department: "Unassigned"` so no fake academic departments were invented.
4. **No secret keys in ZIP:** Configure `.env` and `backend/.env` privately from their `.env.example` templates after extracting.
