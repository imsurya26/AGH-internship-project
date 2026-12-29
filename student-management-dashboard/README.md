# Student Management Dashboard (Auth + RBAC + AI Chatbot + RAG Document Assistant)

A full-stack Student Management Dashboard built with **React + Vite**, **Node.js + Express.js**, **Supabase** (PostgreSQL + `pgvector` + Auth + Row Level Security), a read-only **Groq AI Student Assistant**, and a dedicated, multi-format **RAG Document Assistant** powered by local multilingual embeddings (`Xenova/paraphrase-multilingual-MiniLM-L12-v2`, 384-dim, English + Tamil) and local OCR (`tesseract.js`).

## Normal AI Chatbot vs. RAG Document Assistant

| Feature | Normal AI Chatbot (`/chatbot` & floating drawer) | RAG Document Assistant (`/rag`) |
|---|---|---|
| Purpose | Read-only Q&A over authorized `public.students` records | Grounded Q&A over user-uploaded documents with source citations |
| Backend Routes | `GET /chat/status`, `POST /chat/stream` (SSE) | `GET /api/rag/status`, `/api/rag/documents*`, `POST /api/rag/chat` |
| Data Source | 6 allowlisted Supabase RLS tools on `public.students` | Owner-isolated `public.rag_documents` + `public.rag_chunks` (`pgvector`) |
| Cross-feature Access | Does **not** read uploaded documents | Does **not** access `public.students` database records |
| Chat History | Separate session-only `useState` (cleared on sign-out) | Separate session-only `useState` (cleared on sign-out) |
| LLM Provider | Groq (`openai/gpt-oss-120b`, configurable via `GROQ_MODEL`) | Groq (`openai/gpt-oss-120b`, configurable via `GROQ_MODEL`) |

## RAG Architecture

```text
Document Upload Flow:
React (/rag Knowledge Base)
  -> Vite proxy (/api/rag) -> Express (POST /api/rag/documents)
  -> requireAuth + rate limiter (10 req/60s) + Multer temp disk storage (UUID filename, 20 MB/file, max 10 files)
  -> SHA-256 content hash deduplication (per owner) -> public.rag_documents (status: extracting)
  -> Parser registry + magic-byte / zip-bomb / XXE / null-byte validation (+ local Tesseract OCR when needed)
  -> Document-aware chunking (950 chars / 150 overlap Latin; 450 / 80 non-ASCII/Tamil-dense)
  -> Local Transformers.js embeddings (Xenova/paraphrase-multilingual-MiniLM-L12-v2, q8, 384-dim, mean+L2 norm)
  -> Batch insert into public.rag_chunks (user-scoped JWT client + RLS) -> verify count -> status: ready
  -> Temp original deleted immediately after indexing (kept up to 30 min only on transient retryable failure)

Question Answering Flow:
React (/rag Document Chat)
  -> POST /api/rag/chat ({ question, documentIds, history <= 6 })
  -> Summary/comparison query? Proportional even sampling (<= 12 chunks) across selected Ready docs
  -> Otherwise: embed question (same 384-dim model) -> public.match_rag_chunks (SECURITY INVOKER, RLS + 'simple' FTS hybrid)
  -> Deduplicate (Jaccard > 0.8), threshold (>= 0.18), short-circuit if 0 matches (no Groq call)
  -> Dedicated 15-rule RAG system prompt + <excerpt> tags -> Groq completion
  -> Normalize 【N】 -> [N], strip hallucinated out-of-range citation IDs -> return answer + expandable citations
```

## Technology Stack

- **Frontend:** React 19, Vite 8, React Router DOM, JavaScript (ES6+/JSX), plain CSS3 custom properties (light + dark theme), `@supabase/supabase-js`, `react-markdown`, `remark-gfm`, `lucide-react`, Oxlint
- **Backend:** Node.js (`v24.13.1`), Express.js (`^5.3.0`, CommonJS), `@supabase/supabase-js` (`^2.121.0`), `groq-sdk` (`^1.6.0`), `multer` (`^2.5.0`), `cors`, `dotenv`
- **RAG Parsing & OCR:** `pdf-parse` (`^2.4.5`), `mammoth` (`^1.13.1`), `xlsx` (`^0.18.5`), `jszip` (`^3.10.2`), `fast-xml-parser` (`^5.12.2`), `yaml` (`^2.9.1`), `htmlparser2` (`^12.0.0`), `tesseract.js` (`^7.0.0`)
- **Embeddings & Vectors:** `@huggingface/transformers` (`^4.4.0`), `Xenova/paraphrase-multilingual-MiniLM-L12-v2` (`dtype: 'q8'`, CPU, **384 dims**, max `512` tokens, cached at `backend/.cache/transformers`), Supabase PostgreSQL 17 + `pgvector` (`0.8.2`) + `pg_trgm` (`1.6`)
- **API Collections:** `postman/Student-Management-API.postman_collection.json`, `postman/RAG-API.postman_collection.json`

## Verified File-Format Support Matrix

| Format / Extensions | Extractor / Library | Tested Live | Known Limitations |
|---|---|---|---|
| **PDF** (`.pdf`) | `pdf-parse` v2 (`PDFParse`, per-page text) | **Yes** (`sample_report.pdf`, `corrupted.pdf`) | Encrypted/password PDFs rejected (`422`); scanned PDFs (`< 30` chars/page) fall back to OCR (max `8` pages). |
| **DOCX** (`.docx`) | `mammoth` (`extractRawText`) | **Yes** (`os_syllabus.docx`) | Encrypted OLE-wrapped DOCX rejected (`422`). |
| **Spreadsheets** (`.xlsx`, `.xls`, `.csv`, `.tsv`) | `xlsx` (SheetJS, UTF-8 string mode for CSV/TSV) | **Yes** (`research_budget.xlsx`, `course_catalog.csv`) | Capped at `5,000` rows/sheet; formulas not executed (`cellFormula: false`). `.xls`/`.tsv` implemented, not separately uploaded in live fixture run. |
| **Presentations** (`.pptx`) | `jszip` + `fast-xml-parser` (`processEntities: false`) | **Yes** (`architecture_deck.pptx`) | Zip-bomb guard: `500` entries, `50 MB` uncompressed max. |
| **OpenDocument** (`.odt`, `.odp`) | `jszip` + `fast-xml-parser` | Implemented (unit/syntax only) | Same zip-bomb & XXE guards; not separately tested with binary `.odt`/`.odp` fixtures live. |
| **Images** (`.png`, `.jpg`, `.jpeg`, `.webp`) | Local `tesseract.js` (`eng+tam`, `eng` fallback) | **Yes** (`hackathon_notice.png`) | First OCR run downloads `.traineddata` into `backend/.cache/tessdata`; noisy photos degrade accuracy. |
| **RTF** (`.rtf`) | Pure-JS RTF stripper | **Yes** (`hostel_policy.rtf`) | Basic text extraction; complex embedded objects skipped. |
| **Structured** (`.json`, `.xml`, `.yaml`, `.yml`) | Native `JSON.parse`, `fast-xml-parser`, `yaml` | **Yes** (`lab_policy.json`, `exam_schedule.xml`, `library_rules.yaml`) | XML external entities disabled (`processEntities: false`). |
| **Web** (`.html`, `.htm`) | `htmlparser2` | **Yes** (`transport_notice.html`) | Strips `<script>`, `<style>`, `<noscript>`, `<svg>`, `<template>`; never executes JS or fetches remote assets. |
| **Plain Text & Code** (`.txt`, `.md`, `.py`, `.js`, `.jsx`, `.ts`, `.tsx`, `.mjs`, `.cjs`, `.java`, `.c`, `.cpp`, `.h`, `.sql`, `.css`, `.go`, `.rs`, `.rb`, `.php`, `.sh`, `.ini`, `.toml`) | UTF-8 safe decoder (null-byte sniff) | **Yes** (`internship_guide.txt`, `dbms_notes.md`, `conflict_memo.md`, `gpa_helper.py`, `empty_doc.txt`) | Treated strictly as text; never executed. Binary files masquerading as text are rejected. |
| **Blocked / Unsupported** (`.exe`, `.dll`, `.bat`, `.cmd`, `.msi`, `.bin`, `.zip`, `.tar`, `.gz`, `.7z`, `.rar`, `.doc`, `.ppt`, `.env`, `.env.*`) | Explicit denylist | **Yes** (`fake_text.exe`, `.env`) | Returns HTTP `415`. Legacy `.doc`/`.ppt` require LibreOffice conversion (not bundled). |

## Upload Limits & Retention

- Maximum file size: **20 MB** (`RAG_MAX_FILE_SIZE_MB`)
- Maximum files per upload: **10** (`RAG_MAX_FILES_PER_UPLOAD`)
- Maximum chunks per document: **400** (`MAX_CHUNKS_PER_DOC`)
- Maximum extracted characters per document: **600,000** (`MAX_EXTRACTED_CHARS`)
- Rate limits: **10 uploads / 60 s** and **15 RAG chat requests / 60 s** per user
- **Retention & privacy:** Retrieved excerpts are sent to Groq (`GROQ_API_KEY`) for answer generation. Embeddings and OCR run **100% locally** on the backend. Original uploaded files are deleted immediately after indexing completes (held up to `30 min` in `os.tmpdir()/smd-rag-temp` only after a transient failure to enable **Retry**). RAG chat conversations are session-only (`useState`) and clear on sign-out or user switch.

## Database Schema & Security

Migrations live in `supabase/migrations/` (run in order in Supabase **SQL Editor**):
1. `20261221_create_students_table.sql` — `public.students` with unique email index and RLS.
2. `20261221_seed_students.sql` — 10 sample JSONPlaceholder records (`department: "Unassigned"`).
3. `20261223_add_auth_profiles_and_rls.sql` — `public.profiles`, `handle_new_user()` (defaults to `'student'`), `public.is_admin()`, strict RLS.
4. `20261223_harden_function_grants.sql` — revokes RPC execute on trigger functions.
5. `20261229_create_rag_schema.sql` — enables `vector` (`pgvector`) + `pg_trgm` in `extensions`, creates `public.rag_documents`, `public.rag_chunks` (`vector(384)`, GIN `'simple'` FTS index), strict **owner-only RLS** (`owner_id = auth.uid()` — even admins cannot read another user's private uploaded documents), and `SECURITY INVOKER` RPC `public.match_rag_chunks(...)`.

All `/api/rag/*` and `/chat/*` database operations use `createUserScopedClient(req.accessToken)` exclusively — **never** the service-role key.

## Environment Configuration

Copy `.env.example` → `.env` and `backend/.env.example` → `backend/.env` privately (actual `.env` files are gitignored and excluded from ZIP archives). **Never** expose secret keys with a `VITE_` prefix.

**Frontend — `.env`**
```env
VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<your-publishable-or-anon-key>
VITE_API_BASE_URL=
```

**Backend — `backend/.env`**
```env
PORT=3000
SUPABASE_URL=https://<your-project-ref>.supabase.co
SUPABASE_SECRET_KEY=<your-secret-or-service-role-key>
SUPABASE_PUBLISHABLE_KEY=<your-publishable-or-anon-key>
GROQ_API_KEY=<your-groq-api-key>
GROQ_MODEL=openai/gpt-oss-120b

# Optional RAG defaults
RAG_EMBEDDING_MODEL=Xenova/paraphrase-multilingual-MiniLM-L12-v2
RAG_EMBEDDING_DTYPE=q8
RAG_MAX_FILE_SIZE_MB=20
RAG_MAX_FILES_PER_UPLOAD=10
RAG_TOP_K=5
RAG_MIN_SIMILARITY=0.18
RAG_OCR_LANGS=eng+tam
```

## API Endpoints

| Method | Route | Access | Purpose |
|---|---|---|---|
| `GET` | `/` | Public | Health check (`200`) |
| `GET` | `/auth/me` | Authenticated | Verified user profile & role |
| `GET / POST / PUT / DELETE` | `/students`, `/students/:id` | Authenticated (`admin` writes) | Student CRUD |
| `GET` | `/chat/status` | Authenticated | Normal student-DB AI status |
| `POST` | `/chat/stream` | Authenticated (15/60s) | Normal student-DB AI SSE stream |
| `GET` | `/api/rag/status` | Authenticated | RAG models, dims, limits, extensions |
| `GET` | `/api/rag/documents` | Authenticated (owner only) | List user's uploaded docs & status |
| `POST` | `/api/rag/documents` | Authenticated (10/60s) | Multipart upload (`files`), returns `202` |
| `GET` | `/api/rag/documents/:id` | Authenticated (owner only) | Metadata + up to 5 indexed preview chunks |
| `POST` | `/api/rag/documents/:id/retry` | Authenticated (owner only) | Retry failed job if temp file still exists (`409` if expired) |
| `DELETE` | `/api/rag/documents/:id` | Authenticated (owner only) | Delete doc + cascaded `rag_chunks` |
| `POST` | `/api/rag/chat` | Authenticated (15/60s) | Grounded Q&A with validated `[N]` citations |

## Installation & Manual Execution

**Terminal 1 — Backend (`http://localhost:3000`)**
```bash
cd backend
npm install
npm start
```
*(Optional watch mode: `npm run dev`. First embedding request downloads & caches `Xenova/paraphrase-multilingual-MiniLM-L12-v2` into `backend/.cache/transformers`, ~14 s on first load; first OCR request caches `.traineddata` in `backend/.cache/tessdata`. On npm 11, check `onnxruntime-node` binaries exist if install-script warnings appear.)*

**Terminal 2 — Frontend (`http://localhost:5173`)**
```bash
npm install
npm run dev
```

Frontend verification commands:
```bash
npm run lint     # oxlint check
npm run build    # production build -> dist/
npm run preview  # preview dist/ locally
```

**Live RAG Evaluation & Postman Testing:**
```bash
# Requires running backend + configured backend/.env (creates & cleans up 2 temp users):
node tests/rag/evaluate-rag.mjs
```
Import `postman/RAG-API.postman_collection.json` into Postman, set `accessToken` to your Bearer JWT, and attach a synthetic fixture (e.g. `tests/fixtures/internship_guide.txt`) to `files` on the upload request.

## Verified Evaluation Summary

- **Live RAG suite (`tests/rag/evaluate-rag.mjs`):** **27 / 27 passed** (15 valid files across PDF, DOCX, XLSX, PPTX, CSV, JSON, XML, YAML, HTML, PY, RTF, MD, TXT, PNG OCR; negative `.exe`/`.env`/duplicate/corrupted/empty/malformed-UUID; HTML script stripping; cross-user API+RLS isolation; Tamil cross-lingual retrieval; conflicting multi-doc deadlines; single-doc scoping; prompt-injection defense; unsupported-question refusal; delete cascade; `/chat/status` + `/students` regressions).
- **RAG Postman collection (local Node HTTP runner):** **9 / 9 passed** (`proof/rag-postman-results.txt`).
- **Lint & Build:** `oxlint` **0 errors, 1 pre-existing warning** (`useAuth` in `AuthContext.jsx`); `vite build` **PASS** (`index-D6F4breb.css` `66.72 kB`, `index-CDXEkZ7q.js` `789.92 kB`).
- **Browser QA:** 7 genuine screenshots captured in `proof/` (`01-dashboard.png` through `07-rag-mobile-view.png`), **0 console errors**, dark mode & `390×844` mobile zero overflow.

## Limitations

- Groq free tier on `openai/gpt-oss-120b` enforces **8,000 TPM** and **100 RPD**; rapid bursts trigger HTTP `429`.
- Legacy binary `.doc` / `.ppt` and encrypted documents are not supported.
- Scanned PDF OCR is capped at `8` pages; `.odt` / `.odp` / `.xls` / `.tsv` parsers were not separately tested with binary live fixtures.
- Original uploaded files are not retained in Supabase Storage; the Document Preview modal displays indexed chunks from `public.rag_chunks`.
- Downloadable model caches (`backend/.cache/`) and actual `.env` files are excluded from Git and submission ZIPs and initialize automatically on first use once env vars are configured.
