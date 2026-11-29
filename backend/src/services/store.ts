import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import {
  User,
  Organization,
  Offer,
  ConsentGrant,
  ConsentAccessLog,
  FraudReport,
  BlacklistDecision,
  FraudAppeal,
  AuditLog,
  Notification,
  DuplicateFlag,
} from '../types';

class MemoryStore {
  private users: Map<string, User> = new Map();
  private organizations: Map<string, Organization> = new Map();
  private offers: Map<string, Offer> = new Map();
  private duplicateFlags: Map<string, DuplicateFlag> = new Map();
  private consentGrants: Map<string, ConsentGrant> = new Map();
  private consentAccessLogs: ConsentAccessLog[] = [];
  private fraudReports: Map<string, FraudReport> = new Map();
  private blacklistDecisions: Map<string, BlacklistDecision> = new Map();
  private fraudAppeals: Map<string, FraudAppeal> = new Map();
  private auditLogs: AuditLog[] = [];
  private notifications: Notification[] = [];

  constructor() {
    this.seedInitialData();
  }

  private seedInitialData() {
    const salt = bcrypt.genSaltSync(10);
    const defaultPasswordHash = bcrypt.hashSync('Password123!', salt);
    const now = new Date().toISOString();

    // 1. Seed Organization: Acme Technologies Ltd.
    const orgId = 'org-acme-101';
    const acmeOrg: Organization = {
      id: orgId,
      legalEntityName: 'Acme Technologies Private Limited',
      tradeName: 'Acme Technologies',
      registrationNumber: 'U72200MH2020PTC123456',
      primaryEmailDomain: 'acme.com',
      corporateWebsiteUrl: 'https://acme.com',
      verificationStatus: 'VERIFIED',
      verificationDocPath: 'org-docs/acme-incorporation.pdf',
      verifiedAt: now,
      verifiedByAdminId: 'user-admin-1',
      createdAt: now,
      updatedAt: now,
    };
    this.organizations.set(orgId, acmeOrg);

    // Seed Unverified Organization: Globex Corp
    const globexOrgId = 'org-globex-102';
    const globexOrg: Organization = {
      id: globexOrgId,
      legalEntityName: 'Globex Logistics Global Inc',
      tradeName: 'Globex Corp',
      registrationNumber: 'U63000KA2022PTC654321',
      primaryEmailDomain: 'globex.io',
      corporateWebsiteUrl: 'https://globex.io',
      verificationStatus: 'PENDING',
      verificationDocPath: 'org-docs/globex-filing.pdf',
      createdAt: now,
      updatedAt: now,
    };
    this.organizations.set(globexOrgId, globexOrg);

    // 2. Seed Users
    // Admin
    const adminUser: User = {
      id: 'user-admin-1',
      email: 'admin@trusthire.io',
      passwordHash: defaultPasswordHash,
      fullName: 'System Administrator',
      role: 'ADMIN',
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    this.users.set(adminUser.id, adminUser);

    // Company Admin
    const companyUser: User = {
      id: 'user-company-1',
      email: 'company@acme.com',
      passwordHash: defaultPasswordHash,
      fullName: 'Acme Corporate Representative',
      role: 'COMPANY',
      organizationId: orgId,
      organizationName: acmeOrg.tradeName,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    this.users.set(companyUser.id, companyUser);

    // HR Professional
    const hrUser: User = {
      id: 'user-hr-1',
      email: 'hr@acme.com',
      passwordHash: defaultPasswordHash,
      fullName: 'Sarah Jenkins',
      role: 'HR',
      organizationId: orgId,
      organizationName: acmeOrg.tradeName,
      jobTitle: 'Lead Technical Recruiter',
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    this.users.set(hrUser.id, hrUser);

    // Candidate
    const candidateUser: User = {
      id: 'user-candidate-1',
      email: 'candidate@trusthire.io',
      passwordHash: defaultPasswordHash,
      fullName: 'Alex Morgan',
      role: 'CANDIDATE',
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    this.users.set(candidateUser.id, candidateUser);

    // 3. Seed Offers
    // Offer 1: Verified Official Offer issued by Acme to Alex
    const offer1Id = 'offer-101';
    const hash1 = crypto.createHash('sha256').update('OFFER_CONTENT_ACME_ALEX_2026').digest('hex');
    const offer1: Offer = {
      id: offer1Id,
      offerCode: 'TH-2026-8F4A2C',
      sourceType: 'HR_ISSUED',
      candidateId: candidateUser.id,
      candidateEmail: candidateUser.email,
      candidateName: candidateUser.fullName,
      organizationId: orgId,
      companyName: acmeOrg.tradeName,
      issuingMemberId: hrUser.id,
      roleTitle: 'Software Development Engineer',
      employmentType: 'FULL_TIME',
      location: 'Bangalore, India (Hybrid)',
      currency: 'INR',
      fixedCompensation: 1600000,
      variableCompensation: 200000,
      totalCtc: 1800000,
      compensationBreakdown: {
        basic: 800000,
        hra: 400000,
        allowances: 400000,
        bonus: 200000,
        stockOptions: '1000 RSUs vested over 4 years',
        benefits: 'Health Insurance, Gym Allowance, Learning Stipend',
      },
      offerStatus: 'ACCEPTED',
      verificationStatus: 'VERIFIED',
      documentHash: hash1,
      documentFilename: 'Acme_Official_Offer_AlexMorgan.pdf',
      documentSize: 245000,
      issuedAt: '2026-02-15T10:00:00Z',
      joiningDate: '2026-07-01T09:00:00Z',
      verifiedBy: hrUser.fullName,
      verifiedAt: '2026-02-15T10:00:00Z',
      createdAt: '2026-02-15T10:00:00Z',
      updatedAt: '2026-02-18T14:30:00Z',
    };
    this.offers.set(offer1Id, offer1);

    // Offer 2: Candidate uploaded offer pending verification
    const offer2Id = 'offer-102';
    const hash2 = crypto.createHash('sha256').update('OFFER_CONTENT_APEX_ALEX_2026').digest('hex');
    const offer2: Offer = {
      id: offer2Id,
      offerCode: 'TH-2026-3B8F20',
      sourceType: 'CANDIDATE_UPLOADED',
      candidateId: candidateUser.id,
      candidateEmail: candidateUser.email,
      candidateName: candidateUser.fullName,
      organizationId: undefined, // External company
      companyName: 'Apex Cloud Systems',
      roleTitle: 'Cloud Solutions Associate',
      employmentType: 'FULL_TIME',
      location: 'Hyderabad, India',
      currency: 'INR',
      fixedCompensation: 1200000,
      variableCompensation: 100000,
      totalCtc: 1300000,
      offerStatus: 'OFFERED',
      verificationStatus: 'PENDING_VERIFICATION',
      documentHash: hash2,
      documentFilename: 'Apex_Offer_Letter_Alex.pdf',
      documentSize: 184000,
      issuedAt: '2026-02-20T11:00:00Z',
      createdAt: '2026-02-22T08:00:00Z',
      updatedAt: '2026-02-22T08:00:00Z',
    };
    this.offers.set(offer2Id, offer2);

    // Offer 3 & 4 for Salary Transparency Aggregations (k >= 3)
    const offer3Id = 'offer-103';
    this.offers.set(offer3Id, {
      id: offer3Id,
      offerCode: 'TH-2026-5C9A11',
      sourceType: 'HR_ISSUED',
      candidateEmail: 'candidate2@domain.com',
      organizationId: orgId,
      companyName: acmeOrg.tradeName,
      roleTitle: 'Software Development Engineer',
      employmentType: 'FULL_TIME',
      location: 'Bangalore, India',
      currency: 'INR',
      fixedCompensation: 1550000,
      variableCompensation: 150000,
      totalCtc: 1700000,
      offerStatus: 'JOINED',
      verificationStatus: 'VERIFIED',
      documentHash: 'hash-3',
      issuedAt: '2026-01-10T10:00:00Z',
      createdAt: '2026-01-10T10:00:00Z',
      updatedAt: '2026-01-10T10:00:00Z',
    });

    const offer4Id = 'offer-104';
    this.offers.set(offer4Id, {
      id: offer4Id,
      offerCode: 'TH-2026-7D8E22',
      sourceType: 'HR_ISSUED',
      candidateEmail: 'candidate3@domain.com',
      organizationId: orgId,
      companyName: acmeOrg.tradeName,
      roleTitle: 'Software Development Engineer',
      employmentType: 'FULL_TIME',
      location: 'Bangalore, India',
      currency: 'INR',
      fixedCompensation: 1700000,
      variableCompensation: 250000,
      totalCtc: 1950000,
      offerStatus: 'JOINED',
      verificationStatus: 'VERIFIED',
      documentHash: 'hash-4',
      issuedAt: '2026-01-15T10:00:00Z',
      createdAt: '2026-01-15T10:00:00Z',
      updatedAt: '2026-01-15T10:00:00Z',
    });

    // 4. Seed Consent Grant
    const consentId = 'consent-101';
    this.consentGrants.set(consentId, {
      id: consentId,
      candidateId: candidateUser.id,
      granteeOrganizationId: orgId,
      granteeOrganizationName: acmeOrg.tradeName,
      scopes: ['OFFER_EXISTENCE', 'OFFER_STATUS'],
      status: 'ACTIVE',
      purpose: 'Verification of competing offer claim for joining confirmation',
      grantedAt: now,
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    });

    // 5. Seed Fraud Report
    const fraudId = 'fraud-101';
    this.fraudReports.set(fraudId, {
      id: fraudId,
      reporterUserId: candidateUser.id,
      reporterEmail: candidateUser.email,
      targetType: 'ORGANIZATION',
      targetEntityName: 'Fake Recruiter Co.',
      targetEntityIdentifier: 'recruit@fakerecruiters.top',
      category: 'FAKE_OFFER_LETTER',
      description: 'Demanded 25,000 INR security deposit for dispatching offer letter.',
      evidenceFiles: [
        {
          filename: 'fake_email_demand.png',
          fileHash: 'sha256-evidence-sample-hash',
          uploadedAt: now,
        },
      ],
      status: 'UNDER_INVESTIGATION',
      investigationNotes: 'Admin requested bank transaction receipts.',
      createdAt: now,
      updatedAt: now,
    });

    // 6. Seed Notifications
    this.notifications.push({
      id: 'notif-1',
      userId: candidateUser.id,
      type: 'OFFER_VERIFIED',
      title: 'Offer Verified by Acme Technologies',
      message: 'Your offer for Software Development Engineer has been officially verified.',
      read: false,
      createdAt: now,
    });

    // 7. Seed Audit Log
    this.auditLogs.push({
      id: 'audit-1',
      actorUserId: adminUser.id,
      actorEmail: adminUser.email,
      actorRole: 'ADMIN',
      action: 'ORGANIZATION_VERIFIED',
      entityType: 'Organization',
      entityId: orgId,
      outcome: 'SUCCESS',
      metadata: { legalEntityName: acmeOrg.legalEntityName },
      timestamp: now,
    });
  }

  // --- User Operations ---
  public getUsers(): User[] {
    return Array.from(this.users.values());
  }

  public getUserById(id: string): User | undefined {
    return this.users.get(id);
  }

  public getUserByEmail(email: string): User | undefined {
    const lower = email.toLowerCase().trim();
    for (const u of this.users.values()) {
      if (u.email.toLowerCase() === lower) return u;
    }
    return undefined;
  }

  public createUser(user: User): User {
    this.users.set(user.id, user);
    return user;
  }

  public updateUser(id: string, updates: Partial<User>): User | undefined {
    const existing = this.users.get(id);
    if (!existing) return undefined;
    const updated = { ...existing, ...updates, updatedAt: new Date().toISOString() };
    this.users.set(id, updated);
    return updated;
  }

  // --- Organization Operations ---
  public getOrganizations(): Organization[] {
    return Array.from(this.organizations.values());
  }

  public getOrganizationById(id: string): Organization | undefined {
    return this.organizations.get(id);
  }

  public createOrganization(org: Organization): Organization {
    this.organizations.set(org.id, org);
    return org;
  }

  public updateOrganization(id: string, updates: Partial<Organization>): Organization | undefined {
    const existing = this.organizations.get(id);
    if (!existing) return undefined;
    const updated = { ...existing, ...updates, updatedAt: new Date().toISOString() };
    this.organizations.set(id, updated);
    return updated;
  }

  // --- Offer Operations ---
  public getOffers(): Offer[] {
    return Array.from(this.offers.values());
  }

  public getOfferById(id: string): Offer | undefined {
    return this.offers.get(id);
  }

  public getOfferByCode(code: string): Offer | undefined {
    const normalized = code.toUpperCase().trim();
    for (const o of this.offers.values()) {
      if (o.offerCode.toUpperCase() === normalized) return o;
    }
    return undefined;
  }

  public createOffer(offer: Offer): Offer {
    this.offers.set(offer.id, offer);
    return offer;
  }

  public updateOffer(id: string, updates: Partial<Offer>): Offer | undefined {
    const existing = this.offers.get(id);
    if (!existing) return undefined;
    const updated = { ...existing, ...updates, updatedAt: new Date().toISOString() };
    this.offers.set(id, updated);
    return updated;
  }

  // --- Duplicate Detection ---
  public detectDuplicates(newOffer: Partial<Offer>): DuplicateFlag[] {
    const matches: DuplicateFlag[] = [];
    for (const o of this.offers.values()) {
      if (newOffer.id && o.id === newOffer.id) continue;

      // 1. Exact SHA-256 hash match
      if (newOffer.documentHash && o.documentHash === newOffer.documentHash) {
        const flag: DuplicateFlag = {
          id: `dup-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          offerId: newOffer.id || 'pending',
          matchedOfferId: o.id,
          matchType: 'EXACT_HASH',
          similarityScore: 1.0,
          status: 'OPEN',
          notes: `Identical SHA-256 document hash detected (matches offer ${o.offerCode}).`,
          createdAt: new Date().toISOString(),
        };
        this.duplicateFlags.set(flag.id, flag);
        matches.push(flag);
      }
      // 2. Metadata Overlap (Same candidate email + company + role)
      else if (
        newOffer.candidateEmail &&
        o.candidateEmail.toLowerCase() === newOffer.candidateEmail.toLowerCase() &&
        newOffer.companyName &&
        o.companyName.toLowerCase() === newOffer.companyName.toLowerCase() &&
        newOffer.roleTitle &&
        o.roleTitle.toLowerCase() === newOffer.roleTitle.toLowerCase()
      ) {
        const flag: DuplicateFlag = {
          id: `dup-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          offerId: newOffer.id || 'pending',
          matchedOfferId: o.id,
          matchType: 'CONTENT_METADATA_OVERLAP',
          similarityScore: 0.85,
          status: 'OPEN',
          notes: `Overlapping candidate email, employer, and role title (matches offer ${o.offerCode}).`,
          createdAt: new Date().toISOString(),
        };
        this.duplicateFlags.set(flag.id, flag);
        matches.push(flag);
      }
    }
    return matches;
  }

  public getDuplicateFlags(): DuplicateFlag[] {
    return Array.from(this.duplicateFlags.values());
  }

  // --- Consent Operations ---
  public getConsentGrants(): ConsentGrant[] {
    return Array.from(this.consentGrants.values());
  }

  public getConsentGrantById(id: string): ConsentGrant | undefined {
    return this.consentGrants.get(id);
  }

  public createConsentGrant(grant: ConsentGrant): ConsentGrant {
    this.consentGrants.set(grant.id, grant);
    return grant;
  }

  public updateConsentGrant(id: string, updates: Partial<ConsentGrant>): ConsentGrant | undefined {
    const existing = this.consentGrants.get(id);
    if (!existing) return undefined;
    const updated = { ...existing, ...updates };
    this.consentGrants.set(id, updated);
    return updated;
  }

  public logConsentAccess(log: ConsentAccessLog) {
    this.consentAccessLogs.push(log);
  }

  public getConsentAccessLogs(): ConsentAccessLog[] {
    return [...this.consentAccessLogs];
  }

  // --- Fraud & Blacklist Operations ---
  public getFraudReports(): FraudReport[] {
    return Array.from(this.fraudReports.values());
  }

  public getFraudReportById(id: string): FraudReport | undefined {
    return this.fraudReports.get(id);
  }

  public createFraudReport(report: FraudReport): FraudReport {
    this.fraudReports.set(report.id, report);
    return report;
  }

  public updateFraudReport(id: string, updates: Partial<FraudReport>): FraudReport | undefined {
    const existing = this.fraudReports.get(id);
    if (!existing) return undefined;
    const updated = { ...existing, ...updates, updatedAt: new Date().toISOString() };
    this.fraudReports.set(id, updated);
    return updated;
  }

  public getBlacklistDecisions(): BlacklistDecision[] {
    return Array.from(this.blacklistDecisions.values());
  }

  public createBlacklistDecision(decision: BlacklistDecision): BlacklistDecision {
    this.blacklistDecisions.set(decision.id, decision);
    return decision;
  }

  public getFraudAppeals(): FraudAppeal[] {
    return Array.from(this.fraudAppeals.values());
  }

  public createFraudAppeal(appeal: FraudAppeal): FraudAppeal {
    this.fraudAppeals.set(appeal.id, appeal);
    return appeal;
  }

  public updateFraudAppeal(id: string, updates: Partial<FraudAppeal>): FraudAppeal | undefined {
    const existing = this.fraudAppeals.get(id);
    if (!existing) return undefined;
    const updated = { ...existing, ...updates, updatedAt: new Date().toISOString() };
    this.fraudAppeals.set(id, updated);
    return updated;
  }

  // --- Audit Logs ---
  public createAuditLog(log: Omit<AuditLog, 'id' | 'timestamp'>): AuditLog {
    const record: AuditLog = {
      id: `audit-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      timestamp: new Date().toISOString(),
      ...log,
    };
    this.auditLogs.unshift(record);
    return record;
  }

  public getAuditLogs(): AuditLog[] {
    return [...this.auditLogs];
  }

  // --- Notifications ---
  public getNotifications(userId: string): Notification[] {
    return this.notifications.filter((n) => n.userId === userId);
  }

  public createNotification(notif: Omit<Notification, 'id' | 'createdAt' | 'read'>): Notification {
    const record: Notification = {
      id: `notif-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      createdAt: new Date().toISOString(),
      read: false,
      ...notif,
    };
    this.notifications.unshift(record);
    return record;
  }

  public markNotificationRead(id: string) {
    const notif = this.notifications.find((n) => n.id === id);
    if (notif) notif.read = true;
  }
}

export const store = new MemoryStore();
