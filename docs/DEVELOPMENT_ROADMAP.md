# TrustHire — Phased Development Roadmap

## Phase 1: Architecture & Planning *(Current Phase — Completed upon Approval)*
- Finalize requirements, assumptions, and domain boundaries.
- Complete 8 architectural & security planning documents under `docs/`.
- **Exit Gate**: User review and approval of Phase 1 architecture.

---

## Phase 2: Workspace Foundation, Database & Authentication
- Initialize npm workspaces (`packages/shared`, `apps/api`, `apps/web`), strict TypeScript configs, ESLint, Prettier.
- Implement `packages/shared` enums, Zod schemas, and state-machine transition maps.
- Author `apps/api/prisma/schema.prisma`, generate initial migration, verify against PostgreSQL, and build deterministic `seed.ts` (Admin, verified HR/Org, sample Candidate).
- Implement Express core (`app.ts`, `server.ts`, env validation, Helmet, CORS, rate limiting, centralized `AppError` handler, `/health`).
- Implement `/api/v1/auth` (`register`, `login`, `refresh`, `logout`, `me`) + JWT & RBAC middleware + Candidate profile endpoints.
- **Verification**: Vitest + Supertest suite covering auth flows, token rotation, RBAC denials, and `/health`.

---

## Phase 3: Organization Verification, Storage Pipeline & Core Offer Workflows
- Implement `StorageService` (Supabase private buckets + 90s signed URLs) and `DocumentService` (Multer `memoryStorage`, magic-byte check, SHA-256 hashing, `pdf-parse` text extraction + bounded OCR fallback).
- Implement Organization onboarding & Admin verification endpoints (`/api/v1/organizations`).
- Implement HR official offer issuance (`/offers/issue`) with unique `TH-YYYY-XXXXXX` IDs and candidate external upload (`/offers/upload`).
- Implement duplicate detection service (`EXACT_HASH`, `CONTENT_FINGERPRINT`, `METADATA_OVERLAP`) + verification queue & decisions (`/api/v1/verifications`).
- Implement role-gated Offer lifecycle status transitions (`OFFERED`, `ACCEPTED`, `DECLINED`, `WITHDRAWN`, `JOINED`) with `OfferStatusHistory` + `NotificationService` + `AuditLogger`.
- **Verification**: Unit tests for state machines & duplicate detector; Supertest tests for PDF validation, signed URL authorization, and verification workflows.

---

## Phase 4: Consent Engine, Transparency Dashboard & Fraud/Appeal System
- Implement Candidate Consent Management (`/api/v1/consents`) + competing-offer check endpoint + strict field masking.
- Implement Transparency & Analytics (`/api/v1/transparency`) with $k \ge 3$ anonymity enforcement and Admin/Coordinator metrics.
- Implement Fraud Reporting, Evidence Upload, Investigation workflow, `BlacklistDecision`, and `FraudAppeal` endpoints (`/api/v1/fraud`).
- Implement Admin Audit Log query endpoint (`/api/v1/audit-logs`) and notification read endpoints.
- **Verification**: Supertest security tests verifying consent revocation blocks HR immediately, k-anonymity suppresses `<3` buckets, and unverified reports never blacklist automatically.

---

## Phase 5: Frontend Application (`apps/web`)
- Scaffold Vite + React + Tailwind + shadcn/ui + React Router + TanStack Query + typed API client.
- Build Auth flows, Role-guarded navigation shell, and Notification bell/feed.
- Build **Candidate Portal**: Dashboard, Upload Offer (with PDF dropzone), Offer Detail & Signed PDF preview, Status Tracker, Consent Manager, Compensation Comparison.
- Build **HR & Company Portal**: Org Verification Onboarding, Issue Offer Form, Candidate Offer Verification Queue, Consent-Gated Competing Offer Lookup, Fraud Response/Appeal views.
- Build **Transparency Explorer** & **Admin Portal**: Organization approvals, Fraud adjudication console, Placement analytics charts, Audit log viewer.
- **Verification**: TypeScript strict check (`tsc --noEmit`), production Vite build, Playwright E2E tests across Candidate -> HR -> Admin journeys.

---

## Phase 6: Cloud Deployment, Hardening & Hackathon Readiness
- Configure Supabase production project, PostgreSQL database, and private buckets (`offer-letters`, `org-docs`, `fraud-evidence`).
- Deploy `apps/api` to Render Web Service with environment variables, Prisma migrations, and `/health` verification.
- Deploy `apps/web` to Vercel with `vercel.json` SPA rewrites and `VITE_API_BASE_URL`.
- Execute end-to-end smoke tests against live Vercel -> Render -> Supabase stack (including cold-start check, CORS, signed PDF downloads, consent revocation).
- **Verification**: Full checklist sign-off against every PromptWars 2026 requirement.
