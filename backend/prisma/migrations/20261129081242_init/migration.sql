-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('CANDIDATE', 'HR', 'COMPANY', 'PLATFORM_ADMIN', 'ADMIN');

-- CreateEnum
CREATE TYPE "BlacklistStatus" AS ENUM ('NONE', 'SUSPENDED', 'BLACKLISTED');

-- CreateEnum
CREATE TYPE "OrgVerificationStatus" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED', 'SUSPENDED', 'BLACKLISTED');

-- CreateEnum
CREATE TYPE "OrgRegistrationType" AS ENUM ('CIN', 'EIN', 'LLPIN', 'GSTIN', 'OTHER');

-- CreateEnum
CREATE TYPE "MemberVerificationStatus" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED');

-- CreateEnum
CREATE TYPE "OfferSourceType" AS ENUM ('HR_ISSUED', 'CANDIDATE_UPLOADED');

-- CreateEnum
CREATE TYPE "EmploymentType" AS ENUM ('FULL_TIME', 'INTERNSHIP', 'CONTRACT');

-- CreateEnum
CREATE TYPE "OfferStatus" AS ENUM ('OFFERED', 'ACCEPTED', 'DECLINED', 'WITHDRAWN', 'JOINED');

-- CreateEnum
CREATE TYPE "VerificationStatus" AS ENUM ('PENDING_VERIFICATION', 'VERIFIED', 'REJECTED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "ExtractionMethod" AS ENUM ('PDF_TEXT', 'OCR_TESSERACT', 'MANUAL_REQUIRED', 'NONE');

-- CreateEnum
CREATE TYPE "VerificationMethod" AS ENUM ('HR_ISSUANCE_DIRECT', 'HR_CONFIRMATION', 'ADMIN_DOCUMENT_REVIEW', 'SYSTEM_EXPIRY');

-- CreateEnum
CREATE TYPE "DuplicateMatchType" AS ENUM ('EXACT_HASH', 'CONTENT_FINGERPRINT', 'SIMILARITY_SCORE', 'METADATA_OVERLAP');

-- CreateEnum
CREATE TYPE "DuplicateResolutionStatus" AS ENUM ('OPEN', 'CONFIRMED_BENIGN', 'CONFIRMED_DUPLICATE', 'REFERRED_TO_FRAUD_INVESTIGATION');

-- CreateEnum
CREATE TYPE "ConsentScope" AS ENUM ('OFFER_EXISTENCE', 'OFFER_STATUS', 'COMPENSATION_DETAILS', 'DOCUMENT_VIEW');

-- CreateEnum
CREATE TYPE "ConsentStatus" AS ENUM ('ACTIVE', 'REVOKED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "FraudTargetType" AS ENUM ('ORGANIZATION', 'HR_PROFESSIONAL', 'CANDIDATE');

-- CreateEnum
CREATE TYPE "FraudCategory" AS ENUM ('FAKE_OFFER_LETTER', 'IMPERSONATION', 'COMPENSATION_MISREPRESENTATION', 'UNLICENSED_FEE_DEMAND', 'FORGED_CREDENTIALS', 'OTHER');

-- CreateEnum
CREATE TYPE "FraudReportStatus" AS ENUM ('SUBMITTED', 'UNDER_INVESTIGATION', 'AWAITING_RESPONSE', 'DISMISSED', 'WARNING_ISSUED', 'ADJUDICATED_FRAUD');

-- CreateEnum
CREATE TYPE "InvestigationStatus" AS ENUM ('IN_PROGRESS', 'RESPONSE_RECEIVED', 'PENDING_DECISION', 'CLOSED');

-- CreateEnum
CREATE TYPE "BlacklistAction" AS ENUM ('DISMISSED', 'FORMAL_WARNING', 'TEMPORARY_SUSPENSION', 'PERMANENT_BLACKLIST');

-- CreateEnum
CREATE TYPE "AppealStatus" AS ENUM ('SUBMITTED', 'UNDER_REVIEW', 'UPHELD', 'REJECTED');

-- CreateEnum
CREATE TYPE "AuditOutcome" AS ENUM ('SUCCESS', 'DENIED', 'FAILURE');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'CANDIDATE',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    "blacklistStatus" "BlacklistStatus" NOT NULL DEFAULT 'NONE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RefreshToken" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RefreshToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CandidateProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "phone" TEXT,
    "institution" TEXT,
    "graduationYear" INTEGER,
    "degree" TEXT,
    "headline" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CandidateProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Organization" (
    "id" TEXT NOT NULL,
    "legalEntityName" TEXT NOT NULL,
    "tradeName" TEXT,
    "normalizedName" TEXT NOT NULL,
    "corporateWebsiteUrl" TEXT,
    "primaryEmailDomain" TEXT,
    "isSharedEmailDomain" BOOLEAN NOT NULL DEFAULT false,
    "registrationType" "OrgRegistrationType",
    "registrationNumber" TEXT,
    "industry" TEXT,
    "verificationStatus" "OrgVerificationStatus" NOT NULL DEFAULT 'PENDING',
    "verificationDocPath" TEXT,
    "verifiedByAdminId" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Organization_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrganizationMember" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "jobTitle" TEXT NOT NULL DEFAULT 'Talent Acquisition Specialist',
    "workEmail" TEXT NOT NULL,
    "isOrgAdmin" BOOLEAN NOT NULL DEFAULT false,
    "verificationStatus" "MemberVerificationStatus" NOT NULL DEFAULT 'PENDING',
    "verifiedAt" TIMESTAMP(3),
    "verifiedByAdminId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OrganizationMember_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Offer" (
    "id" TEXT NOT NULL,
    "offerCode" TEXT NOT NULL,
    "sourceType" "OfferSourceType" NOT NULL,
    "candidateId" TEXT,
    "candidateEmail" TEXT NOT NULL,
    "organizationId" TEXT,
    "companyNameRaw" TEXT NOT NULL,
    "companyNameNormalized" TEXT NOT NULL,
    "issuingMemberId" TEXT,
    "roleTitle" TEXT NOT NULL,
    "roleNormalized" TEXT NOT NULL,
    "employmentType" "EmploymentType" NOT NULL DEFAULT 'FULL_TIME',
    "location" TEXT DEFAULT 'Remote / Hybrid',
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "fixedCompensation" DECIMAL(14,2) NOT NULL,
    "variableCompensation" DECIMAL(14,2) NOT NULL DEFAULT 0.00,
    "totalCtc" DECIMAL(14,2) NOT NULL,
    "compensationBreakdown" JSONB,
    "offerStatus" "OfferStatus" NOT NULL DEFAULT 'OFFERED',
    "verificationStatus" "VerificationStatus" NOT NULL DEFAULT 'PENDING_VERIFICATION',
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3),
    "joiningDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Offer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OfferDocument" (
    "id" TEXT NOT NULL,
    "offerId" TEXT NOT NULL,
    "uploadedByUserId" TEXT NOT NULL,
    "storageBucket" TEXT NOT NULL DEFAULT 'offer-letters',
    "storagePath" TEXT NOT NULL,
    "originalFilename" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "fileSizeBytes" INTEGER NOT NULL,
    "sha256Hash" TEXT NOT NULL,
    "extractedText" TEXT,
    "contentFingerprint" TEXT,
    "textLength" INTEGER,
    "extractionMethod" "ExtractionMethod" NOT NULL DEFAULT 'NONE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OfferDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OfferStatusHistory" (
    "id" TEXT NOT NULL,
    "offerId" TEXT NOT NULL,
    "fromStatus" "OfferStatus",
    "toStatus" "OfferStatus" NOT NULL,
    "changedByUserId" TEXT NOT NULL,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OfferStatusHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VerificationRecord" (
    "id" TEXT NOT NULL,
    "offerId" TEXT NOT NULL,
    "reviewerUserId" TEXT NOT NULL,
    "reviewerMemberId" TEXT,
    "reviewerRole" TEXT NOT NULL,
    "decision" "VerificationStatus" NOT NULL,
    "method" "VerificationMethod" NOT NULL,
    "notes" TEXT,
    "metadataMatched" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VerificationRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DuplicateFlag" (
    "id" TEXT NOT NULL,
    "offerId" TEXT NOT NULL,
    "matchedOfferId" TEXT NOT NULL,
    "matchType" "DuplicateMatchType" NOT NULL,
    "similarityScore" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "resolutionStatus" "DuplicateResolutionStatus" NOT NULL DEFAULT 'OPEN',
    "resolvedByUserId" TEXT,
    "resolutionNote" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DuplicateFlag_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConsentGrant" (
    "id" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "granteeOrganizationId" TEXT NOT NULL,
    "scopes" TEXT[],
    "specificOfferId" TEXT,
    "status" "ConsentStatus" NOT NULL DEFAULT 'ACTIVE',
    "purpose" TEXT NOT NULL,
    "grantedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ConsentGrant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConsentAccessLog" (
    "id" TEXT NOT NULL,
    "consentGrantId" TEXT NOT NULL,
    "accessingUserId" TEXT NOT NULL,
    "accessingMemberId" TEXT,
    "accessingOrganizationId" TEXT NOT NULL,
    "accessedCandidateId" TEXT NOT NULL,
    "accessedOfferId" TEXT,
    "scopeUsed" "ConsentScope" NOT NULL,
    "fieldsAccessed" JSONB NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "accessedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ConsentAccessLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FraudReport" (
    "id" TEXT NOT NULL,
    "complaintCode" TEXT NOT NULL,
    "reporterUserId" TEXT NOT NULL,
    "targetType" "FraudTargetType" NOT NULL,
    "targetOrganizationId" TEXT,
    "targetUserId" TEXT,
    "targetCompanyNameRaw" TEXT,
    "targetDomain" TEXT,
    "targetOfferId" TEXT,
    "targetSnapshot" JSONB,
    "category" "FraudCategory" NOT NULL,
    "description" TEXT NOT NULL,
    "status" "FraudReportStatus" NOT NULL DEFAULT 'SUBMITTED',
    "assignedAdminId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FraudReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FraudEvidence" (
    "id" TEXT NOT NULL,
    "fraudReportId" TEXT NOT NULL,
    "uploadedByUserId" TEXT NOT NULL,
    "storageBucket" TEXT NOT NULL DEFAULT 'fraud-evidence',
    "storagePath" TEXT NOT NULL,
    "originalFilename" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "fileSizeBytes" INTEGER NOT NULL,
    "sha256Hash" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FraudEvidence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FraudInvestigation" (
    "id" TEXT NOT NULL,
    "fraudReportId" TEXT NOT NULL,
    "investigatorAdminId" TEXT NOT NULL,
    "findingsSummary" TEXT,
    "accusedNotifiedAt" TIMESTAMP(3),
    "accusedResponse" TEXT,
    "responseSubmittedAt" TIMESTAMP(3),
    "responseDeadline" TIMESTAMP(3),
    "status" "InvestigationStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FraudInvestigation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BlacklistDecision" (
    "id" TEXT NOT NULL,
    "fraudInvestigationId" TEXT NOT NULL,
    "targetType" "FraudTargetType" NOT NULL,
    "targetEntityId" TEXT NOT NULL,
    "targetIdentifier" TEXT NOT NULL,
    "targetSnapshot" JSONB NOT NULL,
    "action" "BlacklistAction" NOT NULL,
    "reasonSummary" TEXT NOT NULL,
    "evidenceReferences" JSONB,
    "decidedByAdminId" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "effectiveAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3),
    "liftedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BlacklistDecision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FraudAppeal" (
    "id" TEXT NOT NULL,
    "blacklistDecisionId" TEXT NOT NULL,
    "submittedByUserId" TEXT NOT NULL,
    "explanation" TEXT NOT NULL,
    "supportingStoragePath" TEXT,
    "status" "AppealStatus" NOT NULL DEFAULT 'SUBMITTED',
    "reviewedByAdminId" TEXT,
    "reviewNotes" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FraudAppeal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "relatedEntityType" TEXT,
    "relatedEntityId" TEXT,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "actorUserId" TEXT,
    "actorRole" TEXT NOT NULL,
    "actorOrganizationId" TEXT,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "outcome" "AuditOutcome" NOT NULL,
    "metadata" JSONB,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_email_idx" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_role_idx" ON "User"("role");

-- CreateIndex
CREATE INDEX "User_blacklistStatus_idx" ON "User"("blacklistStatus");

-- CreateIndex
CREATE UNIQUE INDEX "RefreshToken_tokenHash_key" ON "RefreshToken"("tokenHash");

-- CreateIndex
CREATE INDEX "RefreshToken_userId_idx" ON "RefreshToken"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "CandidateProfile_userId_key" ON "CandidateProfile"("userId");

-- CreateIndex
CREATE INDEX "Organization_normalizedName_idx" ON "Organization"("normalizedName");

-- CreateIndex
CREATE INDEX "Organization_primaryEmailDomain_idx" ON "Organization"("primaryEmailDomain");

-- CreateIndex
CREATE INDEX "Organization_registrationNumber_idx" ON "Organization"("registrationNumber");

-- CreateIndex
CREATE INDEX "Organization_verificationStatus_idx" ON "Organization"("verificationStatus");

-- CreateIndex
CREATE INDEX "OrganizationMember_organizationId_verificationStatus_idx" ON "OrganizationMember"("organizationId", "verificationStatus");

-- CreateIndex
CREATE UNIQUE INDEX "OrganizationMember_userId_organizationId_key" ON "OrganizationMember"("userId", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "Offer_offerCode_key" ON "Offer"("offerCode");

-- CreateIndex
CREATE INDEX "Offer_offerCode_idx" ON "Offer"("offerCode");

-- CreateIndex
CREATE INDEX "Offer_candidateEmail_idx" ON "Offer"("candidateEmail");

-- CreateIndex
CREATE INDEX "Offer_candidateId_idx" ON "Offer"("candidateId");

-- CreateIndex
CREATE INDEX "Offer_organizationId_idx" ON "Offer"("organizationId");

-- CreateIndex
CREATE INDEX "Offer_companyNameNormalized_idx" ON "Offer"("companyNameNormalized");

-- CreateIndex
CREATE INDEX "Offer_roleNormalized_idx" ON "Offer"("roleNormalized");

-- CreateIndex
CREATE INDEX "Offer_offerStatus_idx" ON "Offer"("offerStatus");

-- CreateIndex
CREATE INDEX "Offer_verificationStatus_idx" ON "Offer"("verificationStatus");

-- CreateIndex
CREATE INDEX "OfferDocument_offerId_idx" ON "OfferDocument"("offerId");

-- CreateIndex
CREATE INDEX "OfferDocument_sha256Hash_idx" ON "OfferDocument"("sha256Hash");

-- CreateIndex
CREATE INDEX "OfferDocument_contentFingerprint_idx" ON "OfferDocument"("contentFingerprint");

-- CreateIndex
CREATE INDEX "OfferStatusHistory_offerId_idx" ON "OfferStatusHistory"("offerId");

-- CreateIndex
CREATE INDEX "VerificationRecord_offerId_idx" ON "VerificationRecord"("offerId");

-- CreateIndex
CREATE INDEX "DuplicateFlag_offerId_idx" ON "DuplicateFlag"("offerId");

-- CreateIndex
CREATE INDEX "DuplicateFlag_matchedOfferId_idx" ON "DuplicateFlag"("matchedOfferId");

-- CreateIndex
CREATE INDEX "DuplicateFlag_resolutionStatus_idx" ON "DuplicateFlag"("resolutionStatus");

-- CreateIndex
CREATE INDEX "ConsentGrant_candidateId_granteeOrganizationId_status_idx" ON "ConsentGrant"("candidateId", "granteeOrganizationId", "status");

-- CreateIndex
CREATE INDEX "ConsentGrant_granteeOrganizationId_idx" ON "ConsentGrant"("granteeOrganizationId");

-- CreateIndex
CREATE INDEX "ConsentAccessLog_consentGrantId_idx" ON "ConsentAccessLog"("consentGrantId");

-- CreateIndex
CREATE INDEX "ConsentAccessLog_accessedCandidateId_idx" ON "ConsentAccessLog"("accessedCandidateId");

-- CreateIndex
CREATE INDEX "ConsentAccessLog_accessingOrganizationId_idx" ON "ConsentAccessLog"("accessingOrganizationId");

-- CreateIndex
CREATE INDEX "ConsentAccessLog_accessedAt_idx" ON "ConsentAccessLog"("accessedAt");

-- CreateIndex
CREATE UNIQUE INDEX "FraudReport_complaintCode_key" ON "FraudReport"("complaintCode");

-- CreateIndex
CREATE INDEX "FraudReport_complaintCode_idx" ON "FraudReport"("complaintCode");

-- CreateIndex
CREATE INDEX "FraudReport_reporterUserId_idx" ON "FraudReport"("reporterUserId");

-- CreateIndex
CREATE INDEX "FraudReport_targetType_idx" ON "FraudReport"("targetType");

-- CreateIndex
CREATE INDEX "FraudReport_status_idx" ON "FraudReport"("status");

-- CreateIndex
CREATE INDEX "FraudEvidence_fraudReportId_idx" ON "FraudEvidence"("fraudReportId");

-- CreateIndex
CREATE UNIQUE INDEX "FraudInvestigation_fraudReportId_key" ON "FraudInvestigation"("fraudReportId");

-- CreateIndex
CREATE INDEX "FraudInvestigation_status_idx" ON "FraudInvestigation"("status");

-- CreateIndex
CREATE UNIQUE INDEX "BlacklistDecision_fraudInvestigationId_key" ON "BlacklistDecision"("fraudInvestigationId");

-- CreateIndex
CREATE INDEX "BlacklistDecision_targetType_idx" ON "BlacklistDecision"("targetType");

-- CreateIndex
CREATE INDEX "BlacklistDecision_targetEntityId_idx" ON "BlacklistDecision"("targetEntityId");

-- CreateIndex
CREATE INDEX "BlacklistDecision_isActive_idx" ON "BlacklistDecision"("isActive");

-- CreateIndex
CREATE INDEX "FraudAppeal_blacklistDecisionId_idx" ON "FraudAppeal"("blacklistDecisionId");

-- CreateIndex
CREATE INDEX "FraudAppeal_status_idx" ON "FraudAppeal"("status");

-- CreateIndex
CREATE INDEX "Notification_userId_isRead_createdAt_idx" ON "Notification"("userId", "isRead", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_actorUserId_idx" ON "AuditLog"("actorUserId");

-- CreateIndex
CREATE INDEX "AuditLog_action_idx" ON "AuditLog"("action");

-- CreateIndex
CREATE INDEX "AuditLog_entityType_entityId_idx" ON "AuditLog"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");

-- AddForeignKey
ALTER TABLE "RefreshToken" ADD CONSTRAINT "RefreshToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CandidateProfile" ADD CONSTRAINT "CandidateProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Organization" ADD CONSTRAINT "Organization_verifiedByAdminId_fkey" FOREIGN KEY ("verifiedByAdminId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrganizationMember" ADD CONSTRAINT "OrganizationMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrganizationMember" ADD CONSTRAINT "OrganizationMember_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrganizationMember" ADD CONSTRAINT "OrganizationMember_verifiedByAdminId_fkey" FOREIGN KEY ("verifiedByAdminId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Offer" ADD CONSTRAINT "Offer_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Offer" ADD CONSTRAINT "Offer_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Offer" ADD CONSTRAINT "Offer_issuingMemberId_fkey" FOREIGN KEY ("issuingMemberId") REFERENCES "OrganizationMember"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OfferDocument" ADD CONSTRAINT "OfferDocument_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "Offer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OfferDocument" ADD CONSTRAINT "OfferDocument_uploadedByUserId_fkey" FOREIGN KEY ("uploadedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OfferStatusHistory" ADD CONSTRAINT "OfferStatusHistory_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "Offer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OfferStatusHistory" ADD CONSTRAINT "OfferStatusHistory_changedByUserId_fkey" FOREIGN KEY ("changedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VerificationRecord" ADD CONSTRAINT "VerificationRecord_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "Offer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VerificationRecord" ADD CONSTRAINT "VerificationRecord_reviewerUserId_fkey" FOREIGN KEY ("reviewerUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VerificationRecord" ADD CONSTRAINT "VerificationRecord_reviewerMemberId_fkey" FOREIGN KEY ("reviewerMemberId") REFERENCES "OrganizationMember"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DuplicateFlag" ADD CONSTRAINT "DuplicateFlag_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "Offer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DuplicateFlag" ADD CONSTRAINT "DuplicateFlag_matchedOfferId_fkey" FOREIGN KEY ("matchedOfferId") REFERENCES "Offer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DuplicateFlag" ADD CONSTRAINT "DuplicateFlag_resolvedByUserId_fkey" FOREIGN KEY ("resolvedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConsentGrant" ADD CONSTRAINT "ConsentGrant_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConsentGrant" ADD CONSTRAINT "ConsentGrant_granteeOrganizationId_fkey" FOREIGN KEY ("granteeOrganizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConsentGrant" ADD CONSTRAINT "ConsentGrant_specificOfferId_fkey" FOREIGN KEY ("specificOfferId") REFERENCES "Offer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConsentAccessLog" ADD CONSTRAINT "ConsentAccessLog_consentGrantId_fkey" FOREIGN KEY ("consentGrantId") REFERENCES "ConsentGrant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConsentAccessLog" ADD CONSTRAINT "ConsentAccessLog_accessingUserId_fkey" FOREIGN KEY ("accessingUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConsentAccessLog" ADD CONSTRAINT "ConsentAccessLog_accessingMemberId_fkey" FOREIGN KEY ("accessingMemberId") REFERENCES "OrganizationMember"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConsentAccessLog" ADD CONSTRAINT "ConsentAccessLog_accessingOrganizationId_fkey" FOREIGN KEY ("accessingOrganizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConsentAccessLog" ADD CONSTRAINT "ConsentAccessLog_accessedCandidateId_fkey" FOREIGN KEY ("accessedCandidateId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConsentAccessLog" ADD CONSTRAINT "ConsentAccessLog_accessedOfferId_fkey" FOREIGN KEY ("accessedOfferId") REFERENCES "Offer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FraudReport" ADD CONSTRAINT "FraudReport_reporterUserId_fkey" FOREIGN KEY ("reporterUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FraudReport" ADD CONSTRAINT "FraudReport_targetOrganizationId_fkey" FOREIGN KEY ("targetOrganizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FraudReport" ADD CONSTRAINT "FraudReport_targetUserId_fkey" FOREIGN KEY ("targetUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FraudReport" ADD CONSTRAINT "FraudReport_targetOfferId_fkey" FOREIGN KEY ("targetOfferId") REFERENCES "Offer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FraudEvidence" ADD CONSTRAINT "FraudEvidence_fraudReportId_fkey" FOREIGN KEY ("fraudReportId") REFERENCES "FraudReport"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FraudEvidence" ADD CONSTRAINT "FraudEvidence_uploadedByUserId_fkey" FOREIGN KEY ("uploadedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FraudInvestigation" ADD CONSTRAINT "FraudInvestigation_fraudReportId_fkey" FOREIGN KEY ("fraudReportId") REFERENCES "FraudReport"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FraudInvestigation" ADD CONSTRAINT "FraudInvestigation_investigatorAdminId_fkey" FOREIGN KEY ("investigatorAdminId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BlacklistDecision" ADD CONSTRAINT "BlacklistDecision_fraudInvestigationId_fkey" FOREIGN KEY ("fraudInvestigationId") REFERENCES "FraudInvestigation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BlacklistDecision" ADD CONSTRAINT "BlacklistDecision_decidedByAdminId_fkey" FOREIGN KEY ("decidedByAdminId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FraudAppeal" ADD CONSTRAINT "FraudAppeal_blacklistDecisionId_fkey" FOREIGN KEY ("blacklistDecisionId") REFERENCES "BlacklistDecision"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FraudAppeal" ADD CONSTRAINT "FraudAppeal_submittedByUserId_fkey" FOREIGN KEY ("submittedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FraudAppeal" ADD CONSTRAINT "FraudAppeal_reviewedByAdminId_fkey" FOREIGN KEY ("reviewedByAdminId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
