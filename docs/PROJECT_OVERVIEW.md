# TrustHire (OfferTrust) — Project Overview & Requirements Analysis

## 1. Executive Summary

**TrustHire** (codenamed **OfferTrust** in the planning specification) is a secure, consent-driven recruitment offer verification and transparency platform built for the PromptWars 2026 hackathon. It addresses three systemic problems in campus and early-career hiring:

1. **Offer Forgery & Unverified Claims**: Candidates and employers lack a tamper-evident, verifiable source of truth for employment offer letters.
2. **Opaque Multiple-Offer & Joining Conflicts**: HR teams need to verify whether a candidate already holds a competing or accepted offer without violating candidate privacy or enabling unauthorized background snooping.
3. **Compensation Asymmetry & Fraudulent Recruiters**: Candidates lack trustworthy, anonymized market compensation benchmarks, while placement cells and candidates struggle to report and track fraudulent recruiters safely without enabling defamatory false accusations.

> **Naming Assumption**: The project prompt references both *OfferTrust* (title) and *TrustHire* (body). Throughout all architecture documents, **TrustHire** is used as the official platform/product name and **OfferTrust** as the internal project/verification engine codename.

---

## 2. Core User Roles & Personas

| Role | Code Name | Primary Responsibilities | Trust Boundary |
| :--- | :--- | :--- | :--- |
| **Candidate** | `CANDIDATE` | Register, manage profile, upload external offer letters, view HR-issued offers, manage status (`ACCEPTED`, `DECLINED`, etc.), grant/revoke HR data-access consent, compare anonymized compensation, file fraud reports. | Can only access their own offers, documents, notifications, consent grants, and aggregated/anonymized transparency metrics. |
| **HR Professional / Company** | `HR` (scoped to an `Organization`) | Register under a company/organization, complete organization verification, issue official offers, verify candidate-submitted offers, perform consent-gated competing-offer checks, update offer lifecycle statuses, submit fraud reports or appeals. | Cannot issue official offers or perform verified lookups until their `Organization` is verified (`VERIFIED`). Cannot view competing offers or compensation details without explicit active `ConsentGrant` from the candidate. |
| **Platform Admin** | `ADMIN` | Verify organizations and HR representatives, oversee verification edge cases, review and adjudicate fraud reports and blacklist appeals, view platform-wide placement analytics, inspect immutable audit logs. | Full governance access over verification, fraud adjudication, and analytics; **still bound by audit logging** on every sensitive read or state-changing action. |

> **Assumption — Placement Coordinators**: The Transparency Dashboard requirement mentions *"Analytics for placement coordinators and admins."* Rather than introducing a separate unauthenticated or poorly scoped fourth role before core MVP, placement coordinator analytics are served through the `ADMIN` role (or a future `COORDINATOR` sub-scope of `ADMIN` if campus-tenant isolation is added later). This avoids permission sprawl while fulfilling the requirement cleanly.

---

## 3. Functional Requirements Breakdown

### 3.1 Candidate Portal
- **Registration & Profile Management**: Email/password signup, profile details (full name, phone, institution/graduation year, skills/portfolio links), account security settings.
- **Upload Offer Letters**: Upload PDF offer letters received outside the platform with metadata (company name, role title, compensation, issued/expiry dates). System computes SHA-256 hash, validates PDF structure, extracts text via OCR/PDF parser, and assigns a Unique Offer ID.
- **View Verified Offers**: View both HR-issued official offers and candidate-uploaded offers after verification, with downloadable signed links to stored PDFs.
- **Offer Lifecycle Tracking**: Track and transition candidate-side offer statuses: `OFFERED`, `ACCEPTED`, `DECLINED`, `WITHDRAWN`, `JOINED` (following state-machine rules).
- **Verification Status Visibility**: Track `PENDING_VERIFICATION`, `VERIFIED`, `REJECTED`, `EXPIRED`.
- **Consent Management**: Granular dashboard to grant, scope, inspect, and immediately revoke HR/company visibility into:
  - Whether the candidate holds another active/accepted offer (`OFFER_EXISTENCE`).
  - Specific compensation details (`COMPENSATION_DETAILS`).
  - Specific uploaded offer document access (`DOCUMENT_VIEW`).
- **Notifications**: In-app notification feed (and optional email webhook abstraction) for offer issuance, verification outcome, status updates, consent access events, and fraud/appeal outcomes.

### 3.2 HR & Company Portal
- **Organization Verification**: Submit company legal details, corporate domain, registration identifier/CIN/EIN, and proof documents for Admin review (`PENDING` -> `VERIFIED` / `REJECTED` / `SUSPENDED`).
- **Issue Official Offer Letters**: Verified HR users create structured offers linked to a candidate (by email or candidate ID) and upload or generate an official PDF offer letter with a Unique Offer ID (`TH-YYYY-XXXXXX`) and SHA-256 digest.
- **Verify Candidate-Submitted Offer Letters**: Review verification requests on uploaded offers claiming to originate from the HR user's verified organization, confirming or rejecting authenticity with documented reasons.
- **Consent-Gated Competing Offer Check**: Query whether a candidate holds another offer **only** if an active, non-revoked, non-expired `ConsentGrant` exists for that HR/organization and scope.
- **Authorized Compensation View**: View compensation breakdown only when authorized by role (issuing HR) or active candidate consent.
- **Offer Status Tracking & Updates**: Transition HR-controlled statuses (e.g., `WITHDRAWN` prior to joining, or confirming `JOINED`) with immutable history.
- **Authentic Record Ledger**: Searchable ledger of all offers issued by the organization, including verification codes and timestamps.

### 3.3 Offer Verification System
- **Document Authenticity Checks**: MIME + magic-byte validation, file size enforcement, SHA-256 cryptographic checksums, PDF text/OCR extraction, and metadata consistency checks (company name, role, date, compensation).
- **HR / Company Identity Verification**: Corporate email domain matching + Admin review of organization proof before HR can issue official offers or adjudicate candidate-uploaded offers.
- **Unique Offer ID**: Deterministic, collision-resistant human-readable public verification code (e.g., `TH-2026-8F4A2C`) stored alongside UUID primary keys.
- **Duplicate Offer Detection**: Multi-layered detection across cryptographic hash equality (`sha256Hash`), normalized text/metadata fingerprint, and overlapping active offer window (`candidate + organization + role`). *Flagged for review—never treated as automatic proof of fraud.*
- **Verification Status Management**: Explicit state machine (`PENDING_VERIFICATION`, `VERIFIED`, `REJECTED`, `EXPIRED`) with reviewer identity, timestamp, and reason codes.
- **Digital Audit Trail**: Append-only `AuditLog` capturing actor, role, action, target entity, metadata diff, IP/user-agent, and timestamp.

### 3.4 Transparency Dashboard
- **Grouped Verified Offers**: Aggregated views of `VERIFIED` offers grouped by verified company and normalized role title.
- **Compensation Comparison**: Interactive percentile/range comparison (min, median/p50, p75, max base/CTC) for candidates evaluating offers—strictly gated behind minimum aggregation thresholds (k-anonymity, e.g., $k \ge 3$ offers per bucket before showing granular stats, or masked ranges for smaller buckets) so individuals cannot be re-identified.
- **Admin / Coordinator Analytics**: Platform-wide offer volume, acceptance/decline rates, verification turnaround times, duplicate-flag rates, and fraud report resolution metrics.
- **Zero Confidential Leakage**: Candidate PII (names, emails, raw offer PDFs, individual candidate-linked salaries) is **never** exposed on public or cross-candidate transparency endpoints.

### 3.5 Blacklist & Fraud Reporting
- **Report Fake or Misleading Offers**: Candidates or verified HR can submit a structured fraud report targeting an offer, organization, or domain, attaching supporting evidence files (stored in private Supabase buckets).
- **Investigation & Review Before Blacklisting**: All reports enter `SUBMITTED` -> `UNDER_REVIEW`. No entity is automatically blacklisted on report submission, duplicate match, or OCR mismatch.
- **Right to Respond & Appeals**: Accused organizations/entities receive structured notice (without leaking confidential reporter identity where whistleblower protection applies) and can submit explanations/appeals with evidence.
- **Decision Ledger**: Every approval, dismissal, warning, suspension, or blacklist entry records the adjudicating Admin, rationale, evidence references, effective timestamp, and appeal outcome.

---

## 4. Documented Assumptions & Scope Boundaries

| Area | Ambiguity in Requirements | Explicit Architectural Assumption |
| :--- | :--- | :--- |
| **Project Name** | Header says `OfferTrust`; body says `TrustHire`. | Platform brand is **TrustHire**; internal verification subsystem is **OfferTrust**. |
| **Placement Coordinators** | Mentioned in Transparency Dashboard analytics, not listed in the 3 primary roles. | Mapped to `ADMIN` analytics view in Phase 1–4; schema supports adding `COORDINATOR` role later without breaking RBAC. |
| **Official Offer PDF Creation** | HR can "issue official offer letters". | HR uploads an official PDF offer letter alongside structured offer fields (role, CTC, dates); optional server-side verification stamp/metadata receipt is generated rather than building a full WYSIWYG document editor in MVP. |
| **Candidate Matching on HR Issue** | HR issues an offer to a candidate who may or may not have registered yet. | Offer is issued against `candidateEmail`; if a `CANDIDATE` user already exists, it links immediately to `candidateId`; otherwise, upon registration with that verified email, pending offers auto-link to the candidate account. |
| **Email Verification / SMTP** | Not explicitly mandated in stack, yet HR domain verification and notifications exist. | Use an abstract `NotificationService` writing in-app notifications to PostgreSQL, with an optional SMTP/Resend adapter configurable via env vars so local/hackathon deployments work zero-config. |
| **K-Anonymity in Transparency** | "No public exposure of confidential candidate information." | Public/candidate transparency aggregates suppress exact breakdowns when a company+role bucket has `< 3` verified offers (showing only platform-level or role-level aggregates instead). |
| **OCR Scope** | OCR required for text extraction from uploaded PDFs. | Native PDF text extraction (`pdf-parse`) runs first; OCR (`tesseract.js` on rendered pages or image uploads) runs as fallback when extracted text length is below threshold, avoiding excessive CPU/RAM usage on Render. |
