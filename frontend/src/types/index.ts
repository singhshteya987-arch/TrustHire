import { ReactNode } from 'react';

/**
 * Platform User Roles: 4 Roles
 */
export type UserRole = 'CANDIDATE' | 'HR' | 'COMPANY' | 'ADMIN' | 'PLATFORM_ADMIN';

/**
 * Offer Lifecycle Statuses
 */
export type OfferStatus =
  | 'OFFERED'
  | 'ACCEPTED'
  | 'DECLINED'
  | 'WITHDRAWN'
  | 'JOINED';

/**
 * Offer Verification Statuses
 */
export type VerificationStatus =
  | 'PENDING_VERIFICATION'
  | 'VERIFIED'
  | 'REJECTED'
  | 'EXPIRED';

/**
 * Organization Verification Statuses
 */
export type OrgVerificationStatus =
  | 'PENDING'
  | 'VERIFIED'
  | 'REJECTED'
  | 'SUSPENDED'
  | 'BLACKLISTED';

/**
 * Candidate Consent Scopes
 */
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

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  organizationId?: string;
  organizationName?: string;
  jobTitle?: string;
  orgVerificationStatus?: OrgVerificationStatus;
}

export interface OfferItem {
  id: string;
  offerCode: string;
  sourceType: 'HR_ISSUED' | 'CANDIDATE_UPLOADED';
  candidateId?: string;
  candidateEmail: string;
  candidateName?: string;
  organizationId?: string;
  companyName: string;
  roleTitle: string;
  employmentType: 'FULL_TIME' | 'INTERNSHIP' | 'CONTRACT';
  location: string;
  currency: string;
  fixedCompensation: number;
  variableCompensation: number;
  totalCtc: number;
  offerStatus: OfferStatus;
  verificationStatus: VerificationStatus;
  documentHash: string;
  documentFilename?: string;
  documentSize?: number;
  issuedAt: string;
  createdAt?: string;
  joiningDate?: string;
  verifiedBy?: string;
  verifiedAt?: string;
  verificationNotes?: string;
}

export interface ConsentItem {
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

export interface ConsentAccessLogItem {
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

export interface OrganizationItem {
  id: string;
  legalEntityName: string;
  tradeName: string;
  registrationNumber: string;
  primaryEmailDomain: string;
  corporateWebsiteUrl?: string;
  verificationStatus: OrgVerificationStatus;
  rejectionReason?: string;
  createdAt: string;
}

export interface FraudReportItem {
  id: string;
  reporterUserId: string;
  reporterEmail: string;
  targetType: 'ORGANIZATION' | 'HR_PROFESSIONAL' | 'CANDIDATE';
  targetEntityName: string;
  targetEntityIdentifier: string;
  targetOfferId?: string;
  category: string;
  description: string;
  status: FraudStatus;
  investigationNotes?: string;
  accusedResponse?: string;
  evidenceFiles?: { filename: string; fileHash: string; uploadedAt: string }[];
  createdAt: string;
}

export interface BlacklistRecord {
  id: string;
  fraudReportId: string;
  targetType: 'ORGANIZATION' | 'HR_PROFESSIONAL' | 'CANDIDATE';
  targetIdentifier: string;
  targetName: string;
  action: BlacklistAction;
  reasonSummary: string;
  effectiveAt: string;
}

export interface AuditLogItem {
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

export interface NavItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string | number;
  roles?: UserRole[];
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastMessage {
  id: string;
  type: ToastType;
  title: string;
  description?: string;
  duration?: number;
}

export interface BaseDialogProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children?: ReactNode;
}
