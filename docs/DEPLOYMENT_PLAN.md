# TrustHire — Deployment Architecture & Cloud Operations Plan

## 1. Cloud Topology (Vercel + Render + Supabase)

```mermaid
flowchart TB
    User["End Users (Candidates, HR, Admins)"] -->|HTTPS| Vercel["Vercel Edge Network (apps/web Static Vite Build)"]
    Vercel -->|HTTPS REST API + JWT| Render["Render Web Service (apps/api Node.js 20 Express)"]
    Render -->|TLS Port 6543 Supavisor Pool| SupaPG[("Supabase PostgreSQL")]
    Render -.->|TLS Port 5432 Direct Migrations| SupaPG
    Render -->|HTTPS Service Role SDK| SupaStore["Supabase Private Storage Buckets"]
    User -.->|HTTPS 90s Signed URL Download| SupaStore
```

### Why This Split Satisfies Every Deployment Constraint
- **Zero Local Machine Dependency**: All components run on managed cloud infrastructure (Vercel, Render, Supabase).
- **Persistent Document Storage**: Render's local disk is ephemeral and resets on every deploy or spin-down. All uploaded offer PDFs, org verification proofs, and fraud evidence stream from Multer `memoryStorage` directly to **Supabase Storage** private buckets.
- **Remote Database & Safe Migrations**: PostgreSQL lives on Supabase. Prisma uses `DATABASE_URL` (pooled) for runtime queries and `DIRECT_URL` (direct) for `prisma migrate deploy` during Render release/build commands.

---

## 2. Service-by-Service Configuration

### 2.1 Frontend — Vercel (`apps/web`)
- **Framework Preset**: Vite
- **Build Strategy (Monorepo Workspace)**:
  - Set Vercel Root Directory to repository root (or `apps/web` with "Include files outside root directory" enabled so `packages/shared` builds cleanly).
  - **Build Command**: `npm run build --workspace=packages/shared && npm run build --workspace=apps/web`
  - **Output Directory**: `apps/web/dist`
- **SPA Routing (`apps/web/vercel.json`)**:
  - Rewrite all non-asset routes to `/index.html` so refreshing `/candidate/offers/123` does not return a Vercel 404.
- **Environment Variables (Public Only)**:
  - `VITE_API_BASE_URL=https://<render-service>.onrender.com/api/v1`
  - *Never* place `SUPABASE_SERVICE_ROLE_KEY` or `JWT_*` secrets in `VITE_*` variables.

### 2.2 Backend — Render Web Service (`apps/api`)
- **Runtime**: Node.js 20 LTS
- **Build Command**:
  `npm ci && npm run build --workspace=packages/shared && npx prisma generate --schema=apps/api/prisma/schema.prisma && npm run build --workspace=apps/api`
- **Pre-Deploy / Release Migration Command**:
  `npx prisma migrate deploy --schema=apps/api/prisma/schema.prisma`
  *(Note: On Render free tier without Pre-Deploy Command, run `npx prisma migrate deploy` safely at start of `start` script before launching Node, using `DIRECT_URL`.)*
- **Start Command**:
  `node apps/api/dist/server.js`
- **Health Check Path**: `/health`
  - Returns HTTP `200` only when Express is listening and PostgreSQL responds to `SELECT 1`.

### 2.3 Database & Storage — Supabase
- **PostgreSQL Connection Strings**:
  - `DATABASE_URL`: `postgresql://postgres.[ref]:[pw]@aws-0-[region].pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=5`
  - `DIRECT_URL`: `postgresql://postgres.[ref]:[pw]@aws-0-[region].pooler.supabase.com:5432/postgres`
- **Private Storage Buckets** (created via Supabase Dashboard or setup script):
  1. `offer-letters` (Private, max 5 MB, PDF only)
  2. `org-docs` (Private, max 5 MB, PDF/PNG/JPG)
  3. `fraud-evidence` (Private, max 5 MB, PDF/PNG/JPG)

---

## 3. Production Environment Variables

| Variable | Service | Secret? | Description |
| :--- | :--- | :--- | :--- |
| `NODE_ENV` | Render | No | `production` |
| `PORT` | Render | No | Injected by Render (default `10000` / `4000`) |
| `CORS_ORIGIN` | Render | No | Comma-separated exact frontend origins, e.g., `https://trusthire.vercel.app` |
| `DATABASE_URL` | Render | Yes | Supabase PgBouncer pooled connection string |
| `DIRECT_URL` | Render | Yes | Supabase direct connection string for Prisma migrations |
| `JWT_ACCESS_SECRET` | Render | Yes | 64-char cryptographically random secret |
| `JWT_REFRESH_SECRET` | Render | Yes | Distinct 64-char random secret |
| `JWT_ACCESS_EXPIRES_IN` | Render | No | `15m` |
| `JWT_REFRESH_EXPIRES_IN` | Render | No | `7d` |
| `SUPABASE_URL` | Render | No | `https://<project-ref>.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | Render | Yes | Server-only key for private bucket upload & signed URL creation |
| `MAX_FILE_SIZE_MB` | Render | No | `5` |
| `OCR_TIMEOUT_MS` | Render | No | `15000` (guards Render memory/CPU) |
| `VITE_API_BASE_URL` | Vercel | No | Public Render API base URL |

---

## 4. Deployment Compatibility Risks & Mitigations

1. **Render Free Tier Cold Starts (15-min inactivity sleep)**:
   - *Impact*: First request after idle takes 30–50s.
   - *Mitigation*: Frontend API client uses a 60s timeout on initial wake + friendly loading banner on login/dashboard; `/health` endpoint stays lightweight.
2. **Render 512 MB RAM Limit During OCR**:
   - *Impact*: `tesseract.js` WASM worker + large PDF rendering can exceed 512 MB if concurrent requests run.
   - *Mitigation*: Always extract text with `pdf-parse` first (~20–40 MB RAM). Serialize any OCR jobs through an in-process async queue (`concurrency = 1`), terminate worker after idle, and enforce `OCR_TIMEOUT_MS`. If OCR cannot complete safely on a scanned PDF, mark `extractionMethod = MANUAL_REQUIRED` and allow HR/Admin manual visual review via signed URL instead of crashing the server.
3. **CORS & Preflight Failures**:
   - *Impact*: `Authorization` header and `multipart/form-data` trigger `OPTIONS` preflight requests.
   - *Mitigation*: Configure `cors({ origin: allowedOrigins, credentials: true, methods: ["GET","POST","PATCH","DELETE","OPTIONS"], allowedHeaders: ["Content-Type","Authorization"] })` before rate limiters and routes.
4. **Prisma Prepared Statement Errors with PgBouncer**:
   - *Impact*: Transaction pooling fails if `?pgbouncer=true` is omitted.
   - *Mitigation*: Explicitly include `?pgbouncer=true` on `DATABASE_URL` and configure `directUrl = env("DIRECT_URL")` in `schema.prisma`.
