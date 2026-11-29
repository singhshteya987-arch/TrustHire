# TrustHire — Technology Stack Evaluation & Finalization

## 1. Proposed Stack Evaluation & Compatibility Assessment

Every technology in the proposed stack has been evaluated against the functional requirements, security boundaries, and deployment constraints (**Vercel + Render + Supabase**).

### 1.1 Frontend Stack

| Layer | Technology | Decision | Evaluation & Trade-offs |
| :--- | :--- | :--- | :--- |
| **UI Library** | React 18 + TypeScript (strict) | **Approved** | Industry standard, strong ecosystem, strict typing prevents API contract drift. |
| **Build Tool** | Vite | **Approved** | Fast HMR, optimal static bundle output for Vercel (`dist/`), zero SSR server needed on Vercel. |
| **Styling & Components** | Tailwind CSS + shadcn/ui | **Approved** | Accessible Radix-based primitives owned in-repo; fast hackathon velocity without runtime CSS-in-JS overhead. |
| **Routing** | React Router v6/v7 | **Approved** | Clean client-side SPA routing with role-guarded route wrappers. Requires `vercel.json` rewrite (`/* -> /index.html`) for deep links. |
| **Server State** | TanStack Query (React Query) | **Approved** | Handles caching, optimistic/invalidated consent updates, pagination, and loading/error states cleanly. |
| **Forms & Validation** | React Hook Form + Zod | **Approved** | Reuses shared Zod schemas across frontend forms and backend request validation. |

### 1.2 Backend Stack

| Layer | Technology | Decision | Evaluation & Trade-offs |
| :--- | :--- | :--- | :--- |
| **Runtime & Framework** | Node.js (LTS 20/22) + Express.js + TypeScript | **Approved** | Lightweight, predictable on Render Web Services, full middleware control for Multer, rate limiting, Helmet, CORS, and centralized error handling. |
| **API Style** | REST API (versioned `/api/v1`) | **Approved** | Simple resource semantics, works cleanly with Supertest, multipart file uploads, and signed URL responses. |
| **ORM** | Prisma ORM | **Approved (with pooling config)** | Type-safe queries and deterministic migrations (`prisma migrate deploy`). **Deployment Caveat**: On Supabase, runtime queries must use the Supavisor/PgBouncer pooled `DATABASE_URL` (`?pgbouncer=true`), while `prisma migrate deploy` must use `DIRECT_URL` (port 5432) to avoid prepared-statement/advisory-lock failures. |

### 1.3 Database & Storage

| Layer | Technology | Decision | Evaluation & Trade-offs |
| :--- | :--- | :--- | :--- |
| **Database** | PostgreSQL (hosted on Supabase) | **Approved** | Relational integrity for offers, organizations, consents, and append-only audit logs; supports JSONB for structured extraction/audit metadata. |
| **File Storage** | Supabase Storage (Private Buckets + Signed URLs) | **Approved** | Satisfies Render's ephemeral filesystem constraint. **Security rule**: Never make offer/evidence buckets public; backend holds `SUPABASE_SERVICE_ROLE_KEY` and generates short-lived (e.g., 60–120s) signed download URLs only after RBAC + consent checks pass. |

### 1.4 Authentication & Security

| Layer | Technology | Decision | Evaluation & Trade-offs |
| :--- | :--- | :--- | :--- |
| **Auth Tokens** | JWT (`jsonwebtoken` or `jose`) | **Approved (with hardening)** | Stateless verification on API requests. **Hardening**: Use short-lived Access Tokens (15 min) + stateful Refresh Tokens (`RefreshToken` table or hashed token in `httpOnly`, `Secure`, `SameSite=None` cookie or explicit rotation endpoint) so revocation/logout works immediately. *Note on Vercel/Render cross-origin*: Because Vercel (`*.vercel.app`) and Render (`*.onrender.com`) are different eTLD+1 sites, third-party `SameSite=None` cookies can be blocked by strict browsers (Safari ITP). **Decision**: Use `Authorization: Bearer <accessToken>` in memory + refresh token rotated via secure API or `SameSite=None; Secure` with explicit fallback consideration—documented in `SECURITY_PLAN.md`. |
| **Password Hashing** | `bcrypt` (or `bcryptjs`) | **Approved (prefer `bcryptjs` or pinned `bcrypt` prebuilds)** | **Deployment Caveat**: Native `bcrypt` requires C++ build tools (`node-gyp`) during Render builds if prebuilt binaries miss the Node ABI. `bcrypt` works on Render Node 20 Linux x64, or `bcryptjs` offers zero native-build risk with identical `$2b$` compatibility. We will use `bcrypt` (with Node 20 LTS) and verify build on Render, keeping `bcryptjs` as a drop-in fallback if native build issues arise. |
| **Authorization** | Role-Based + Resource/Consent-Based Access Control | **Approved** | RBAC alone is insufficient for TrustHire: an HR user cannot read just any offer; access also requires **Organization verification** and **Candidate `ConsentGrant`**. |

### 1.5 Document Processing & OCR (Critical Render Evaluation)

| Component | Proposed | Compatibility & Risk Assessment | Final Decision |
| :--- | :--- | :--- | :--- |
| **Upload Middleware** | Multer (`memoryStorage`) | Render has an ephemeral disk and small memory on free/starter instances (512 MB RAM on Free). `diskStorage` risks orphaned temp files; `memoryStorage` with strict `5 MB` file size limit keeps buffers bounded and streams directly to Supabase Storage. | **Use `multer.memoryStorage()` with 5 MB max limit and single-file caps.** |
| **Hashing** | Node built-in `crypto` (`sha256`) | Zero extra dependencies, fast, deterministic. | **Approved (`node:crypto`).** |
| **PDF Validation** | Magic-byte check (`%PDF-`) + `pdf-parse` structural parse | Checking only `file.mimetype` or `.pdf` extension is trivially spoofable. Validate magic bytes + parse structure + reject encrypted/corrupted payloads or active JS actions if detected. | **Approved.** |
| **OCR & Text Extraction** | `pdf-parse` + `tesseract.js` | **CRITICAL RENDER CONCERN**: Full PDF-to-image rasterization (`pdf2pic` / `canvas` / `poppler` / `ghostscript`) often fails or OOMs on Render's 512 MB instances because native binaries (`poppler-utils`, `libcairo`) are not installed by default in Render's Node environment without a custom Dockerfile. Additionally, `tesseract.js` spawns WASM workers (~150–250 MB RAM). | **Two-tier Extraction Strategy**:<br>1. **Primary**: Pure-JS `pdf-parse` (or `pdfjs-dist` legacy build) extracts embedded text cleanly in <50 MB RAM.<br>2. **Secondary (Scanned PDFs / Image Evidence)**: Run `tesseract.js` on image uploads (PNG/JPG evidence) or PDFs with low text density using a single queued, memory-bounded worker (or `pdfjs-dist` + pure-JS PNG encoding / `sharp` if native available, otherwise flag scanned PDF for `MANUAL_REVIEW_REQUIRED` if OCR worker exceeds threshold). Never spawn parallel Tesseract workers on a 512 MB Render instance. |

### 1.6 Testing & Code Quality

| Category | Tools | Purpose |
| :--- | :--- | :--- |
| **Unit & Integration** | Vitest + Supertest | Business logic (state machines, duplicate scoring, consent guard, k-anonymity) + Express route integration tests. |
| **End-to-End** | Playwright | Critical user flows (register, upload offer, HR verify, consent grant/revoke, fraud appeal) against local/staging builds. |
| **Linting & Formatting** | ESLint + Prettier + `tsc --noEmit` | Enforced in CI and pre-merge checks with `strict: true`. |

---

## 2. Finalized Technology Stack Summary

- **Monorepo Tooling**: npm workspaces (`apps/web`, `apps/api`, `packages/shared`) with TypeScript strict mode across all packages.
- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui, React Router, TanStack Query, React Hook Form, Zod, Lucide Icons.
- **Backend**: Node.js 20 LTS, Express.js, TypeScript, Prisma ORM, Zod, Helmet, `express-rate-limit`, `cors`, `morgan`/`pino`, `bcrypt`, `jsonwebtoken`, `multer`, `pdf-parse`, `tesseract.js`, `@supabase/supabase-js`.
- **Database & Storage**: Supabase Managed PostgreSQL + Supabase Private Storage Buckets.
- **Testing & QA**: Vitest, Supertest, Playwright, ESLint, Prettier.
- **Hosting**: Vercel (Frontend), Render Web Service (Backend), Supabase (DB + Storage).
