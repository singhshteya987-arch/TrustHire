# TrustHire — Database Design (PostgreSQL + Prisma)

## 1. Entity-Relationship Diagram

```mermaid
erDiagram
    User ||--o| CandidateProfile : has
    User ||--o{ OrganizationMember : holds_membership
    Organization ||--o{ OrganizationMember : employs
    Organization ||--o{ Offer : named_or_issued_by
    OrganizationMember ||--o{ Offer : issues_as_hr
    User ||--o{ Offer : owns_as_candidate
    Offer ||--o{ OfferDocument : attaches
    Offer ||--o{ OfferStatusHistory : tracks
    Offer ||--o{ VerificationRecord : verified_by
    OrganizationMember ||--o{ VerificationRecord : reviews_as_hr
    Offer ||--o{ DuplicateFlag : flagged_with
    User ||--o{ ConsentGrant : grants_as_candidate
    Organization ||--o{ ConsentGrant : receives_permission
    ConsentGrant ||--o{ ConsentAccessLog : logs_confidential_access
    OrganizationMember ||--o{ ConsentAccessLog : accesses_as_hr
    User ||--o{ FraudReport : submits_as_reporter
    FraudReport ||--o{ FraudEvidence : supported_by
    FraudReport ||--o| FraudInvestigation : investigated_in
    FraudInvestigation ||--o| BlacklistDecision : results_in
    BlacklistDecision ||--o{ FraudAppeal : contested_via
    User ||--o{ Notification : receives
    User ||--o{ AuditLog : performs
    User ||--o{ RefreshToken : holds
```

---

## 2. Core Entities & Schema Specification

### 2.1 Identity & Access Management

#### `User`
Primary identity record for all actors on the platform.
- `id`: `UUID` (PK, `gen_random_uuid()`)
- `email`: `String` (Unique, lowercased, indexed)
- `passwordHash`: `String` (bcrypt hash with cost factor 12)
- `fullName`: `String`
- `role`: `Enum(CANDIDATE, HR, ADMIN)`
- `isActive`: `Boolean` (default `true`)
- `emailVerified`: `Boolean` (default `false`)
- `blacklistStatus`: `Enum(NONE, SUSPENDED, BLACKLISTED)` (default `NONE`, indexed)
- `createdAt`, `updatedAt`: `DateTime`

#### `RefreshToken`
Stateful session rotation storage for JWT authentication.
- `id`: `UUID` (PK)
- `userId`: `UUID` (FK -> `User.id`, `onDelete: Cascade`, indexed)
- `tokenHash`: `String` (SHA-256 hash of opaque refresh token, unique)
- `expiresAt`: `DateTime`
- `revokedAt`: `DateTime?`
- `createdAt`: `DateTime`

#### `CandidateProfile`
Extended metadata for candidate users.
- `id`: `UUID` (PK)
- `userId`: `UUID` (Unique FK -> `User.id`, `onDelete: Cascade`)
- `phone`: `String?`
- `institution`: `String?`
- `graduationYear`: `Int?`
- `degree`: `String?`
- `headline`: `String?`
- `createdAt`, `updatedAt`: `DateTime`

---

### 2.2 Organizations & HR Verification

> **Domain Design Rationale**: Domain ownership alone is **never** treated as sufficient proof of legal organization identity. Furthermore, `domain` is **not** globally unique: multiple genuine organizations may operate under shared email domains (e.g., incubated startups, co-working tenants, shared university/incubator mail relays, or early-stage founders using `gmail.com`/`outlook.com`). Legal identity is grounded in formal registration identifiers (e.g., CIN, EIN, LLPIN, GSTIN) and Admin-reviewed incorporation documents.

#### `Organization`
Represents an employer, enterprise, or recruiting company.
- `id`: `UUID` (PK)
- `legalEntityName`: `String` (Official registered legal company name)
- `tradeName`: `String?` (DBA or brand name, e.g. "Acme Corp")
- `normalizedName`: `String` (Canonical lowercased name, indexed for aggregation & deduplication)
- `corporateWebsiteUrl`: `String?`
- `primaryEmailDomain`: `String?` (Indexed, non-unique; e.g. `acme.com` or `gmail.com`)
- `isSharedEmailDomain`: `Boolean` (default `false`; flagged when matching public webmail or shared incubator domains)
- `registrationType`: `Enum(CIN, EIN, LLPIN, GSTIN, OTHER)?`
- `registrationNumber`: `String?` (Indexed for legal deduplication; nullable for informal entities prior to verification)
- `industry`: `String?`
- `verificationStatus`: `Enum(PENDING, VERIFIED, REJECTED, SUSPENDED, BLACKLISTED)` (default `PENDING`, indexed)
- `verificationDocPath`: `String?` (Private Supabase Storage key for legal incorporation proof)
- `verifiedByAdminId`: `UUID?` (FK -> `User.id`, `onDelete: Restrict`)
- `verifiedAt`: `DateTime?`
- `rejectionReason`: `String?`
- `createdAt`, `updatedAt`: `DateTime`

#### `OrganizationMember`
Explicitly binds an HR professional to a specific Organization and governs their operational authorization.
- `id`: `UUID` (PK)
- `userId`: `UUID` (FK -> `User.id`, `onDelete: Restrict`)
- `organizationId`: `UUID` (FK -> `Organization.id`, `onDelete: Restrict`)
- `jobTitle`: `String`
- `workEmail`: `String` (lowercased)
- `isOrgAdmin`: `Boolean` (default `false`)
- `verificationStatus`: `Enum(PENDING, VERIFIED, REJECTED)` (default `PENDING`, indexed)
- `verifiedAt`: `DateTime?`
- `verifiedByAdminId`: `UUID?` (FK -> `User.id`, `onDelete: Restrict`)
- `createdAt`, `updatedAt`: `DateTime`

**Constraints & Indexes**:
- `@@unique([userId, organizationId])`: A user can belong to a given organization only once.
- Composite index on `(organizationId, verificationStatus)`: Optimizes authorization checks for active, verified HR personnel.

---

### 2.3 Offers, Structured Compensation, Documents & Verification

#### `Offer`
Core employment offer record supporting both HR-issued and candidate-uploaded workflows.
- `id`: `UUID` (PK)
- `offerCode`: `String` (Unique human-readable public code, e.g. `TH-2026-8F4A2C`, unique index)
- `sourceType`: `Enum(HR_ISSUED, CANDIDATE_UPLOADED)`
- `candidateId`: `UUID?` (FK -> `User.id`, `onDelete: Restrict`, nullable until unregistered recipient creates an account; indexed)
- `candidateEmail`: `String` (lowercased, indexed for auto-linking upon signup and competing offer lookups)
- `organizationId`: `UUID?` (FK -> `Organization.id`, `onDelete: Restrict`, nullable if candidate uploads an offer from an unlisted company; indexed)
- `companyNameRaw`: `String` (Exact legal or trade name on offer document)
- `companyNameNormalized`: `String` (Indexed for transparency grouping and duplicate candidate checks)
- `issuingMemberId`: `UUID?` (FK -> `OrganizationMember.id`, `onDelete: Restrict`; ensures issuing HR belongs to the issuing Organization)
- `roleTitle`: `String`
- `roleNormalized`: `String` (Indexed for benchmark clustering)
- `employmentType`: `Enum(FULL_TIME, INTERNSHIP, CONTRACT)`
- `location`: `String?`
- `currency`: `String` (ISO-4217 3-letter currency code, e.g. `INR`, `USD`, `EUR`, default `INR`)
- `fixedCompensation`: `Decimal(14, 2)` (Base salary / guaranteed compensation, mandatory, >= 0)
- `variableCompensation`: `Decimal(14, 2)` (Performance bonus / target incentive, default 0.00, >= 0)
- `totalCtc`: `Decimal(14, 2)` (Total Cost to Company / annualized gross package, mandatory, >= fixedCompensation + variableCompensation)
- `compensationBreakdown`: `Json?` (Structured breakdown payload, e.g. `{ basic, hra, allowances, signingBonus, retentionBonus, stockOptionsOrEsopsDescription, benefitsSummary }`)
- `offerStatus`: `Enum(OFFERED, ACCEPTED, DECLINED, WITHDRAWN, JOINED)` (default `OFFERED`, indexed)
- `verificationStatus`: `Enum(PENDING_VERIFICATION, VERIFIED, REJECTED, EXPIRED)` (default `PENDING_VERIFICATION`, indexed)
- `issuedAt`: `DateTime`
- `expiresAt`: `DateTime?`
- `joiningDate`: `DateTime?`
- `createdAt`, `updatedAt`: `DateTime`

**Check Constraints (Application & Migration Level)**:
- `fixedCompensation >= 0`
- `variableCompensation >= 0`
- `totalCtc >= (fixedCompensation + variableCompensation)`

#### `OfferDocument`
File metadata, cryptographic integrity digests, and extracted text for uploaded offer letters.
- `id`: `UUID` (PK)
- `offerId`: `UUID` (FK -> `Offer.id`, `onDelete: Restrict`, indexed)
- `uploadedByUserId`: `UUID` (FK -> `User.id`, `onDelete: Restrict`)
- `storageBucket`: `String` (e.g. `offer-letters`, private bucket)
- `storagePath`: `String` (Unique private Supabase Storage object path)
- `originalFilename`: `String`
- `mimeType`: `String`
- `fileSizeBytes`: `Int`
- `sha256Hash`: `String` (Cryptographic digest of file bytes, indexed for exact duplicate detection)
- `extractedText`: `Text?` (Stored server-side only for fingerprinting and review; never exposed publicly)
- `contentFingerprint`: `String?` (SHA-256 of canonicalized normalized text, indexed)
- `textLength`: `Int?`
- `extractionMethod`: `Enum(PDF_TEXT, OCR_TESSERACT, MANUAL_REQUIRED, NONE)`
- `createdAt`: `DateTime`

#### `OfferStatusHistory`
Immutable audit log tracking all candidate-side and HR-side offer status transitions.
- `id`: `UUID` (PK)
- `offerId`: `UUID` (FK -> `Offer.id`, `onDelete: Restrict`, indexed)
- `fromStatus`: `Enum(OFFERED, ACCEPTED, DECLINED, WITHDRAWN, JOINED)?`
- `toStatus`: `Enum(OFFERED, ACCEPTED, DECLINED, WITHDRAWN, JOINED)`
- `changedByUserId`: `UUID` (FK -> `User.id`, `onDelete: Restrict`)
- `reason`: `String?`
- `createdAt`: `DateTime` (default `now()`)

#### `VerificationRecord`
Formal record of an offer verification decision. Enforces strict organizational authorization so that HR members can only verify offers associated with their own verified organization.
- `id`: `UUID` (PK)
- `offerId`: `UUID` (FK -> `Offer.id`, `onDelete: Restrict`, indexed)
- `reviewerUserId`: `UUID` (FK -> `User.id`, `onDelete: Restrict`)
- `reviewerMemberId`: `UUID?` (FK -> `OrganizationMember.id`, `onDelete: Restrict`; populated when verified by an HR professional)
- `reviewerRole`: `Enum(HR, ADMIN)`
- `decision`: `Enum(VERIFIED, REJECTED, EXPIRED)`
- `method`: `Enum(HR_ISSUANCE_DIRECT, HR_CONFIRMATION, ADMIN_DOCUMENT_REVIEW, SYSTEM_EXPIRY)`
- `notes`: `String?`
- `metadataMatched`: `Boolean` (True if extracted company, role, compensation match claimed data)
- `createdAt`: `DateTime` (default `now()`)

**Verification Integrity Rule**:
When `reviewerRole == HR`, the backend and database verify that `reviewerMemberId.organizationId == offer.organizationId` and `reviewerMemberId.verificationStatus == VERIFIED`. Cross-company offer verification is strictly disallowed.

#### `DuplicateFlag`
Multi-signal duplicate detection record.
- `id`: `UUID` (PK)
- `offerId`: `UUID` (FK -> `Offer.id`, `onDelete: Restrict`, indexed)
- `matchedOfferId`: `UUID` (FK -> `Offer.id`, `onDelete: Restrict`, indexed)
- `matchType`: `Enum(EXACT_HASH, CONTENT_FINGERPRINT, SIMILARITY_SCORE, METADATA_OVERLAP)`
- `similarityScore`: `Float` (0.00 to 1.00, representing text or token similarity)
- `resolutionStatus`: `Enum(OPEN, CONFIRMED_BENIGN, CONFIRMED_DUPLICATE, REFERRED_TO_FRAUD_INVESTIGATION)` (default `OPEN`, indexed)
- `resolvedByUserId`: `UUID?` (FK -> `User.id`, `onDelete: Restrict`)
- `resolutionNote`: `String?`
- `resolvedAt`: `DateTime?`
- `createdAt`, `updatedAt`: `DateTime`

**Duplicate Review & Non-Fraud Guarantee**:
- Duplicate flags are **advisory review signals only**.
- Similar documents frequently occur due to company-wide offer templates, revised compensation letters, or re-scanned genuine documents.
- A duplicate flag or high similarity score must **never automatically classify an offer or document as fraudulent**. Resolution requires manual human review.

---

### 2.4 Candidate Consent & Confidential Access Auditing

#### `ConsentGrant`
Granular, time-bound, revocable permissions granted by candidates to verified organizations.
- `id`: `UUID` (PK)
- `candidateId`: `UUID` (FK -> `User.id`, `onDelete: Restrict`, indexed)
- `granteeOrganizationId`: `UUID` (FK -> `Organization.id`, `onDelete: Restrict`, indexed)
- `scopes`: `Array<Enum(OFFER_EXISTENCE, OFFER_STATUS, COMPENSATION_DETAILS, DOCUMENT_VIEW)>`
- `specificOfferId`: `UUID?` (FK -> `Offer.id`, `onDelete: Restrict`, nullable restriction to single offer)
- `status`: `Enum(ACTIVE, REVOKED, EXPIRED)` (default `ACTIVE`, indexed)
- `purpose`: `String` (Mandatory business reason, e.g. "Pre-employment verification of competing offer claim")
- `grantedAt`: `DateTime` (default `now()`)
- `expiresAt`: `DateTime` (Enforced expiration time)
- `revokedAt`: `DateTime?` (Timestamp when candidate exercised revocation)
- `createdAt`, `updatedAt`: `DateTime`

**Consent Query Efficiency & Immediate Revocation**:
- Composite B-Tree index on `(candidateId, granteeOrganizationId, status)`.
- *Note on Search Complexity*: B-Tree indexing provides efficient $O(\log N)$ search traversal (not $O(1)$, which is a property of hash tables, not relational B-Tree indexes).
- *Immediate Revocation Rule*: Any revocation request immediately updates `status = REVOKED` and `revokedAt = now()`. The authorization layer checks:
  `status == 'ACTIVE' AND revokedAt IS NULL AND expiresAt > now()`
  Revoked consent immediately blocks any future query attempts without caching lag.

#### `ConsentAccessLog`
Audits every individual access event where an HR user accesses confidential candidate offer or compensation data under an active `ConsentGrant`.
- `id`: `UUID` (PK)
- `consentGrantId`: `UUID` (FK -> `ConsentGrant.id`, `onDelete: Restrict`, indexed)
- `accessingUserId`: `UUID` (FK -> `User.id`, `onDelete: Restrict`)
- `accessingMemberId`: `UUID` (FK -> `OrganizationMember.id`, `onDelete: Restrict`)
- `accessingOrganizationId`: `UUID` (FK -> `Organization.id`, `onDelete: Restrict`, indexed)
- `accessedCandidateId`: `UUID` (FK -> `User.id`, `onDelete: Restrict`, indexed)
- `accessedOfferId`: `UUID?` (FK -> `Offer.id`, `onDelete: Restrict`)
- `scopeUsed`: `Enum(OFFER_EXISTENCE, OFFER_STATUS, COMPENSATION_DETAILS, DOCUMENT_VIEW)`
- `fieldsAccessed`: `Json` (Detailed array of fields queried, e.g. `["hasActiveOffer", "totalCtc", "fixedCompensation"]`)
- `ipAddress`: `String?`
- `userAgent`: `String?`
- `accessedAt`: `DateTime` (default `now()`, indexed)

**Access Authorization Rule**:
HR users can only access confidential candidate data through their **verified membership** in the organization holding the `ConsentGrant` (`OrganizationMember.verificationStatus == VERIFIED` and `OrganizationMember.organizationId == ConsentGrant.granteeOrganizationId`). Unaffiliated or unverified HR users are blocked.

---

### 2.5 Multi-Target Blacklist & Fraud Investigation System

The fraud reporting and blacklist subsystem supports verified fraud cases involving **Organizations**, **HR Professionals**, and **Candidates**.

> **Cardinal Anti-Defamation Rule**: A complaint or report alone **never** creates a blacklist entry. Blacklisting requires formal Admin investigation, findings of fact, evidence preservation, and an explicit `BlacklistDecision`.

#### `FraudReport`
Structured report submitted by a candidate or verified HR user.
- `id`: `UUID` (PK)
- `reporterUserId`: `UUID` (FK -> `User.id`, `onDelete: Restrict`)
- `targetType`: `Enum(ORGANIZATION, HR_PROFESSIONAL, CANDIDATE)` (indexed)
- `targetOrganizationId`: `UUID?` (FK -> `Organization.id`, `onDelete: Restrict`, populated if target is an organization or employer)
- `targetUserId`: `UUID?` (FK -> `User.id`, `onDelete: Restrict`, populated if target is an HR user or candidate)
- `targetCompanyNameRaw`: `String?` (Reported company name if organization is not yet registered)
- `targetDomain`: `String?` (Reported email domain or website)
- `targetOfferId`: `UUID?` (FK -> `Offer.id`, `onDelete: Restrict`, nullable reference to disputed offer)
- `targetSnapshot`: `Json` (Immutable snapshot of the accused entity's details at filing time to prevent evasion via account tampering)
- `category`: `Enum(FAKE_OFFER_LETTER, IMPERSONATION, COMPENSATION_MISREPRESENTATION, UNLICENSED_FEE_DEMAND, FORGED_CREDENTIALS, OTHER)`
- `description`: `Text` (Detailed narrative of alleged misconduct)
- `status`: `Enum(SUBMITTED, UNDER_INVESTIGATION, AWAITING_RESPONSE, DISMISSED, WARNING_ISSUED, ADJUDICATED_FRAUD)` (default `SUBMITTED`, indexed)
- `assignedAdminId`: `UUID?` (FK -> `User.id`, `onDelete: Restrict`)
- `createdAt`, `updatedAt`: `DateTime`

#### `FraudEvidence`
Preserved digital evidence supporting a fraud report or counter-response.
- `id`: `UUID` (PK)
- `fraudReportId`: `UUID` (FK -> `FraudReport.id`, `onDelete: Restrict`, indexed)
- `uploadedByUserId`: `UUID` (FK -> `User.id`, `onDelete: Restrict`)
- `storageBucket`: `String` (e.g. `fraud-evidence`, private bucket)
- `storagePath`: `String` (Private Supabase Storage key)
- `originalFilename`: `String`
- `mimeType`: `String`
- `fileSizeBytes`: `Int`
- `sha256Hash`: `String` (Cryptographic checksum of evidence file)
- `description`: `String?`
- `createdAt`: `DateTime` (default `now()`)

#### `FraudInvestigation`
Tracks the formal due-process investigation conducted by Platform Admins.
- `id`: `UUID` (PK)
- `fraudReportId`: `UUID` (Unique FK -> `FraudReport.id`, `onDelete: Restrict`)
- `investigatorAdminId`: `UUID` (FK -> `User.id`, `onDelete: Restrict`)
- `findingsSummary`: `Text?` (Documented factual findings)
- `accusedNotifiedAt`: `DateTime?`
- `accusedResponse`: `Text?` (Formal explanation or defense submitted by the accused entity)
- `responseSubmittedAt`: `DateTime?`
- `responseDeadline`: `DateTime?`
- `status`: `Enum(IN_PROGRESS, RESPONSE_RECEIVED, PENDING_DECISION, CLOSED)` (default `IN_PROGRESS`, indexed)
- `createdAt`, `updatedAt`: `DateTime`

#### `BlacklistDecision`
The legally binding administrative ruling on a verified fraud investigation.
- `id`: `UUID` (PK)
- `fraudInvestigationId`: `UUID` (Unique FK -> `FraudInvestigation.id`, `onDelete: Restrict`)
- `targetType`: `Enum(ORGANIZATION, HR_PROFESSIONAL, CANDIDATE)` (indexed)
- `targetEntityId`: `UUID` (ID of the blacklisted Organization or User, indexed)
- `targetIdentifier`: `String` (Canonical identifier, e.g. email, domain, or registration number)
- `targetSnapshot`: `Json` (Full immutable record of the sanctioned entity at decision time)
- `action`: `Enum(DISMISSED, FORMAL_WARNING, TEMPORARY_SUSPENSION, PERMANENT_BLACKLIST)`
- `reasonSummary`: `Text` (Mandatory comprehensive rationale for the decision)
- `evidenceReferences`: `Json` (Array of preserved evidence IDs and hashes relied upon)
- `decidedByAdminId`: `UUID` (FK -> `User.id`, `onDelete: Restrict`)
- `isActive`: `Boolean` (default `true`, indexed)
- `effectiveAt`: `DateTime` (default `now()`)
- `expiresAt`: `DateTime?` (Nullable; set for temporary suspensions, null for permanent blacklists)
- `liftedAt`: `DateTime?`
- `createdAt`: `DateTime`

#### `FraudAppeal`
Due process appeal mechanism against an active `BlacklistDecision`.
- `id`: `UUID` (PK)
- `blacklistDecisionId`: `UUID` (FK -> `BlacklistDecision.id`, `onDelete: Restrict`, indexed)
- `submittedByUserId`: `UUID` (FK -> `User.id`, `onDelete: Restrict`)
- `explanation`: `Text` (Detailed grounds for appeal and new evidence)
- `supportingStoragePath`: `String?` (Private bucket path for newly submitted exculpatory evidence)
- `status`: `Enum(SUBMITTED, UNDER_REVIEW, UPHELD, REJECTED)` (default `SUBMITTED`, indexed)
- `reviewedByAdminId`: `UUID?` (FK -> `User.id`, `onDelete: Restrict`)
- `reviewNotes`: `Text?`
- `reviewedAt`: `DateTime?`
- `createdAt`, `updatedAt`: `DateTime`

---

### 2.6 Notifications & Immutable Audit Trail

#### `Notification`
In-app notifications for lifecycle, verification, and consent events.
- `id`: `UUID` (PK)
- `userId`: `UUID` (FK -> `User.id`, `onDelete: Cascade`, indexed)
- `type`: `String` (e.g. `OFFER_ISSUED`, `VERIFICATION_DECIDED`, `CONSENT_ACCESSED`, `FRAUD_STATUS_UPDATED`)
- `title`: `String`
- `message`: `String`
- `relatedEntityType`: `String?`
- `relatedEntityId`: `UUID?`
- `isRead`: `Boolean` (default `false`)
- `createdAt`: `DateTime` (default `now()`)

**Index**: Composite index on `(userId, isRead, createdAt)`.

#### `AuditLog`
Platform-wide append-only compliance ledger.
- `id`: `UUID` (PK)
- `actorUserId`: `UUID?` (FK -> `User.id`, `onDelete: SetNull`, nullable for system cron/expiry jobs; indexed)
- `actorRole`: `String`
- `actorOrganizationId`: `UUID?` (FK -> `Organization.id`, `onDelete: SetNull`, nullable)
- `action`: `String` (e.g. `OFFER_ISSUED`, `OFFER_VERIFIED`, `COMPETING_OFFER_LOOKUP`, `CONSENT_REVOKED`, `BLACKLIST_DECISION_ISSUED`, `DOCUMENT_SIGNED_URL_GENERATED`)
- `entityType`: `String` (e.g. `Offer`, `ConsentGrant`, `Organization`, `BlacklistDecision`)
- `entityId`: `String`
- `outcome`: `Enum(SUCCESS, DENIED, FAILURE)`
- `metadata`: `Json` (Sanitized structured event context; never contains raw passwords, tokens, or unmasked document contents)
- `ipAddress`: `String?`
- `userAgent`: `String?`
- `createdAt`: `DateTime` (default `now()`, indexed)

**Audit Integrity Enforcement**:
- `AuditLog` and `ConsentAccessLog` tables must be append-only.
- At the database permission level, the application user must be granted only `INSERT` and `SELECT` privileges on these tables (revoking `UPDATE` and `DELETE`).
- In environments without granular role splits, a PostgreSQL `BEFORE UPDATE OR DELETE` trigger aborts any modification attempts.

---

## 3. Referential Integrity, Foreign Keys & Cascading Delete Rules

To prevent accidental data loss, audit tampering, or broken provenance trails, cascading deletes are strictly restricted:

| Parent Entity | Dependent Entity | Foreign Key Field | Cascade Policy (`onDelete`) | Architectural Justification |
| :--- | :--- | :--- | :--- | :--- |
| `User` | `RefreshToken` | `userId` | `Cascade` | Ephemeral authentication tokens are safely purged on account deletion. |
| `User` | `CandidateProfile` | `userId` | `Cascade` | Profile metadata belongs solely to candidate account lifecycle. |
| `User` | `Notification` | `userId` | `Cascade` | User notifications are non-regulatory messaging items. |
| `User` | `Offer` (Candidate) | `candidateId` | `Restrict` | Prevents deleting a candidate if they hold historical legal offers. |
| `User` | `OrganizationMember` | `userId` | `Restrict` | Preserves organizational employment and verification history. |
| `Organization` | `OrganizationMember` | `organizationId` | `Restrict` | Preserves member records and prevent orphaned authorization bindings. |
| `Organization` | `Offer` | `organizationId` | `Restrict` | Prevents deleting an organization with issued or associated offers. |
| `OrganizationMember`| `Offer` | `issuingMemberId` | `Restrict` | Preserves the exact legal identity of the HR member who issued the offer. |
| `OrganizationMember`| `VerificationRecord` | `reviewerMemberId`| `Restrict` | Preserves identity of the HR reviewer who verified or rejected an offer. |
| `Offer` | `OfferDocument` | `offerId` | `Restrict` | Preserves document cryptographic checksums and evidence. |
| `Offer` | `OfferStatusHistory`| `offerId` | `Restrict` | Retains full immutable status lifecycle history. |
| `Offer` | `VerificationRecord`| `offerId` | `Restrict` | Retains formal verification outcomes and rationale. |
| `Offer` | `DuplicateFlag` | `offerId` / `matchedOfferId` | `Restrict` | Retains duplicate detection provenance. |
| `User` / `Org` | `ConsentGrant` | `candidateId` / `granteeOrganizationId` | `Restrict` | Preserves legal consent records. |
| `ConsentGrant` | `ConsentAccessLog` | `consentGrantId` | `Restrict` | Immutable access audit trail cannot be orphaned or purged. |
| `FraudReport` | `FraudEvidence` | `fraudReportId` | `Restrict` | Retains preserved fraud investigation evidence. |
| `FraudReport` | `FraudInvestigation` | `fraudReportId`| `Restrict` | Retains investigation notes and accused responses. |
| `FraudInvestigation`| `BlacklistDecision` | `fraudInvestigationId` | `Restrict` | Retains formal administrative sanction rulings. |
| `BlacklistDecision`| `FraudAppeal` | `blacklistDecisionId` | `Restrict` | Retains legal appeals and review outcomes. |
| `User` | `AuditLog` | `actorUserId` | `SetNull` | If an account is removed, compliance event logs remain intact with metadata snapshot. |

---

## 4. Official Requirements Coverage & Mapping

| PromptWars 2026 OfferTrust Requirement | Supporting Database Entities & Attributes |
| :--- | :--- |
| **Candidate Registration & Profile** | `User(role=CANDIDATE)`, `CandidateProfile` (institution, degree, graduationYear). |
| **Upload Offer Letters** | `Offer(sourceType=CANDIDATE_UPLOADED)`, `OfferDocument` (SHA-256, Supabase path, extracted text). |
| **View Verified Offers & Status Tracking** | `Offer.offerStatus` (`OFFERED`, `ACCEPTED`, `DECLINED`, `WITHDRAWN`, `JOINED`), `OfferStatusHistory`. |
| **Verification Status Visibility** | `Offer.verificationStatus` (`PENDING_VERIFICATION`, `VERIFIED`, `REJECTED`, `EXPIRED`), `VerificationRecord`. |
| **Candidate Consent Management** | `ConsentGrant` (scopes, expiration, revocation timestamp, purpose). |
| **Confidential Access Auditing** | `ConsentAccessLog` (records every HR query of candidate competing offers or compensation). |
| **HR Organization Verification** | `Organization(verificationStatus, registrationNumber, verificationDocPath)`, `OrganizationMember`. |
| **Issue Official Offer Letters** | `Offer(sourceType=HR_ISSUED, offerCode)`, `Offer.issuingMemberId` (verified HR only). |
| **Verify Candidate-Submitted Offers** | `VerificationRecord` linking `reviewerMemberId` to the matching verified `Organization`. |
| **Consent-Gated Competing Offer Check** | Enforced via `ConsentGrant` scope `OFFER_EXISTENCE` and logged via `ConsentAccessLog`. |
| **Structured Compensation Details** | `Offer` with `fixedCompensation`, `variableCompensation`, `totalCtc`, `currency`, and `compensationBreakdown` (JSONB). |
| **Document Authenticity Checks** | `OfferDocument.sha256Hash`, `contentFingerprint`, `extractionMethod`. |
| **Unique Offer ID** | `Offer.offerCode` (`TH-YYYY-XXXXXX` deterministic unique public verification code). |
| **Duplicate Offer Detection** | `DuplicateFlag` (`EXACT_HASH`, `CONTENT_FINGERPRINT`, `SIMILARITY_SCORE`, `METADATA_OVERLAP`). |
| **Transparency Dashboard & Benchmarks** | Aggregate queries on `Offer(verificationStatus=VERIFIED)` grouped by `companyNameNormalized`, `roleNormalized`, computing p25/p50/p75 of `fixedCompensation` and `totalCtc` with $k \ge 3$ anonymity. |
| **Multi-Target Fraud & Blacklist** | `FraudReport`, `FraudEvidence`, `FraudInvestigation`, `BlacklistDecision`, `FraudAppeal` supporting `ORGANIZATION`, `HR_PROFESSIONAL`, and `CANDIDATE`. |
| **Digital Audit Trail** | `AuditLog` (actor, role, entity, action, outcome, metadata snapshot, client IP). |

---

## 5. Architectural Assumptions & Technical Limitations

1. **Monetary Precision**: All compensation fields use PostgreSQL `Decimal(14, 2)` to eliminate floating-point rounding errors and support multi-currency values up to 999 billion units with 2 decimal places.
2. **K-Anonymity on Aggregations**: The database design indexes `companyNameNormalized` and `roleNormalized`. Application-level queries for the Transparency Dashboard enforce $k \ge 3$ aggregations before returning percentile statistics to prevent re-identification.
3. **Similarity Score Implementation**: While `sha256Hash` and `contentFingerprint` are exact B-Tree indexed matches, fuzzy text similarity (`similarityScore`) is computed in the application tier (or via PostgreSQL `pg_trgm` extension on `extractedText` / canonical tokens) and recorded in `DuplicateFlag` for human review.
4. **Shared Domain Verification**: Domain ownership alone does not confer verified organization status. Email domain matching provides advisory grouping, but Admin verification of legal registration documents (`registrationNumber`, `verificationDocPath`) is strictly required before an Organization is marked `VERIFIED`.
5. **No Blind Automated Sanctions**: Machine-detected document similarities, OCR anomalies, or uninvestigated fraud reports **never** directly transition an entity to `BLACKLISTED`. All sanctions require an adjudicated `BlacklistDecision`.
