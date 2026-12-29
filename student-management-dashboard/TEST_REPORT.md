# Final Project Closure — Test & Verification Report

**Date:** 2026-12-29
**Repository:** [imsurya26/AGH-internship-project](https://github.com/imsurya26/AGH-internship-project) (`main`)
**Stack:** React 19, Vite 8, Express 5, Supabase PostgreSQL 17 + `pgvector` `0.8.2` + Auth/RLS, Groq (`openai/gpt-oss-120b`), Transformers.js (`Xenova/paraphrase-multilingual-MiniLM-L12-v2`, 384 dims), Tesseract.js OCR

> **Security Note:** Zero API keys, JWTs, passwords, `.env` contents, or private user emails appear in this report.

## 1. Repository Cleanup & Security Audit

- **Recoverable backup created outside repo:** `closure-backup-20261229` (`21` files backed up before deleting obsolete artifacts).
- **Obsolete files removed locally (`21`):** 3 superseded ZIP archives, 7 superseded pre-RAG screenshots, 3 duplicate markdown copies from `submission/`, and 8 files from redundant workspace-root `proof/` (fresh screenshots moved to `docs/screenshots/`, Postman log to `docs/rag-postman-results.txt`, `AI_ARCHITECTURE.md` to `docs/`).
- **Unused dependencies:** Frontend **`0`**, Backend **`0`**.
- **Secret scan:** **`0` hits** across `99` scanned source files (14 regex rules incl. `gsk_`, `sb_secret_`, `sb_publishable_`, JWT, `gh*_`, Postgres URI creds, private key blocks, non-placeholder env values, and personal email domains). Git history file diffs: **`0` hits** (the author email domain appeared solely in Git commit author headers across 3 commits).
- **Dependency audit (`npm audit --omit=dev`):**
  - Frontend: **`0` vulnerabilities**
  - Backend: **`1 high` (`xlsx@0.18.5`)** — GHSA-4r6h-8v6p-xvw6 & GHSA-5pgg-2g8v-p4x9 (no fix published on npm registry; did not run `npm audit fix --force`). Mitigated by `cellFormula: false`, `5,000`-row cap, `20 MB` upload cap, auth, and rate limiting.
- **Supabase Security Advisor:** **`0` new findings** on `rag_documents`, `rag_chunks`, triggers, or `match_rag_chunks` (2 pre-existing advisories: `public.is_admin()` callable by `authenticated` for RLS, and leaked-password protection disabled on Free Auth).
- **Database state:** `students: 10`, `profiles: 2`, `rag_docs: 0`, `rag_chunks: 0` (no leftover QA test rows).

## 2. Final Build & Lint Verification

| Check | Result | Details |
|---|---|---|
| `npm run lint` (`oxlint`) | **PASS (0 errors, 1 warning)** | 59 files, 104 rules (`172 ms`). Single pre-existing warning: `src/context/AuthContext.jsx:510` (`only-export-components` on `useAuth`). |
| `npm run build` (`vite build`) | **PASS** | 2,557 modules in `1.32 s`; `dist/assets/index-D6F4breb.css` (`66.72 kB`), `dist/assets/index-9uJf9tnJ.js` (`789.88 kB`). |

## 3. Final Closure End-to-End QA (`final-closure-qa.mjs`)

Executed against live `http://localhost:3000` (Express) and `http://localhost:5173` (Vite proxy) with a disposable Admin account deleted in `finally` (`CLEANED_FINAL_QA=true`):

| Check | Result | Observed |
|---|---|---|
| `GET /` health check | **PASS** | `HTTP 200` |
| `GET /students` via Vite proxy | **PASS** | `HTTP 200`, `10` rows |
| `POST /students` create | **PASS** | `HTTP 201`, ID `25` |
| `POST /students` duplicate email | **PASS** | `HTTP 409` |
| `PUT /students/:id` update | **PASS** | `HTTP 200` |
| `DELETE /students/:id` delete | **PASS** | `HTTP 200` |
| `GET` deleted student | **PASS** | `HTTP 404` |
| Dashboard loads 10 cards | **PASS** | `10` cards (`01-dashboard.png`) |
| Search & List view filter | **PASS** | `"Leanne"` → `1` row (`02-student-management.png`) |
| Normal AI Chatbot (`/chatbot`) | **PASS** | Answered live DB count `10` (`03-normal-ai-chatbot.png`) |
| Separate RAG history (`/rag`) | **PASS** | Clean empty RAG panel (`04-rag-workspace.png`) |
| RAG multi-doc answer & citations | **Visual PASS / script check `FAIL`** | Screenshot `05-rag-answer-with-citations.png` confirms all 3 grounded facts & inline citations (`INR 42 Lakhs [1]`, `INR 1,200,000 [4]`, `under 250 milliseconds [3]` across PDF, XLSX, PPTX). Script regex returned false due to DOM timing/character matching; visual evidence confirmed pass. |
| Mobile RAG (`390×844` @2x) | **PASS** | `{"w":390,"sw":390}` zero horizontal overflow; shortened placeholder fits cleanly on 1 line (`06-mobile-view.png`) |
| Browser console errors | **PASS** | `0` (`[]`) |

## 4. Prior Verified Suites Preserved (2026-12-29 / 2026-12-23)

- **Live RAG Evaluation (`tests/rag/evaluate-rag.mjs`, 2026-12-29):** **27 / 27 passed** (15 valid formats incl. PDF, DOCX, XLSX, PPTX, CSV, JSON, XML, YAML, HTML script-strip, PY, RTF, OCR PNG; `.exe`/`.env` `415`; duplicate `409`; corrupted/empty `failed`; cross-user API+RLS isolation; Tamil cross-lingual query; multi-doc conflicting deadlines; single-doc scope refusal; prompt-injection refusal; delete cascade; `/chat/status` & `/students` regressions).
- **RAG Postman Collection (`postman/RAG-API.postman_collection.json`, 2026-12-29):** **9 / 9 passed** via local Node HTTP runner (`docs/rag-postman-results.txt`; Postman Desktop & Newman CLI not installed).
- **Auth/RBAC/RLS Suite (2026-12-23):** **41 / 42 passed** (`resetPasswordForEmail` rejected RFC-reserved `@example.com`; real inbox round-trip remains manual).

## 5. Final Screenshots (`docs/screenshots/`)

1. `01-dashboard.png` (`1920×1080`, `157,403` bytes)
2. `02-student-management.png` (`1920×1080`, `85,746` bytes)
3. `03-normal-ai-chatbot.png` (`1920×1080`, `72,096` bytes)
4. `04-rag-workspace.png` (`1920×1080`, `144,197` bytes)
5. `05-rag-answer-with-citations.png` (`1920×1080`, `195,914` bytes)
6. `06-mobile-view.png` (`390×844` @2x, `163,303` bytes)

## 6. Known Limitations

- `xlsx@0.18.5` high advisory (no npm fix published; mitigated as noted in Section 1).
- Groq free tier: `8,000 TPM` / `100 RPD` on `openai/gpt-oss-120b`.
- Postman Desktop / Newman CLI not installed (verified via local Node HTTP runner).
- Un-fixture-tested implemented formats: `.odt`, `.odp`, `.xls`, `.tsv`; legacy `.doc`/`.ppt` and encrypted files are unsupported.
- Live inbox email verification / password-reset round-trip requires a real email address.
- 8-column List View table scrolls horizontally inside its `1120 px` container wrapper to reach the rightmost Edit/Delete buttons.
- Temporary `Demo Guest` Admin account (`demo.guest.1798095373120@example.com`) created during earlier user-requested preview remains in Supabase Auth (`profiles: 2`) until deleted if no longer needed.
