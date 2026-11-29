# TrustHire — System Architecture

## 1. High-Level Architecture

TrustHire follows a **decoupled three-tier client-server architecture** backed by managed cloud persistence:

1. **Presentation Tier (Vercel)**: Static React + Vite SPA communicating exclusively with the backend REST API over HTTPS. Never holds database credentials or Supabase service keys.
2. **Application & Policy Tier (Render Web Service)**: Stateless Express.js + TypeScript API enforcing authentication, RBAC, organization verification checks, candidate consent policy, document processing/hashing, duplicate analysis, and audit logging.
3. **Data & Object Storage Tier (Supabase)**:
   - **PostgreSQL**: Relational system of record accessed via Prisma ORM (pooled connection at runtime, direct connection for migrations).
   - **Supabase Storage**: Private object buckets (`offer-letters`, `org-docs`, `fraud-evidence`) accessible only via short-lived signed URLs minted by the backend after authorization.

```mermaid
flowchart LR
    subgraph Client["Vercel (Static SPA)"]
        UI["React + Vite + Tailwind + shadcn/ui"]
        TQ["TanStack Query + RHF + Zod"]
        UI --> TQ
    end

    subgraph API["Render Web Service (Node.js + Express + TS)"]
        GW["Security Middleware (Helmet, CORS, Rate Limit, Auth)"]
        CTL["Controllers & Zod Validators"]
        SVC["Domain Services (Offer, Verify, Consent, Fraud, Analytics)"]
        DOC["Document Pipeline (Multer, Magic Bytes, SHA-256, PDF/OCR)"]
        POL["Policy Guards (RBAC + OrgVerified + ConsentGuard)"]
        AUD["AuditLogger Service"]

        GW --> CTL --> POL --> SVC
        SVC --> DOC
        SVC --> AUD
    end

    subgraph Cloud["Supabase Managed Services"]
        PG[("PostgreSQL (Prisma + PgBouncer)")]
        ST["Private Storage Buckets (Signed URLs)"]
    end

    TQ -- "HTTPS JSON / Multipart (JWT)" --> GW
    SVC -- "Prisma ORM (TLS)" --> PG
    DOC -- "Service Role Upload / Signed URL" --> ST
    AUD -- "Append-Only Insert" --> PG
    Client -. "Short-Lived Signed URL (PDF Download)" .-> ST
```

---

## 2. Proposed Scalable Folder Structure

We adopt an **npm workspaces monorepo** so `packages/shared` provides a single source of truth for Zod validation schemas, TypeScript DTOs, enums, and status state-machine rules—eliminating client/server validation drift without duplicating code.

> **Deployment Note**: Both Vercel and Render can build directly from the repository root using workspace-scoped build commands (detailed in `DEPLOYMENT_PLAN.md`), avoiding cross-directory import issues.

```text
TrustHire/
├── package.json                  # npm workspaces root ("apps/*", "packages/*")
├── tsconfig.base.json            # Shared strict TypeScript compiler options
├── .eslintrc.cjs                 # Shared ESLint configuration
├── .prettierrc                   # Shared Prettier formatting rules
├── docs/                         # Architecture & planning documentation
│
├── packages/
│   └── shared/                   # Shared contracts (Zero runtime secrets)
│       ├── package.json
│       ├── tsconfig.json
│       └── src/
│           ├── enums/            # UserRole, OfferStatus, VerificationStatus, ConsentScope, FraudStatus
│           ├── schemas/          # Zod schemas (auth, offers, orgs, consent, fraud)
│           ├── stateMachines/    # Allowed OfferStatus & FraudStatus transitions
│           └── types/            # Shared API response & DTO interfaces
│
├── apps/
│   ├── api/                      # Express.js + Prisma Backend (Render)
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── prisma/
│   │   │   ├── schema.prisma     # PostgreSQL schema
│   │   │   ├── migrations/       # Versioned Prisma migrations
│   │   │   └── seed.ts           # Deterministic demo/dev seed script
│   │   ├── src/
│   │   │   ├── app.ts            # Express app setup (middleware, routes, error handler)
│   │   │   ├── server.ts         # HTTP server bootstrap & graceful shutdown
│   │   │   ├── config/           # Env validation (Zod), CORS, Supabase client, Prisma client
│   │   │   ├── middleware/       # authJwt, requireRole, requireVerifiedOrg, rateLimiter, upload, errorHandler
│   │   │   ├── modules/          # Feature-sliced domain modules
│   │   │   │   ├── auth/         # controller, service, routes
│   │   │   │   ├── users/        # candidate & user profile management
│   │   │   │   ├── organizations/# org onboarding, admin verification
│   │   │   │   ├── offers/       # issue official offer, upload offer, status transitions, signed URL
│   │   │   │   ├── verification/ # verification queue, hash/metadata checks, duplicate detection
│   │   │   │   ├── consent/      # grant, revoke, scope checks, competing-offer lookup
│   │   │   │   ├── transparency/ # k-anonymous aggregations, compensation comparison, admin analytics
│   │   │   │   ├── fraud/        # reports, evidence upload, investigation, blacklist, appeals
│   │   │   │   ├── notifications/# in-app notifications & optional mailer adapter
│   │   │   │   └── audit/        # append-only audit service & admin log viewer
│   │   │   ├── services/         # Cross-cutting infrastructure (storage.service, document.service, ocr.service)
│   │   │   └── utils/            # AppError, offerIdGenerator, canonicalText, kAnonymity
│   │   └── tests/                # Vitest unit & Supertest integration tests
│   │
│   └── web/                      # React + Vite Frontend (Vercel)
│       ├── package.json
│       ├── tsconfig.json
│       ├── index.html
│       ├── vercel.json           # SPA fallback rewrite rules
│       ├── src/
│       │   ├── main.tsx
│       │   ├── App.tsx
│       │   ├── api/              # Axios/fetch client with JWT interceptor & typed endpoints
│       │   ├── components/
│       │   │   ├── ui/           # shadcn/ui primitives
│       │   │   ├── layout/       # AppShell, Sidebar, Topbar, RoleBadge
│       │   │   ├── guards/       # ProtectedRoute, RoleRoute
│       │   │   └── shared/       # StatusBadge, FileDropzone, ConfirmDialog, AuditTimeline
│       │   ├── features/         # Feature modules mirroring backend domains
│       │   │   ├── auth/
│       │   │   ├── candidate/    # My Offers, Upload Offer, Consent Manager
│       │   │   ├── hr/           # Org Verification, Issue Offer, Verify Requests, Competing Offer Check
│       │   │   ├── transparency/ # Public/Candidate Compensation Explorer & Charts
│       │   │   ├── fraud/        # Report Form, Investigation Queue, Appeals Portal
│       │   │   └── admin/        # Org Approvals, Analytics, Audit Logs
│       │   ├── hooks/            # useAuth, useNotifications, useDebounce
│       │   └── lib/              # Formatting, currency, date helpers
│       └── e2e/                  # Playwright E2E specs
```

---

## 3. Core Architectural Workflows

### 3.1 Multi-Actor Interaction Flow (Candidate, HR, Company, Admin)

1. **Organization Onboarding**: HR user registers (`HR` role) -> creates/joins an `Organization` -> uploads corporate verification proof -> `ADMIN` verifies organization (`VERIFIED`). Until verified, HR cannot issue official offers or perform verified offer checks.
2. **Offer Issuance (HR -> Candidate)**: Verified HR issues an official offer with structured terms + official PDF -> backend generates `offerCode` (`TH-2026-XXXXXX`), hashes PDF (`SHA-256`), stores PDF in private Supabase bucket, marks verification status `VERIFIED` (since issued directly by a verified org), notifies Candidate.
3. **External Offer Upload (Candidate -> HR / Admin)**: Candidate uploads an external PDF offer -> backend validates magic bytes, hashes PDF, extracts text, runs duplicate detection, sets `PENDING_VERIFICATION`, notifies matching verified Organization's HR (if org exists & is verified) or routes to Admin verification queue.
4. **Consent-Gated Verification / Competing-Offer Check (HR <-> Candidate)**: Candidate grants scoped `ConsentGrant` to an organization -> HR queries competing-offer status or authorized compensation -> backend verifies active consent -> returns strictly scoped boolean/summary -> writes an `AuditLog` entry and notifies Candidate of the access.

### 3.2 Offer Verification & Document Pipeline

```mermaid
flowchart TD
    A["PDF Upload (Candidate or Verified HR)"] --> B["Validate Size <= 5MB & Magic Bytes (%PDF-)"]
    B -->|Invalid| X["Reject 400 Bad Request"]
    B -->|Valid| C["Compute SHA-256 File Hash"]
    C --> D["Extract Text (pdf-parse -> OCR fallback if needed)"]
    D --> E["Compute Normalized Text Fingerprint"]
    E --> F["Upload to Private Supabase Bucket"]
    F --> G["Run Duplicate Detection Signals"]
    G --> H{"Issuer Type?"}
    H -->|"Verified HR Issuing Official Offer"| I["Offer Verified (ISSUED_BY_VERIFIED_HR)"]
    H -->|"Candidate External Upload"| J["Status: PENDING_VERIFICATION"]
    J --> K{"Target Org Verified?"}
    K -->|Yes| L["Notify Org HR Verification Queue"]
    K -->|No| M["Route to Admin Verification Queue"]
    L --> N{"HR / Admin Decision"}
    M --> N
    N -->|Confirmed| O["VERIFIED + AuditLog + Notify"]
    N -->|Discrepancy / Unconfirmed| P["REJECTED (with reason) + AuditLog + Notify"]
```

### 3.3 Duplicate Detection & Its Explicit Limitations

TrustHire uses **three non-punitive duplicate signals**, surfaced as advisory flags (`DuplicateFlag`) rather than automated fraud verdicts:

1. **Exact Cryptographic Match (`EXACT_HASH`)**: Identical `sha256Hash` already exists in the system.
   - *Meaning*: Exact same PDF bytes uploaded twice (e.g., candidate re-uploaded an offer already issued by HR, or accidental double upload, or identical template reused unchanged).
2. **Normalized Content Fingerprint (`CONTENT_FINGERPRINT`)**: SHA-256 of canonicalized extracted text (lowercased, whitespace-collapsed, stripped of minor formatting artifacts).
   - *Meaning*: Same core offer text with re-saved PDF metadata/compression.
3. **Domain Overlap (`METADATA_OVERLAP`)**: Same `candidateEmail`/`candidateId` + normalized `organizationName` + `roleTitle` with overlapping active dates (`OFFERED` / `ACCEPTED`).
   - *Meaning*: Possible revised offer (e.g., compensation revision) or duplicate entry.

**Documented Limitations (Why Duplicate ≠ Fraud)**:
- **Legitimate Revisions**: Employers frequently reissue PDFs with updated joining dates or revised CTC while keeping identical formatting or templates.
- **Template Reuse**: Small companies reuse nearly identical offer templates; OCR text extraction can make two distinct offers appear similar.
- **PDF Re-export / Scanning**: Printing and scanning a genuine offer changes its `sha256Hash` completely and degrades OCR accuracy.
- **Policy Rule**: Automated duplicate or OCR mismatch signals **never** auto-reject permanently without reason and **never** create a fraud report or blacklist entry automatically.

### 3.4 Candidate Consent Workflow

```mermaid
sequenceDiagram
    actor Candidate
    participant API as TrustHire API
    participant DB as PostgreSQL
    actor HR as Verified HR

    Candidate->>API: POST /api/v1/consents (orgId, scopes, expiresAt)
    API->>DB: Insert ConsentGrant (ACTIVE) + AuditLog
    API-->>Candidate: 201 Created

    HR->>API: POST /api/v1/offers/competing-check (candidateEmail)
    API->>DB: Verify HR org is VERIFIED
    API->>DB: Check active ConsentGrant (candidateId, orgId, OFFER_EXISTENCE, not expired/revoked)
    alt Consent Missing / Revoked / Expired
        API->>DB: AuditLog (DENIED_NO_CONSENT)
        API-->>HR: 403 Forbidden (Consent required)
    else Active Consent Found
        API->>DB: Query minimal scope (hasOtherOffer boolean / permitted fields)
        API->>DB: AuditLog (GRANTED_ACCESS) + Notify Candidate
        API-->>HR: 200 OK (Scoped response only)
    end

    Candidate->>API: PATCH /api/v1/consents/:id/revoke
    API->>DB: Update ConsentGrant (REVOKED, revokedAt) + AuditLog
    API-->>Candidate: 200 OK (Immediate enforcement)
```

### 3.5 Fraud Investigation & Appeal Workflow

```mermaid
stateDiagram-v2
    [*] --> SUBMITTED: Reporter submits claim + evidence
    SUBMITTED --> UNDER_REVIEW: Admin triages report
    UNDER_REVIEW --> AWAITING_RESPONSE: Accused org notified (right to respond)
    AWAITING_RESPONSE --> UNDER_REVIEW: Org submits explanation/counter-evidence
    UNDER_REVIEW --> DISMISSED: Insufficient evidence / legitimate error
    UNDER_REVIEW --> WARNING_ISSUED: Minor policy violation documented
    UNDER_REVIEW --> BLACKLISTED: Confirmed fraud + Admin decision + rationale
    BLACKLISTED --> APPEAL_SUBMITTED: Org files formal appeal + evidence
    APPEAL_SUBMITTED --> APPEAL_UNDER_REVIEW: Admin reviews appeal (audit logged)
    APPEAL_UNDER_REVIEW --> APPEAL_UPHELD: Blacklist lifted / status restored
    APPEAL_UNDER_REVIEW --> APPEAL_REJECTED: Sanction maintained with documented reasons
```

**Safeguards Against False Accusations**:
- Public users never see unverified `SUBMITTED` or `UNDER_REVIEW` reports; an organization is marked `BLACKLISTED` or `SUSPENDED` **only** after `ADMIN` adjudication with documented evidence and rationale.
- Accused verified organizations receive an opportunity to respond before permanent blacklisting (except emergency temporary suspension for active phishing impersonation, which still triggers immediate appeal eligibility).
- AI/OCR anomalies or duplicate flags alone can **never** trigger a blacklist action.

---

## 4. Backend Modular Design & Error Handling

- **Layered Module Pattern**: Each domain module (`offers`, `consent`, `fraud`, etc.) splits into `routes.ts` (HTTP wiring + middleware), `controller.ts` (request parsing + response formatting), `service.ts` (business rules + Prisma transactions), and `repository` helpers where queries are complex.
- **Centralized Error Handling**: Services throw typed `AppError` subclasses (`ValidationError`, `UnauthorizedError`, `ForbiddenError`, `NotFoundError`, `ConflictError`). A single Express error middleware serializes a consistent JSON envelope (`{ error: { code, message, details?, requestId } }`) without leaking stack traces in production.
- **Idempotency & Transactions**: Offer creation, status changes, consent revocation, and fraud adjudication wrap state mutation + `AuditLog` + `Notification` creation inside `prisma.$transaction(...)` so logs never drift from database state.
