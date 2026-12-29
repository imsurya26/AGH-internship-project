# Student Management Dashboard

A full-stack **Student Management Dashboard** built as an AGH internship and portfolio project with **React + Vite**, **Node.js + Express.js**, **Supabase** (PostgreSQL + `pgvector` + Auth + Row Level Security), a read-only **Groq AI Student Assistant** (`/chatbot`), and a dedicated, multi-format **RAG Document Assistant** (`/rag`) using local multilingual embeddings (English + Tamil) and local OCR.

## Screenshots

| Student Dashboard (Grid View) | List View & Search |
|---|---|
| ![Student Management Dashboard](./docs/screenshots/01-dashboard.png) | ![Student Management List View](./docs/screenshots/02-student-management.png) |

| Normal AI Chatbot (`/chatbot`) | RAG Workspace (`/rag`) |
|---|---|
| ![Normal AI Chatbot](./docs/screenshots/03-normal-ai-chatbot.png) | ![RAG Document Workspace](./docs/screenshots/04-rag-workspace.png) |

| Grounded RAG Answer & Citations | Mobile Responsive View (`390×844`) |
|---|---|
| ![RAG Answer with Citations](./docs/screenshots/05-rag-answer-with-citations.png) | ![Mobile RAG View](./docs/screenshots/06-mobile-view.png) |

## Key Features

- **Student Management CRUD:** Add, view details, edit, delete (with confirmation), real-time case-insensitive search, Grid/List toggle, derived statistics (total students, matching search, unique cities), validation, loading skeletons, error/retry, and empty states.
- **Supabase Authentication & RBAC:** Sign in (`/login`), registration with email verification (`/register`, defaulting every signup to `student`), forgot/reset password (`/forgot-password`, `/reset-password`), protected routes, session persistence, sign out, and server-side JWT verification with **Admin** (full CRUD + school-wide AI stats) vs. **Student** (read-only own record).
- **Normal AI Student Assistant (`/chatbot` & floating drawer):** Read-only Groq assistant (`openai/gpt-oss-120b`) backed by 6 allowlisted user-scoped Supabase RLS tools, SSE streaming, rate limiting (`15 req / 60 s`), prompt-injection rules, `Stop`/`Retry`/`Copy`, and separate session-only conversation history.
- **Dedicated RAG Document Assistant (`/rag`):** Two-panel workspace (collapsible **Knowledge Base** + **Document Chat**) supporting multi-file drag-and-drop uploads (`20 MB`/file, `10` files/batch), SHA-256 deduplication, local parsing + OCR (`tesseract.js`), boundary-aware chunking, local `384`-dim multilingual embeddings (`Xenova/paraphrase-multilingual-MiniLM-L12-v2`), Supabase `pgvector` hybrid retrieval, summary sampling, grounded answers in English & Tamil, inline `[1]..[N]` citation validation, expandable excerpts, chunk Preview modal, Retry, cascading Delete, and strict owner-only RLS isolation.
- **UI & Theme:** Swiss-minimal light and dark theme toggle (`localStorage` key `smd-theme`), WCAG AA contrast, sanitized Markdown/GFM tables (`react-markdown` + `remark-gfm`, zero `dangerouslySetInnerHTML`).

## Normal AI Chatbot vs. RAG Document Assistant

| Aspect | Normal AI Chatbot (`/chatbot`) | RAG Document Assistant (`/rag`) |
|---|---|---|
| Data source | 6 read-only RLS tools on `public.students` | Owner-only `public.rag_documents` & `public.rag_chunks` (`pgvector`) |
| Backend routes | `GET /chat/status`, `POST /chat/stream` (SSE) | `GET /api/rag/status`, `/api/rag/documents*`, `POST /api/rag/chat` |
| Cross-feature access | Cannot read uploaded documents | Cannot access `public.students` records |
| Chat history | Independent session-only `useState` | Independent session-only `useState` |

## Technology Stack

- **Frontend:** React 19, Vite 8, React Router DOM, JavaScript (ES6+/JSX), plain CSS3 custom properties, `@supabase/supabase-js`, `react-markdown`, `remark-gfm`, `lucide-react`, Oxlint
- **Backend:** Node.js (`v24.13.1`), Express.js (`^5.3.0`, CommonJS), `@supabase/supabase-js` (`^2.121.0`), `groq-sdk` (`^1.6.0`), `multer` (`^2.5.0`), `cors`, `dotenv`
- **RAG Processing:** `pdf-parse` (`^2.4.5`), `mammoth` (`^1.13.1`), `xlsx` (`^0.18.5`), `jszip` (`^3.10.2`), `fast-xml-parser` (`^5.12.2`), `yaml` (`^2.9.1`), `htmlparser2` (`^12.0.0`), pure-JS `.rtf` extractor, `tesseract.js` (`^7.0.0`)
- **Embeddings & Vectors:** `@huggingface/transformers` (`^4.4.0`), `Xenova/paraphrase-multilingual-MiniLM-L12-v2` (`dtype: 'q8'`, CPU, **384 dims**, max `512` tokens), Supabase PostgreSQL 17 + `pgvector` `0.8.2` + `pg_trgm` `1.6`

## Project Structure

```text
student-management-dashboard/
├── src/
│   ├── components/
│   │   ├── rag/                # RagWorkspace, DocumentUpload, DocumentList, DocumentStatus, RagChat, SourceCitations
│   │   └── *.jsx               # Auth pages, ProtectedRoute, Navbar, Dashboard, StudentCard/List/Form, ChatAssistant, ChatMessage, Footer
│   ├── context/AuthContext.jsx
│   ├── lib/supabase.js
│   ├── services/               # studentApi.js, chatApi.js, ragApi.js
│   ├── utils/validation.js
│   ├── App.jsx
│   ├── index.css
│   └── main.jsx
├── public/favicon.svg
├── backend/
│   ├── ai/                     # groqClient.js, systemPrompt.js, studentTools.js, chatService.js
│   ├── config/                 # supabase.js, ragConfig.js
│   ├── controllers/            # studentController.js, chatController.js, ragController.js
│   ├── middleware/             # auth.js, errorHandler.js, rateLimiter.js, uploadMiddleware.js, validateChat.js, validateStudent.js
│   ├── routes/                 # authRoutes.js, studentRoutes.js, chatRoutes.js, ragRoutes.js
│   ├── services/
│   │   ├── rag/                # parserRegistry.js, chunkingService.js, embeddingService.js, documentService.js, retrievalService.js, ragChatService.js
│   │   └── studentService.js
│   ├── server.js
│   ├── package.json
│   ├── package-lock.json
│   └── .env.example
├── supabase/migrations/        # Ordered PostgreSQL + Auth/RLS + pgvector migrations
├── postman/                    # Student-Management-API & RAG-API Postman v2.1 collections
├── tests/
│   ├── fixtures/               # 18 synthetic test documents across supported & rejected formats
│   └── rag/evaluate-rag.mjs    # Live end-to-end RAG evaluation & RLS isolation suite
├── docs/
│   ├── AI_ARCHITECTURE.md      # Student-DB Groq AI architecture & model benchmark
│   ├── rag-postman-results.txt # Local HTTP runner log for RAG Postman collection (9/9)
│   └── screenshots/            # Final genuine application screenshots
├── .env.example
├── .gitignore
├── package.json
├── package-lock.json
├── vite.config.js
├── README.md
└── TEST_REPORT.md
```

## Prerequisites & Setup

- Node.js `v20+` (verified on `v24.13.1`) and npm
- A free [Supabase](https://supabase.com/) project
- A [Groq](https://console.groq.com/) API key

### 1. Environment Variables
Copy the safe templates privately (never commit or zip actual `.env` files, and never use a `VITE_` prefix for server secrets):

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

### 2. Supabase Migrations
Run the SQL files in order inside Supabase **SQL Editor**:
1. `supabase/migrations/20261221_create_students_table.sql`
2. `supabase/migrations/20261221_seed_students.sql` *(optional 10 sample JSONPlaceholder records with `department: "Unassigned"`)*
3. `supabase/migrations/20261223_add_auth_profiles_and_rls.sql`
4. `supabase/migrations/20261223_harden_function_grants.sql`
5. `supabase/migrations/20261229_create_rag_schema.sql` *(enables `vector` + `pg_trgm`, creates owner-isolated `rag_documents`, `rag_chunks`, and `match_rag_chunks`)*

Under **Authentication → URL Configuration**, add Site URL `http://localhost:5173` and Redirect URLs `http://localhost:5173/login`, `http://localhost:5173/reset-password`. To promote your first verified Admin user:
```sql
update public.profiles set role = 'admin' where lower(btrim(email)) = lower('<your-email>');
```

### 3. Install & Start Locally
```bash
# Terminal 1 — Backend (http://localhost:3000)
cd backend
npm install
npm start

# Terminal 2 — Frontend (http://localhost:5173)
npm install
npm run dev
```
First embedding request downloads and caches `Xenova/paraphrase-multilingual-MiniLM-L12-v2` into `backend/.cache/transformers` (`~14 s`, `~144 MB` incl. OCR cache on first use); `backend/.cache/` is gitignored and excluded from submission archives.

### 4. Verification & Postman Testing
```bash
npm run lint                  # oxlint check
npm run build                 # production build -> dist/
node tests/rag/evaluate-rag.mjs  # live RAG eval + RLS isolation (requires running backend & backend/.env)
```
Import `postman/Student-Management-API.postman_collection.json` or `postman/RAG-API.postman_collection.json` into Postman, set `accessToken` to your Bearer JWT, and (for RAG upload) attach a synthetic fixture from `tests/fixtures/` to the `files` field.

## API Summary

| Method | Route | Access |
|---|---|---|
| `GET` | `/` | Public health check (`200`) |
| `GET` | `/auth/me` | Authenticated |
| `GET / POST / PUT / DELETE` | `/students`, `/students/:id` | Authenticated (`admin` writes; `student` read-only own record) |
| `GET` | `/chat/status` | Authenticated |
| `POST` | `/chat/stream` | Authenticated (`15 req / 60 s`, SSE) |
| `GET` | `/api/rag/status` | Authenticated |
| `GET / POST` | `/api/rag/documents` | Authenticated (owner-only; `10 uploads / 60 s`) |
| `GET / DELETE` | `/api/rag/documents/:id` | Authenticated (owner-only) |
| `POST` | `/api/rag/documents/:id/retry` | Authenticated (owner-only) |
| `POST` | `/api/rag/chat` | Authenticated (owner-only; `15 req / 60 s`) |

## Supported RAG File Formats

- **Verified live:** `.pdf` (incl. scanned OCR fallback), `.docx`, `.xlsx`, `.csv`, `.pptx`, `.png` (local Tesseract OCR `eng+tam` / `eng` fallback), `.rtf`, `.json`, `.xml` (XXE disabled), `.yaml`/`.yml`, `.html`/`.htm` (scripts/styles stripped), `.txt`, `.md`, `.py`.
- **Implemented (not separately fixture-tested live):** `.xls`, `.tsv`, `.odt`, `.odp`, `.jpg`/`.jpeg`/`.webp`, and plain-text source extensions (`.js`, `.jsx`, `.ts`, `.tsx`, `.java`, `.c`, `.cpp`, `.h`, `.sql`, `.css`, `.go`, `.rs`, `.rb`, `.php`, `.sh`, `.ini`, `.toml`).
- **Blocked (`415`):** `.exe`, `.dll`, `.bat`, `.cmd`, `.msi`, `.bin`, `.zip`, `.tar`, `.gz`, `.7z`, `.rar`, `.doc`, `.ppt`, `.env`, `.env.*`.

## Security, Privacy & Known Limitations

- **Server-only secrets & RLS:** `SUPABASE_SECRET_KEY` and `GROQ_API_KEY` stay strictly in `backend/.env`. All AI and RAG database calls use `createUserScopedClient(req.accessToken)` so PostgreSQL RLS enforces isolation (`owner_id = auth.uid()` for RAG — even admins cannot read another user's uploads).
- **Document retention:** Embeddings and OCR run locally. Only retrieved excerpts are sent to Groq for answer generation. Temporary original files are deleted immediately after indexing (`30 min` TTL only on transient retryable failure). Chat histories live solely in React `useState`.
- **Dependency advisory (`xlsx@0.18.5`):** `npm audit --omit=dev` reports **0** vulnerabilities in frontend and **1 high** advisory in backend (`xlsx@0.18.5` — no upstream npm fix published; mitigated here by `cellFormula: false`, `5,000`-row/sheet cap, `20 MB` upload cap, auth, and rate limiting).
- **Groq free tier:** `openai/gpt-oss-120b` enforces `8,000 TPM` and `100 RPD`.
- **Testing & UI notes:** Postman Desktop / Newman CLI were not installed; `RAG-API.postman_collection.json` was verified with a local Node.js HTTP runner (`docs/rag-postman-results.txt`). Email verification/password-reset inbox round-trips require a real non-`@example.com` email. On the 8-column List View table inside a `1120 px` container, the rightmost Action buttons scroll horizontally inside the table wrapper.
- See [`TEST_REPORT.md`](./TEST_REPORT.md) and [`docs/AI_ARCHITECTURE.md`](./docs/AI_ARCHITECTURE.md) for detailed results.

## Author

Built by **[@imsurya26](https://github.com/imsurya26)** — [AGH-internship-project](https://github.com/imsurya26/AGH-internship-project).
