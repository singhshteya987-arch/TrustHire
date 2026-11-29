# TrustHire — REST API Design (`/api/v1`)

## 1. API Conventions

- **Base Path**: `/api/v1` (except `/health` at root `/health` for Render liveness probes, plus `/api/v1/health` alias).
- **Content Types**: `application/json` for standard payloads; `multipart/form-data` for PDF/evidence uploads.
- **Authentication**: `Authorization: Bearer <accessToken>` header on protected endpoints.
- **Standard Success Envelope**:
  ```json
  {
    "data": { ... },
    "meta": { "page": 1, "limit": 20, "total": 42 }
  }
  ```
- **Standard Error Envelope**:
  ```json
  {
    "error": {
      "code": "CONSENT_REQUIRED",
      "message": "Candidate has not granted consent for competing offer verification.",
      "requestId": "req_9f2a..."
    }
  }
  ```
- **Pagination & Filtering**: `page` (default `1`), `limit` (default `20`, max `100`), `sortBy`, `sortOrder`.

---

## 2. API Modules & Endpoints

### 2.1 Health & System (`/health`)
| Method | Endpoint | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Public | Liveness & DB readiness check (`SELECT 1` via Prisma); returns `{ status: "ok", db: "connected", uptime }`. |

### 2.2 Authentication (`/api/v1/auth`)
| Method | Endpoint | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/auth/register` | Public (Rate-limited) | Register `CANDIDATE` or `HR` account (never allows self-assigning `ADMIN`). Auto-links matching email offers for candidates. |
| `POST` | `/auth/login` | Public (Rate-limited) | Verify credentials (`bcrypt`), issue short-lived Access JWT + Refresh Token. |
| `POST` | `/auth/refresh` | Public (Token-gated) | Rotate refresh token and issue new access JWT. |
| `POST` | `/auth/logout` | Authenticated | Revoke active refresh token and write `AuditLog`. |
| `GET` | `/auth/me` | Authenticated | Return current user, role, profile, and organization membership status. |

### 2.3 Candidate & User Profiles (`/api/v1/users`)
| Method | Endpoint | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/users/profile` | `CANDIDATE` | Retrieve candidate profile details. |
| `PATCH` | `/users/profile` | `CANDIDATE` | Update candidate profile (phone, institution, degree, graduationYear, headline). |

### 2.4 Organizations & HR Verification (`/api/v1/organizations`)
| Method | Endpoint | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/organizations` | `HR` | Create organization profile + upload verification proof (`multipart/form-data`). Sets `PENDING`. |
| `GET` | `/organizations/mine` | `HR` | View HR user's own organization and verification status. |
| `GET` | `/organizations/verified` | Authenticated | List verified organizations (used by candidates when selecting org for external upload or consent). |
| `GET` | `/organizations/admin/queue` | `ADMIN` | List organizations awaiting verification or review. |
| `GET` | `/organizations/:id/verification-doc` | `HR` (own org) / `ADMIN` | Return short-lived signed URL for organization verification document. |
| `PATCH` | `/organizations/:id/verify` | `ADMIN` | Approve (`VERIFIED`) or reject (`REJECTED`) an organization with reason; writes `AuditLog`. |

### 2.5 Offers (`/api/v1/offers`)
| Method | Endpoint | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/offers/issue` | `HR` (`VERIFIED` org only) | Issue official offer with structured terms + PDF letter. Assigns `TH-YYYY-XXXXXX`, hashes file, marks `VERIFIED`. |
| `POST` | `/offers/upload` | `CANDIDATE` | Upload external offer PDF + metadata (`multipart/form-data`). Runs magic-byte check, SHA-256, text/OCR extraction, duplicate detection. Sets `PENDING_VERIFICATION`. |
| `GET` | `/offers/mine` | `CANDIDATE` | List all offers owned by the candidate (filterable by `offerStatus`, `verificationStatus`). |
| `GET` | `/offers/issued` | `HR` (`VERIFIED` org) | List official offers issued by the HR user's organization. |
| `GET` | `/offers/:id` | Owner `CANDIDATE` / Issuing `HR` / Consented `HR` / `ADMIN` | View offer details; compensation fields masked unless permitted by ownership or active `COMPENSATION_DETAILS` consent. |
| `GET` | `/offers/:id/document-url` | Authorized Owner / Consented `HR` (`DOCUMENT_VIEW`) / `ADMIN` | Generate 90-second signed Supabase URL for the PDF; logs `DOCUMENT_SIGNED_URL_ISSUED` in `AuditLog`. |
| `PATCH` | `/offers/:id/status` | Owner `CANDIDATE` / Issuing `HR` | Transition `offerStatus` validated against role-specific state machine (`OFFERED -> ACCEPTED/DECLINED/WITHDRAWN`, `ACCEPTED -> JOINED/WITHDRAWN`). |
| `GET` | `/offers/verify-code/:offerCode` | Public (Non-sensitive summary) / Authenticated | Public lookup of `offerCode` returns **only** existence, company name, role title, verification status, and issue date—**never** candidate PII or compensation. |

### 2.6 Verification & Duplicate Review (`/api/v1/verifications`)
| Method | Endpoint | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/verifications/queue` | `HR` (`VERIFIED` org) / `ADMIN` | HR sees candidate-uploaded offers naming their verified org; Admin sees all pending/flagged offers. |
| `POST` | `/verifications/:offerId/decision` | `HR` (`VERIFIED` org) / `ADMIN` | Submit `VERIFIED` or `REJECTED` decision with notes and metadata check result; writes `VerificationRecord` + `AuditLog`. |
| `GET` | `/verifications/:offerId/duplicates` | `HR` (org-scoped) / `ADMIN` | Inspect `DuplicateFlag` signals (`EXACT_HASH`, `CONTENT_FINGERPRINT`, `METADATA_OVERLAP`) for review. |
| `PATCH` | `/verifications/duplicates/:flagId` | `ADMIN` / Assigned `HR` | Resolve a duplicate flag (`CONFIRMED_BENIGN` or `CONFIRMED_DUPLICATE`) with explanation. |

### 2.7 Candidate Consent & Competing Offer Checks (`/api/v1/consents`)
| Method | Endpoint | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/consents` | `CANDIDATE` | Grant consent to a verified `Organization` with explicit `scopes`, `purpose`, optional `specificOfferId`, and `expiresAt`. |
| `GET` | `/consents/mine` | `CANDIDATE` | List all active, revoked, and expired consent grants + recent access notifications. |
| `PATCH` | `/consents/:id/revoke` | `CANDIDATE` | Immediately revoke consent (`REVOKED`); blocks future HR queries instantly. |
| `POST` | `/consents/competing-offer-check` | `HR` (`VERIFIED` org) | Query whether `candidateEmail` holds another active/accepted `VERIFIED` offer. Enforces `OFFER_EXISTENCE` consent; returns minimal scoped payload and logs access. |
| `GET` | `/consents/authorized-offers/:candidateId` | `HR` (`VERIFIED` org) | View consented offer details/compensation for a candidate strictly filtered by active `ConsentGrant.scopes`. |

### 2.8 Transparency & Analytics (`/api/v1/transparency`)
| Method | Endpoint | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/transparency/offers` | Authenticated (Candidate, HR, Admin) | Aggregated `VERIFIED` offers grouped by `companyNameNormalized` and `roleNormalized` with count, min, median, p75, max compensation. Enforces $k \ge 3$ anonymity threshold. |
| `GET` | `/transparency/compare` | `CANDIDATE` | Compare candidate's selected offer against anonymized market percentiles for matching role/employment type. |
| `GET` | `/transparency/analytics` | `ADMIN` | Platform & placement coordinator metrics: total offers, verification SLA, acceptance/join rates, duplicate-flag breakdown, fraud resolution counts. |

### 2.9 Fraud Reporting, Blacklisting & Appeals (`/api/v1/fraud`)
| Method | Endpoint | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/fraud/reports` | `CANDIDATE` / `HR` | Submit fraud report with target company/offer and upload evidence files (`multipart/form-data`). |
| `GET` | `/fraud/reports/mine` | `CANDIDATE` / `HR` | View status of reports filed by the authenticated user. |
| `GET` | `/fraud/reports/against-org` | `HR` | View non-whistleblower notice of reports awaiting organization response (`AWAITING_RESPONSE`). |
| `POST` | `/fraud/reports/:id/response` | `HR` | Submit official company explanation/counter-evidence during investigation. |
| `GET` | `/fraud/admin/reports` | `ADMIN` | List and filter all fraud reports for investigation. |
| `PATCH` | `/fraud/admin/reports/:id/adjudicate` | `ADMIN` | Transition report and create `BlacklistDecision` (`DISMISSED`, `WARNING`, `TEMPORARY_SUSPENSION`, `PERMANENT_BLACKLIST`) with mandatory `reasonSummary`. |
| `GET` | `/fraud/blacklist` | Authenticated | View active confirmed blacklist/suspension advisories (only finalized `BlacklistDecision` records—never unverified reports). |
| `POST` | `/fraud/appeals` | `HR` / Affected Entity | Submit formal appeal against an active `BlacklistDecision` with explanation & evidence. |
| `PATCH` | `/fraud/admin/appeals/:id/resolve` | `ADMIN` | Uphold (`UPHELD` -> lifts blacklist) or reject (`REJECTED`) an appeal with documented notes. |

### 2.10 Notifications & Audit Logs
| Method | Endpoint | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/notifications` | Authenticated | Paginated notifications for current user + unread count. |
| `PATCH` | `/notifications/:id/read` | Authenticated | Mark notification as read. |
| `PATCH` | `/notifications/read-all` | Authenticated | Mark all user notifications as read. |
| `GET` | `/audit-logs` | `ADMIN` | Filterable, read-only audit trail (`actorRole`, `action`, `entityType`, date range). |
