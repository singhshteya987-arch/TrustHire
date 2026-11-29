export type UserRole = 'CANDIDATE' | 'HR' | 'COMPANY' | 'PLATFORM_ADMIN' | 'ADMIN';

export type OfferStatus =
  | 'OFFERED'
  | 'ACCEPTED'
  | 'DECLINED'
  | 'WITHDRAWN'
  | 'JOINED';

export type VerificationStatus =
  | 'PENDING_VERIFICATION'
  | 'VERIFIED'
  | 'REJECTED'
  | 'EXPIRED';

export type OrgVerificationStatus =
  | 'PENDING'
  | 'VERIFIED'
  | 'REJECTED'
  | 'SUSPENDED'
  | 'BLACKLISTED';

export type ConsentScope =
  | 'OFFER_EXISTENCE'
  | 'OFFER_STATUS'
  | 'COMPENSATION_DETAILS'
  | 'DOCUMENT_VIEW';

export type ConsentStatus = 'ACTIVE' | 'REVOKED' | 'EXPIRED';

export type FraudStatus =
  | 'SUBMITTED'
  | 'UNDER_INVESTIGATION'
  | 'AWAITING_RESPONSE'
  | 'DISMISSED'
  | 'WARNING_ISSUED'
  | 'ADJUDICATED_FRAUD';

export type BlacklistAction =
  | 'DISMISSED'
  | 'FORMAL_WARNING'
  | 'TEMPORARY_SUSPENSION'
  | 'PERMANENT_BLACKLIST';

export type BlacklistStatus = 'NONE' | 'SUSPENDED' | 'BLACKLISTED';

export interface User {
  id: string;
  email: string;
  passwordHash: string;
  fullName: string;
  role: UserRole;
  organizationId?: string; // For HR or COMPANY roles
  organizationName?: string;
  jobTitle?: string;
  isActive: boolean;
  blacklistStatus?: BlacklistStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Organization {
  id: string;
  legalEntityName: string;
  tradeName: string;
  registrationNumber: string; // CIN / EIN
  primaryEmailDomain: string;
  corporateWebsiteUrl?: string;
  verificationStatus: OrgVerificationStatus;
  verificationDocPath?: string;
  verifiedAt?: string;
  verifiedByAdminId?: string;
  rejectionReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CompensationBreakdown {
  basic?: number;
  hra?: number;
  allowances?: number;
  bonus?: number;
  stockOptions?: string;
  benefits?: string;
}

export interface Offer {
  id: string;
  offerCode: string; // TH-2026-XXXXXX
  sourceType: 'HR_ISSUED' | 'CANDIDATE_UPLOADED';
  candidateId?: string;
  candidateEmail: string;
  candidateName?: string;
  organizationId?: string;
  companyName: string;
  issuingMemberId?: string;
  roleTitle: string;
  employmentType: 'FULL_TIME' | 'INTERNSHIP' | 'CONTRACT';
  location: string;
  currency: string;
  fixedCompensation: number;
  variableCompensation: number;
  totalCtc: number;
  compensationBreakdown?: CompensationBreakdown;
  offerStatus: OfferStatus;
  verificationStatus: VerificationStatus;
  documentHash: string; // SHA-256
  documentFilename?: string;
  documentSize?: number;
  issuedAt: string;
  expiresAt?: string;
  joiningDate?: string;
  verificationNotes?: string;
  verifiedBy?: string;
  verifiedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DuplicateFlag {
  id: string;
  offerId: string;
  matchedOfferId: string;
  matchType: 'EXACT_HASH' | 'CONTENT_METADATA_OVERLAP';
  similarityScore: number;
  status: 'OPEN' | 'RESOLVED_BENIGN' | 'RESOLVED_DUPLICATE';
  notes?: string;
  createdAt: string;
}

export interface ConsentGrant {
  id: string;
  candidateId: string;
  granteeOrganizationId: string;
  granteeOrganizationName: string;
  scopes: ConsentScope[];
  status: ConsentStatus;
  purpose: string;
  grantedAt: string;
  expiresAt: string;
  revokedAt?: string;
}

export interface ConsentAccessLog {
  id: string;
  consentGrantId: string;
  accessingUserId: string;
  accessingUserName: string;
  accessingOrganizationId: string;
  accessedCandidateEmail: string;
  scopeUsed: ConsentScope;
  fieldsAccessed: string[];
  accessedAt: string;
}

export interface FraudReport {
  id: string;
  reporterUserId: string;
  reporterEmail: string;
  targetType: 'ORGANIZATION' | 'HR_PROFESSIONAL' | 'CANDIDATE';
  targetEntityName: string;
  targetEntityIdentifier: string; // Email or CIN or Domain
  targetOfferId?: string;
  category: string;
  description: string;
  evidenceFiles: { filename: string; fileHash: string; uploadedAt: string }[];
  status: FraudStatus;
  investigationNotes?: string;
  accusedResponse?: string;
  decision?: BlacklistDecision;
  createdAt: string;
  updatedAt: string;
}

export interface BlacklistDecision {
  id: string;
  fraudReportId: string;
  targetType: 'ORGANIZATION' | 'HR_PROFESSIONAL' | 'CANDIDATE';
  targetIdentifier: string;
  targetName: string;
  action: BlacklistAction;
  reasonSummary: string;
  decidedByAdminId: string;
  effectiveAt: string;
  appealed?: boolean;
}

export interface FraudAppeal {
  id: string;
  blacklistDecisionId: string;
  submittedByUserId: string;
  explanation: string;
  status: 'SUBMITTED' | 'UNDER_REVIEW' | 'UPHELD' | 'REJECTED';
  reviewNotes?: string;
  reviewedByAdminId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLog {
  id: string;
  actorUserId?: string;
  actorEmail?: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  outcome: 'SUCCESS' | 'DENIED' | 'FAILURE';
  metadata?: Record<string, unknown>;
  timestamp: string;
}

export interface Notification {
  id: string;
  userId: string;
  type: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}
