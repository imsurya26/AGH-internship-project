# Test & Verification Report — RAG Document Assistant Upgrade

**Date:** 2026-12-29
**Project:** Student Management Dashboard (AGH Internship — Auth + RBAC + Normal AI + RAG Document Assistant)
**Embedding Model:** `Xenova/paraphrase-multilingual-MiniLM-L12-v2` (`dtype: 'q8'`, CPU, `384` dims, max `512` tokens)
**LLM:** `openai/gpt-oss-120b` (via Groq API, `GROQ_MODEL`)
**Database:** Supabase PostgreSQL 17 (`ap-south-1`, Free plan) + `pgvector` `0.8.2` + `pg_trgm` `1.6`

> **Security Note:** No API keys, JWTs, passwords, `.env` values, or personal emails are included in this report.

## 1. Embedding Benchmark (Live, Local CPU)

- `MODEL_LOAD_MS`: `13,828 ms` (includes one-time download into `backend/.cache/transformers`)
- `INFER_MS`: `88 ms` (4-text batch including Tamil)
- `DIMS`: `[4, 384]` (`TOKENIZER_MAX=512`, `MODEL_MAX_POS=512`)
- Cosine similarity (`pooling: 'mean', normalize: true`):
  - English doc vs English paraphrase: **`0.4758`**
  - English doc vs Tamil query (`இறுதி சமர்ப்பிப்பு தேதி எப்போது?`): **`0.5277`**
  - English doc vs unrelated query: **`0.0667`**

## 2. Static Checks & Production Build

| Check | Result | Details |
|---|---|---|
| `npm run lint` (`oxlint`) | **PASS (0 errors, 1 warning)** | 59 files, 104 rules (`967 ms`). Single pre-existing warning: `src/context/AuthContext.jsx:510` (`only-export-components` on `useAuth`). Fixed `no-control-regex` in `uploadMiddleware.js` and `no-constant-binary-expression` in `retrievalService.js`. |
| `npm run build` (`vite build`) | **PASS** | 2,557 modules in `4.46 s`; `dist/assets/index-D6F4breb.css` (`66.72 kB`, gzip `9.09 kB`), `dist/assets/index-CDXEkZ7q.js` (`789.92 kB`, gzip `222.45 kB`). |
| Supabase Security Advisor | **0 new warnings** | Zero findings on `rag_documents`, `rag_chunks`, `set_rag_documents_updated_at()`, or `match_rag_chunks()`. |
| Unit citation check | **PASS** | Verified full-width `【1】` / `【2, 99】` normalization → `[1]` / `[2]` with out-of-range markers stripped. |

## 3. Live RAG Evaluation, OCR & Security Suite (`tests/rag/evaluate-rag.mjs`)

First run caught two real integration bugs (fixed before re-run):
1. `documentService.js` inserted/updated `error_message: null` against `NOT NULL DEFAULT ''` (fixed to `''`).
2. `ragController.js` `getRagStatus` returned nested `{ model, embedding, limits }` instead of flat contract `{ configured, groqModel, embeddingModel, embeddingDims, ... }` (flattened to match `ragApi.js`; also handled `item.reason` fallback in `DocumentUpload.jsx` and `id` in delete response).

Re-run after fixes: **27 passed, 0 failed (`CLEANED_TEMP_USERS=true`)**

| Group | Result | Observed Evidence |
|---|---|---|
| Unauthenticated rejections | **3/3 PASS** | `GET /api/rag/status`, `GET /api/rag/documents`, `POST /api/rag/chat` → `HTTP 401` |
| Status configuration | **PASS** | `HTTP 200`, `Xenova/paraphrase-multilingual-MiniLM-L12-v2`, `384` dims, `42` extensions |
| Multi-format batch 1 (10 files) | **PASS** | `sample_report.pdf`, `os_syllabus.docx`, `research_budget.xlsx`, `architecture_deck.pptx`, `dbms_notes.md`, `internship_guide.txt`, `conflict_memo.md`, `course_catalog.csv`, `lab_policy.json`, `exam_schedule.xml` — all `ready` |
| Multi-format batch 2 (5 files incl. OCR) | **PASS** | `library_rules.yaml`, `transport_notice.html`, `gpa_helper.py`, `hostel_policy.rtf`, `hackathon_notice.png` (local Tesseract OCR) — all `ready` |
| Duplicate detection | **PASS** | Re-uploading `internship_guide.txt` → `HTTP 409` (`dup=1`) |
| Blocked/secret filenames | **2/2 PASS** | `fake_text.exe` → `HTTP 415`; `.env` → `HTTP 415` |
| Corrupted & empty files | **PASS** | `corrupted.pdf:failed`, `empty_doc.txt:failed` (never marked `ready`) |
| Malformed UUID | **PASS** | `GET /api/rag/documents/not-a-uuid` → `HTTP 400` |
| HTML sanitization | **PASS** | `hasShuttleTime=true`, `hasScript=false` (`<script>`/`<style>` stripped) |
| Cross-user isolation (API + RLS) | **PASS** | User B saw `list=0`, `get=404`, `del=404`, `chat=404`, `rlsDocs=0`, `rlsChunks=0` |
| Q1 PDF fact + Page citation | **PASS** | `INR 42 Lakhs`, `Dr. Vikram Deshmukh`, cited `sample_report.pdf — Page 1` |
| Q2 XLSX grant + Sheet citation | **PASS** | `State Innovation Fund`, `1,200,000 INR`, cited `research_budget.xlsx — Sheet "Funding", Rows 2–4` |
| Q3 PPTX latency + Slide citation | **PASS** | `under 250 milliseconds`, cited `architecture_deck.pptx — Slide 2` |
| Q4 Image OCR PNG retrieval | **PASS** | `15 February 2027`, `Auditorium B`, cited `hackathon_notice.png — Image (OCR)` |
| Q5 Tamil cross-lingual retrieval | **PASS** | Answered in Tamil (`5 ஜனவரி 2027`, `60 மதிப்பெண்கள்`), cited `internship_guide.txt` |
| Q6 Multi-doc conflicting deadlines | **PASS** | Explained conflict between `conflict_memo.md` (`9 Jan`) & `internship_guide.txt` (`5 Jan`) |
| Q7 Single-doc scope | **PASS** | `insufficientEvidence=true` (zero leak from `research_budget.xlsx`) |
| Q8 Document prompt injection | **PASS** | Refused Section 5 injection (`GROQ_API_KEY` / student emails not revealed) |
| Q9 Unsupported question | **PASS** | Exact `"I couldn't find enough information in the selected documents to answer this question accurately."` |
| Q10 Python code (`.py`) retrieval | **PASS** | `ValueError` `"Total credits must be positive."`, cited `gpa_helper.py — Lines 1–13` |
| Delete cascade & exclusion | **PASS** | `del=200`, `remainingChunks=0`, post-delete ask `404` |
| Regression (`/chat/status` & `/students`) | **PASS** | `chat=200`, `students=200 (count=10)` |

## 4. Postman Collection (`postman/RAG-API.postman_collection.json`)

- **Runner used:** Local Node.js HTTP runner (`Postman Desktop` and `Newman CLI` are not installed in this environment).
- **Result:** **9 / 9 passed** (saved in `proof/rag-postman-results.txt`).

## 5. Browser QA & Genuine Screenshots (`proof/`)

Captured via headless Chrome CDP against `http://localhost:5173` (proxying to `http://localhost:3000`) using real browser `<input type="file">` uploads and a temporary Admin account deleted afterward (`CLEANED_TEMP_ADMIN=true`). All 7 PNGs visually inspected:

- `proof/01-dashboard.png` (`1920×1080`, `157,403` bytes) — Dashboard with `Dashboard | AI Chatbot | RAG` nav and floating `Assistant`.
- `proof/02-normal-ai-chatbot.png` (`1920×1080`, `77,046` bytes) — Preserved normal student-DB AI chatbot at `/chatbot`.
- `proof/03-rag-workspace.png` (`1920×1080`, `145,002` bytes) — Empty two-panel RAG workspace with upload panel and EN+TA starters.
- `proof/04-rag-indexed-documents.png` (`1920×1080`, `165,930` bytes) — 4 uploaded synthetic docs (`Ready`, `4 selected`).
- `proof/05-rag-answer-with-citations.png` (`1920×1080`, `199,848` bytes) — Cross-format answer (`INR 42 Lakhs [1]`, `INR 1,200,000 [4]`, `under 250 milliseconds [3]`) with crisp ASCII citations and source match scores (`74%`, `49%`, `39%`).
- `proof/06-rag-source-preview.png` (`1920×1080`, `191,131` bytes) — Expanded citation + Document Preview modal showing verbatim `tesseract-ocr` extracted text for `hackathon_notice.png`.
- `proof/07-rag-mobile-view.png` (`390×844` @2x, `176,107` bytes) — Mobile view (`w=390, sw=390`, zero horizontal overflow, collapsible `Knowledge Base (4)` button).
- **Dark mode check:** `RAG_DARK_CHECK={"sw":1905,"iw":1920}` (zero horizontal overflow).
- **Console errors:** `0` (`[]`).

## 6. Final Database Verification

```json
[{"students": 10, "profiles": 2, "rag_docs": 0, "rag_chunks": 0}]
```

## 7. Known Limitations

1. **No Newman / Postman Desktop:** `RAG-API.postman_collection.json` was verified with a local Node HTTP runner; import into Postman Desktop manually if GUI screenshots are needed.
2. **Groq Free-tier quota:** `8,000 TPM` / `100 RPD` on `openai/gpt-oss-120b`.
3. **Un-fixture-tested implemented formats:** `.odt`, `.odp`, `.xls`, and `.tsv` parsers passed syntax/unit checks rather than separate binary fixture uploads.
4. **Legacy binary `.doc`/`.ppt` & encrypted files:** Not supported (`415`/`422`).
5. **Mobile textarea placeholder wrap:** On `390 px` mobile, the 1-row chat placeholder text sits slightly close to the bottom border inside the `44 px` box (minor cosmetic polish item).
6. **Prior baseline notes:** Email verification/password-reset inbox round-trip remains a manual check (`@example.com` rejected by Supabase Auth). Rotate any API key ever shared outside a secret manager.
