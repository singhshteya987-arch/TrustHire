# TrustHire — Security & Privacy Architecture Plan

## 1. Threat Model & Core Security Principles

TrustHire handles highly sensitive personal, financial (compensation), and legal/reputational (fraud/blacklist) data. Security is built around **defense-in-depth**, **least privilege**, **explicit candidate consent**, and **non-repudiation via audit trails**.

---

## 2. Authentication & Session Security

1. **Password Storage**:
   - Passwords hashed with `bcrypt` (cost factor `12`), enforcing minimum length (8+ chars) and complexity rules via Zod.
   - Passwords and hashes are explicitly excluded from all Prisma `select` projections and API DTOs.
2. **Token Lifecycle**:
   - Short-lived **Access Token** (JWT, 15 minutes, signed with `JWT_ACCESS_SECRET` HS256/EdDSA) containing `{ sub, role, orgId?, tokenVersion }`.
   - **Refresh Token** (opaque 256-bit random token, 7 days), stored server-side only as a `SHA-256` hash in `RefreshToken` table.
   - Refresh rotation invalidates the previous token on use; token reuse triggers full session revocation for that user.
3. **Cross-Origin Token Transport (Vercel <-> Render)**:
   - Because `*.vercel.app` and `*.onrender.com` are cross-site origins, modern browsers (Safari ITP, Chrome third-party cookie restrictions) can block cross-site cookies.
   - **Design Choice**: Transmit Access Token via `Authorization: Bearer` header (held in React memory, never `localStorage` if XSS risk is prioritized—or in-memory + refresh endpoint using either `httpOnly; Secure; SameSite=None` cookie with custom domain recommendation, OR rotated refresh token for hackathon cross-domain reliability). For production custom domains (`app.trusthire.com` + `api.trusthire.com`), `SameSite=Lax; Secure; HttpOnly` cookies work natively across subdomains. Both modes are documented in `DEPLOYMENT_PLAN.md`.

---

## 3. Authorization, RBAC & Consent Policy Enforcement

Every protected endpoint passes through a **3-layer authorization pipeline**:

1. **Authentication (`authenticateJwt`)**: Verifies token signature, expiration, and `User.isActive`.
2. **Role & Organization Guard (`requireRole`, `requireVerifiedOrg`)**:
   - Self-registration strictly restricts selectable roles to `CANDIDATE` or `HR`. `ADMIN` accounts are provisioned via seeded/CLI bootstrap only.
   - HR users belonging to `PENDING`, `REJECTED`, `SUSPENDED`, or `BLACKLISTED` organizations are **blocked (`403`)** from issuing offers, verifying candidate offers, or running competing-offer checks.
3. **Resource & Consent Guard (`requireOfferAccess`, `requireConsent`)**:
   - Candidates can only read/modify offers where `offer.candidateId === req.user.id`.
   - Issuing HR can access offers where `offer.organizationId === req.user.orgId`.
   - External HR querying competing offers or compensation **must** pass `ConsentService.assertConsent(candidateId, hrOrgId, requiredScope)`:
     - Checks `status === 'ACTIVE'`, `revokedAt === null`, and `expiresAt > now()`.
     - Strips non-consented fields (e.g., if only `OFFER_EXISTENCE` is granted, `baseSalary`, `totalCompensation`, and `documentUrl` are never queried or serialized).
   - Consent revocation takes effect immediately on the next API request (zero long-lived cache on consent checks).

---

## 4. Document Security & Upload Hardening

1. **Private Storage Only**:
   - Supabase buckets (`offer-letters`, `org-docs`, `fraud-evidence`) are configured with `public: false`.
   - Frontend never receives `SUPABASE_SERVICE_ROLE_KEY` and cannot construct direct public object URLs.
2. **Upload Validation Pipeline**:
   - File size capped at **5 MB** via Multer `limits`.
   - Extension + `Content-Type` checked, followed by **magic-byte inspection** (`%PDF-` for PDFs; PNG/JPEG magic bytes for fraud evidence screenshots).
   - PDF structure parsed server-side (`pdf-parse`); malformed/corrupted files rejected with `400`.
   - Filenames sanitized and stored under UUID object keys (`offers/{offerId}/{uuid}.pdf`)—user-supplied filenames are never used as storage paths (prevents path traversal).
3. **Signed URL Controls**:
   - Generated server-side via Supabase Admin SDK with **90-second TTL**.
   - Every signed URL generation writes a `DOCUMENT_SIGNED_URL_ISSUED` audit event.
   - Responses include `Content-Disposition: attachment` or safe inline PDF headers from Supabase to mitigate stored XSS.

---

## 5. Sensitive Compensation & Transparency Privacy

1. **Field-Level Masking**: Offer DTO mappers explicitly omit `baseSalary` and `totalCompensation` unless caller is the owning `CANDIDATE`, issuing `HR`, `ADMIN`, or holds `COMPENSATION_DETAILS` consent.
2. **K-Anonymity on Transparency Dashboard**:
   - Grouped company + role compensation statistics are returned **only** when a bucket has `count >= 3` verified offers.
   - Buckets with `< 3` offers are either rolled up into broader role-level benchmarks or withheld from granular company-level display to prevent salary inference for an individual candidate.
3. **Public Verification Endpoint (`/offers/verify-code/:offerCode`)**:
   - Returns **only** `{ offerCode, companyName, roleTitle, verificationStatus, issuedAt }`. Never exposes candidate name, email, or salary.

---

## 6. Protection Against False Blacklist Accusations & Abuse

| Risk | Mitigation |
| :--- | :--- |
| **Malicious / Retaliatory Fraud Reports** | Reports remain private (`SUBMITTED`/`UNDER_REVIEW`) until adjudicated by an `ADMIN` with supporting evidence. Unverified reports never appear on public blacklists. |
| **AI / OCR False Positives** | OCR mismatches and `DuplicateFlag` matches are advisory signals only. System architecture enforces no automated rejection-blacklist coupling. |
| **Lack of Due Process** | Before `PERMANENT_BLACKLIST`, organizations transition through `AWAITING_RESPONSE` with a formal response window and retain a persistent `FraudAppeal` workflow afterward. |
| **Defamation & Auditability** | Every `BlacklistDecision` requires a written `reasonSummary`, `decidedByAdminId`, and evidence links stored permanently in `AuditLog`. |
| **Brute Force & Scraping** | `express-rate-limit` tiered limits: strict on `/auth/*` (e.g., 10 req/15 min per IP), moderate on `/offers/verify-code/*` (30 req/min) to prevent offer-code enumeration, standard on authenticated routes (120 req/min). |
| **Injection & XSS** | Prisma parameterized queries prevent SQL injection; React escapes JSX by default; `helmet()` sets CSP, `X-Content-Type-Options: nosniff`, and HSTS; Zod strips unknown properties (`.strict()` / explicit pick) to prevent mass-assignment. |

---

## 7. Security Risk Matrix

| ID | Risk | Severity | Likelihood | Mitigation Summary |
| :--- | :--- | :--- | :--- | :--- |
| S1 | IDOR on Offer PDFs / Compensation | Critical | Medium | Ownership + Org + Consent middleware + private Supabase bucket with 90s signed URLs. |
| S2 | Rogue HR Self-Verifying Fake Offers | Critical | Medium | HR accounts cannot issue/verify until `ADMIN` approves `Organization` (`VERIFIED`) + domain match check. |
| S3 | Render OOM / DoS via Malicious PDF or OCR Bomb | High | Medium | 5 MB limit, magic-byte validation, single queued OCR worker with timeout, native `pdf-parse` first. |
| S4 | Cross-Origin CSRF / Token Theft | High | Low-Med | Strict origin allowlist in CORS, short 15m JWTs, hashed rotated refresh tokens, Helmet headers. |
| S5 | Re-identification via Transparency Dashboard | Medium | Medium | K-anonymity ($k \ge 3$) aggregation threshold; zero candidate identifiers in analytics SQL queries. |
| S6 | False Blacklist Accusation | High | Medium | Mandatory Admin adjudication, right-to-respond step, appeal workflow, immutable decision rationale. |
