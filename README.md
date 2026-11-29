# TrustHire — Recruitment Offer Verification & Fraud Prevention Platform

> Built for the PromptWars Hackathon 2026

TrustHire is a tamper-proof recruitment verification and fraud prevention platform that allows candidates to verify official employment offers, empowers verified employers to issue cryptographic offer credentials, protects job seekers against recruitment fraud, and provides k-anonymous salary transparency without leaking private compensation data.

---

## 🌟 Key Features

### 1. Four Role-Based Workspaces & Dashboards
- **Candidate Workspace**: Verify offer letters via Offer ID (`TH-YYYY-XXXXXX`) or document upload (PDF/JPG/PNG), view verification status, manage granular compensation transparency consent, report fraudulent entities, and receive notifications.
- **HR Professional Workspace**: Belongs to a verified company, issues official tamper-proof offer letters with SHA-256 digests, reviews candidate-submitted offer letters, adjudicates verification decisions, and queries competing offer claims under active candidate consent.
- **Company Administrator Workspace**: Manages verified corporate identity, invites and manages HR team members, views audit trails of issued offers, and accesses hiring integrity analytics.
- **Platform Admin Workspace**: Reviews corporate incorporation documents, verifies organizations, investigates fraud complaints, adjudicates blacklist decisions with documented evidence, and monitors platform-wide security metrics.

### 2. Dual Verification Architecture
- **Instant Offer ID Lookup**: Immediate verification against the database using canonical Offer IDs, displaying verification status, issuing entity, role title, and issuance date without leaking candidate identity or compensation figures.
- **Offer Document Verification & Upload**: Drag-and-drop PDF, JPG, and PNG uploads with SHA-256 hash deduplication. Authenticated candidates can upload directly; guest users authenticate via email OTP verification. Uploaded documents remain in `PENDING_VERIFICATION` until officially adjudicated by verified HR or authorized reviewers.

### 3. Guest Email OTP Verification
- Prevents anonymous spam uploads while keeping the guest upload flow frictionless.
- Sends 6-digit cryptographically generated codes via a real email delivery service (SMTP / Resend).
- Implements 60-second cooldowns, hourly rate limits, 10-minute code expiration, and tamper-proof single-use JWT tokens.

### 4. Zero-Leakage Salary Transparency & Consent
- Enforces strict k-anonymity ($k \ge 3$) on compensation benchmarks across roles, experience bands, and locations.
- Granular consent controls: Candidate consent is mandatory before an HR recruiter can verify a competing offer claim, with immediate one-click revocation.

### 5. Fraud Reporting & Public Blacklist Registry
- Structured fraud reporting with digital evidence upload.
- Fair adjudication lifecycle: `SUBMITTED` $\rightarrow$ `UNDER_INVESTIGATION` $\rightarrow$ `ADJUDICATED`.
- Entities are never automatically blacklisted upon submission. Official actions (`PERMANENT_BLACKLIST`, `TEMPORARY_SUSPENSION`, `DISMISSED`) require admin review with documented reasoning and appeal mechanisms.

---

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons, Shadcn UI primitives |
| **Backend** | Node.js, Express, TypeScript, Prisma ORM, Multer, Helmet, CORS |
| **Database** | PostgreSQL (Supabase) with connection pooling (PgBouncer) |
| **Storage** | Supabase Storage (Private encrypted buckets for offer letters and evidence) |
| **Email Delivery** | Nodemailer (Standard SMTP / Resend) with responsive security templates |
| **Security** | JWT authentication, bcryptjs (salt rounds = 10), cryptographic SHA-256 hashing |

---

## 🚀 Quickstart Guide

### Prerequisites
- Node.js >= 18.0.0
- npm >= 9.0.0
- A Supabase PostgreSQL database

### 1. Clone the Repository
```bash
git clone https://github.com/singhshteya987-arch/TrustHire.git
cd TrustHire
```

### 2. Configure Backend Environment
```bash
cd backend
cp .env.example .env
```
Edit `backend/.env` with your Supabase PostgreSQL connection string:
```env
DATABASE_URL="postgresql://postgres.[ref]:[password]@aws-0-[region].pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=5"
DIRECT_URL="postgresql://postgres.[ref]:[password]@aws-0-[region].pooler.supabase.com:5432/postgres"
JWT_SECRET="your-super-secure-jwt-secret-key-32-chars-min"
PORT=5000
NODE_ENV=development

# Optional SMTP Email Configuration for Real Guest OTP Delivery
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
EMAIL_FROM="TrustHire Security <no-reply@trusthire.io>"
```

### 3. Install Dependencies & Run Migrations
```bash
# In backend/
npm install
npx prisma generate
npx prisma migrate deploy

# In frontend/
cd ../frontend
npm install
```

### 4. Run Automated Backend Test Suites
```bash
cd ../backend
npm test
# Runs full test suite (35 unit and integration tests passing)

node dist/tests/integration-test.js
# Runs end-to-end frontend-to-backend API contract suite (31 tests passing)
```

### 5. Start Development Servers
```bash
# Terminal 1 - Backend Server
cd backend
npm run dev
# Starts backend on http://localhost:5000

# Terminal 2 - Frontend Client
cd frontend
npm run dev
# Starts Vite frontend on http://localhost:5173
```

---

## 📁 Repository Structure

```
TrustHire/
├── backend/                  # Express + TypeScript + Prisma API
│   ├── prisma/               # Database schema & migrations
│   │   ├── migrations/       # SQL migration history
│   │   ├── schema.prisma     # Complete PostgreSQL schema
│   │   └── seed.ts           # Baseline database provisioning
│   └── src/
│       ├── config/           # Database & environment configuration
│       ├── middleware/       # Authentication, RBAC, error handlers
│       ├── routes/           # REST endpoints (auth, offers, consent, fraud, transparency, etc.)
│       ├── services/         # Business logic (db-user, email, otp, storage, store)
│       ├── tests/            # Test suites (run-tests.ts, integration-test.ts)
│       └── types/            # TypeScript interfaces & domain types
├── frontend/                 # React 18 + Vite + Tailwind CSS Single Page Application
│   └── src/
│       ├── components/       # UI library & dashboard layouts
│       ├── context/          # AuthContext with session management
│       ├── lib/              # Centralized API client & utility functions
│       └── pages/            # Role dashboards, verification, transparency, fraud reporting
└── docs/                     # Architectural specifications & design documents
```

---

## 🔒 Security & Privacy Commitments
- **Zero Raw Compensation Leakage**: Compensation figures are never rendered on public endpoints or shared across tenants without explicit candidate consent.
- **Password Protection**: Stored using industry-standard bcrypt with adaptive work factor salting.
- **PII Scrubbing in Logs**: Raw OTPs and email credentials are never output to production or application logs.

---

## 📄 License
This project was developed for the **PromptWars Hackathon 2026**. All rights reserved.
