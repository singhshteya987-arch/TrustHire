# TrustHire — Render Blueprint Production Deployment Guide

This guide details the deployment of the complete **TrustHire** platform (React frontend + Express/Prisma backend + Supabase PostgreSQL) onto **Render** using Infrastructure-as-Code via **Render Blueprint** (`render.yaml`).

---

## 🏗️ Architecture Overview

The Render Blueprint (`render.yaml`) provisions two connected services from your GitHub repository:

| Service Name | Render Type | Plan | Root Dir | Build Command | Start / Publish | Health Check |
|---|---|---|---|---|---|---|
| **`trusthire-api`** | Web Service (`type: web`, `runtime: node`) | `free` | `backend` | `npm install && npm run render-build` | `npm start` (`node dist/server.js`) | `/health` |
| **`trusthire-web`** | Static Site (`type: web`, `runtime: static`) | `free` | `frontend` | `npm install && npm run build` | `dist` (SPA rewrite to `/index.html`) | N/A (Edge CDN) |

```
                       ┌────────────────────────┐
                       │  Render Static Site    │
                       │     (trusthire-web)    │
                       │   React 18 + Vite SPA  │
                       └───────────┬────────────┘
                                   │
                    HTTPS Requests │ VITE_API_BASE_URL
                                   ▼
                       ┌────────────────────────┐
                       │   Render Web Service   │
                       │    (trusthire-api)     │
                       │  Express + TypeScript  │
                       └───────────┬────────────┘
                                   │
              Prisma ORM (SSL)     │ DATABASE_URL
                                   ▼
                       ┌────────────────────────┐
                       │  Supabase PostgreSQL   │
                       │  Database & Auth Store │
                       └────────────────────────┘
```

---

## 📋 Build & Start Commands

### 1. Backend (`trusthire-api`)
- **Build Command**: `npm install && npm run render-build`
  - Runs `npx prisma generate`: Generates the Prisma client engine for Linux.
  - Runs `npx prisma migrate deploy`: Safely applies pending PostgreSQL migrations to Supabase **without resetting or destroying any production data**.
  - Runs `npm run build` (`tsc`): Compiles backend TypeScript to `dist/`.
- **Start Command**: `npm start`
  - Runs `node dist/server.js`.
- **Health Check Path**: `/health` (Returns HTTP 200 `{ status: "ok", db: "connected" }`).

### 2. Frontend (`trusthire-web`)
- **Build Command**: `npm install && npm run build`
  - Runs `tsc && vite build`: Bundles the production frontend into `frontend/dist/`.
- **Publish Directory**: `dist`
- **Client-Side Routing Rewrite**:
  - `source: /*` $\rightarrow$ `destination: /index.html`
  - Ensures deep links (`/candidate/dashboard`, `/login`, `/verify`, `/transparency`) load without 404 errors on browser refresh.

---

## 🔑 Environment Variables Matrix

### A. Backend Web Service (`trusthire-api`)

| Variable | Required? | Source / Configuration | Description |
|---|---|---|---|
| `NODE_ENV` | Yes | Hardcoded in `render.yaml` (`production`) | Production runtime mode |
| `PORT` | Yes | Hardcoded in `render.yaml` (`10000`) | Internal port assigned by Render |
| `JWT_SECRET` | Yes | `generateValue: true` | Render automatically generates a 256-bit cryptographically secure secret |
| `JWT_EXPIRES_IN` | Yes | Hardcoded in `render.yaml` (`24h`) | Token lifespan |
| `JWT_REFRESH_SECRET`| Yes | `generateValue: true` | Render automatically generates a refresh secret |
| `JWT_REFRESH_EXPIRES_IN`| Yes | Hardcoded in `render.yaml` (`7d`) | Refresh token lifespan |
| `DATABASE_URL` | **Yes (Manual)**| **Enter in Render Dashboard** | Your Supabase PostgreSQL Transaction Pooler connection string (`port 6543`, `pgbouncer=true`) |
| `DIRECT_URL` | Optional | Enter in Render Dashboard | Supabase direct connection string (`port 5432`) |
| `CORS_ORIGIN` | Recommended | Enter in Render Dashboard | `https://trusthire-web.onrender.com` (or custom domain) |
| `RATE_LIMIT_WINDOW_MS`| Yes | Hardcoded in `render.yaml` (`900000`) | 15-minute rate limit window |
| `RATE_LIMIT_MAX` | Yes | Hardcoded in `render.yaml` (`200`) | Max requests per IP per window |
| `SMTP_HOST` | Optional | Enter in Render Dashboard | Real SMTP server hostname (e.g. `smtp.gmail.com`) for guest OTP emails |
| `SMTP_PORT` | Optional | Hardcoded in `render.yaml` (`587`) | SMTP port |
| `SMTP_SECURE` | Optional | Hardcoded in `render.yaml` (`false`) | Use SSL/TLS directly (`true` for 465, `false` for 587) |
| `SMTP_USER` | Optional | Enter in Render Dashboard | SMTP username/email address |
| `SMTP_PASS` | Optional | Enter in Render Dashboard | SMTP application password |
| `EMAIL_FROM` | Optional | Hardcoded in `render.yaml` | Sender header (e.g., `TrustHire Security <no-reply@trusthire.io>`) |
| `RESEND_API_KEY` | Optional | Enter in Render Dashboard | Optional alternative Resend API key |
| `SUPABASE_URL` | Optional | Enter in Render Dashboard | Supabase project API URL (for Storage buckets) |
| `SUPABASE_SERVICE_ROLE_KEY`| Optional | Enter in Render Dashboard | Supabase service role key (for Storage bucket access) |

### B. Frontend Static Site (`trusthire-web`)

| Variable | Required? | Source / Configuration | Description |
|---|---|---|---|
| `VITE_API_BASE_URL` | Yes | `fromService: trusthire-api` | Automatically receives the backend hostname from the blueprint. The frontend normalizer automatically ensures it connects to `https://<backend-domain>/api`. |

---

## 🚀 Step-by-Step Deployment Instructions

### Step 1: Push Blueprint to GitHub
Ensure the latest `render.yaml`, `backend/`, and `frontend/` changes are committed and pushed:
```bash
git add .
git commit -m "feat: add production Render Blueprint configuration"
git push origin main
```

### Step 2: Open Render Dashboard
1. Log in to [dashboard.render.com](https://dashboard.render.com).
2. Click the **"New +"** button in the top navigation bar.
3. Select **"Blueprint"**.

### Step 3: Connect Your GitHub Repository
1. Select **`singhshteya987-arch/TrustHire`** from your connected GitHub repositories.
2. If prompted, authorize Render to read the repository.
3. Render will detect the `render.yaml` file in the repository root and display the two configured services:
   - `trusthire-api` (Web Service)
   - `trusthire-web` (Static Site)

### Step 4: Configure Secrets
Render will prompt you for the un-synced environment variables:
1. **`DATABASE_URL`**: Paste your Supabase connection string:
   ```
   postgresql://postgres.[ref]:[PASSWORD]@aws-0-[region].pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=5
   ```
2. **`CORS_ORIGIN`**: Set to your expected frontend domain:
   ```
   https://trusthire-web.onrender.com
   ```
   *(Note: The backend CORS allowlist automatically permits any `.onrender.com` subdomain, so initial handshakes will work even before setting this variable).*
3. *(Optional)* **SMTP Credentials**: If you want live OTP emails delivered to guest applicants, provide `SMTP_HOST`, `SMTP_USER`, and `SMTP_PASS`.

### Step 5: Click "Apply"
1. Render will initiate both builds simultaneously.
2. In the `trusthire-api` log, you will see:
   ```
   > npx prisma generate
   ✔ Generated Prisma Client
   > npx prisma migrate deploy
   No pending migrations to apply. (or migrations applied successfully)
   > npm run build
   tsc completed with code 0
   ==> Starting service with 'npm start'
   🛡️ TrustHire Backend Service running on port 10000
   ✅ Connected to PostgreSQL database
   ```
3. In the `trusthire-web` log, you will see:
   ```
   > tsc && vite build
   ✓ 1625 modules transformed.
   dist/index.html
   dist/assets/...
   ==> Uploading build...
   ==> Your site is live at https://trusthire-web.onrender.com
   ```

---

## 🩺 Post-Deployment Verification Checklist

Once Render marks both services as **"Live"**:

1. **Backend Health Check**:
   - Open browser or run curl:
     ```bash
     curl https://trusthire-api.onrender.com/health
     ```
   - Expect:
     ```json
     {
       "status": "ok",
       "service": "trusthire-backend",
       "version": "1.0.0",
       "environment": "production",
       "db": "connected"
     }
     ```

2. **Database Connectivity**:
   - Verify that `db: "connected"` is returned in the health response, confirming successful TLS handshake between Render and Supabase.

3. **Frontend Application**:
   - Visit `https://trusthire-web.onrender.com`.
   - Verify that the homepage renders without console errors.

4. **Deep-Link SPA Routing**:
   - Navigate directly to `https://trusthire-web.onrender.com/login` and refresh the page.
   - Confirm that the rewrite rule loads `LoginPage.tsx` instead of returning a 404.

5. **Full End-to-End Registration & Persistence**:
   - On the frontend, register a new test Candidate account.
   - Confirm that registration succeeds, redirects to `/candidate/dashboard`, and that the user record appears in your Supabase PostgreSQL `User` table.

---

## ⚠️ Potential Deployment Blockers & Solutions

| Symptom | Root Cause | Solution |
|---|---|---|
| `PrismaClientInitializationError: Can't reach database server` | Incorrect `DATABASE_URL` or database password containing unescaped special characters. | Ensure the password in `DATABASE_URL` is URL-encoded if it contains characters like `@`, `!`, or `#`. Use port `6543` with `?pgbouncer=true`. |
| `CORS Error in Browser Console` | Frontend domain not recognized by backend. | The backend is preconfigured to accept any `*.onrender.com` origin. If using a custom domain (e.g. `trusthire.io`), set `CORS_ORIGIN=https://trusthire.io` in the backend environment variables. |
| `Free Tier Spin-Down Delay` | Free-tier Render Web Services sleep after 15 minutes of inactivity. | The first request after a sleep period may take 30-50 seconds to wake up. For zero-downtime production, upgrade the `trusthire-api` service to the `Starter` plan ($7/mo). |
| `Guest OTP returns 503` | SMTP credentials not set in `backend/.env`. | Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, and `SMTP_PASS` in the Render Dashboard for live email delivery. |
