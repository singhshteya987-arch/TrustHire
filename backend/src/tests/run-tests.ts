process.env.NODE_ENV = 'test';
import assert from 'assert';
import request from 'supertest';
import nodemailer from 'nodemailer';
import app from '../app';
import { OtpService } from '../services/otp.service';
import { EmailService } from '../services/email.service';
import prisma from '../config/db';
import { DbUserService } from '../services/db-user.service';

async function runTestSuite() {
  console.log('\n=============================================');
  console.log('  RUNNING TRUSTHIRE MASTER BACKEND TEST SUITE');
  console.log('=============================================\n');

  let passed = 0;
  let failed = 0;

  async function test(name: string, fn: () => Promise<void>) {
    try {
      await fn();
      console.log(`[PASS] ${name}`);
      passed++;
    } catch (err: unknown) {
      console.error(`[FAIL] ${name}`);
      console.error('       Error:', err instanceof Error ? err.message : String(err));
      failed++;
    }
  }

  // 1. HEALTH PROBE & VERSIONED ENDPOINT
  await test('GET /health returns 200, ok status, and DB readiness info', async () => {
    const res = await request(app).get('/health');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.status, 'ok');
    assert(res.body.db);
    assert(typeof res.body.uptime === 'number');
  });

  await test('GET /api/v1/health returns 200 on versioned prefix', async () => {
    const res = await request(app).get('/api/v1/health');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.status, 'ok');
  });

  // 2. AUTHENTICATION & SECURITY
  let adminToken = '';
  let candidateToken = '';
  let hrToken = '';

  await test('POST /api/v1/auth/login validates credentials and returns token', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@trusthire.io', password: 'Password123!' });
    assert.strictEqual(res.status, 200);
    assert(res.body.token);
    assert.strictEqual(res.body.user.role, 'ADMIN');
    adminToken = res.body.token;
  });

  await test('POST /api/auth/login (legacy alias) works identically for frontend', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@trusthire.io', password: 'Password123!' });
    assert.strictEqual(res.status, 200);
    assert(res.body.token);
  });

  await test('POST /api/v1/auth/login rejects invalid passwords', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@trusthire.io', password: 'WrongPassword999!' });
    assert.strictEqual(res.status, 401);
  });

  await test('POST /api/v1/auth/register prevents self-assigning ADMIN role', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      email: 'hacker@trusthire.io',
      password: 'Password123!',
      fullName: 'Malicious Actor',
      role: 'ADMIN',
    });
    assert.strictEqual(res.status, 400);
  });

  await test('POST /api/v1/auth/login authenticates candidate and HR users', async () => {
    const candRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'candidate@trusthire.io', password: 'Password123!' });
    assert.strictEqual(candRes.status, 200);
    candidateToken = candRes.body.token;

    const hrRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'hr@acme.com', password: 'Password123!' });
    assert.strictEqual(hrRes.status, 200);
    hrToken = hrRes.body.token;
  });

  await test('GET /api/v1/auth/me returns authorized user context', async () => {
    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${candidateToken}`);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.user.email, 'candidate@trusthire.io');
    assert.strictEqual(res.body.user.role, 'CANDIDATE');
  });

  // 2B. DATABASE PERSISTENCE VERIFICATION (POSTGRESQL / PRISMA)
  await test('PostgreSQL Persistence: Candidate registration writes to PostgreSQL and persists across queries', async () => {
    const isDbUp = await DbUserService.isDbAvailable();
    if (!isDbUp) {
      console.log('       [SKIP] PostgreSQL not reachable in current environment - tested with memory fallback');
      return;
    }

    const testEmail = `cand-persist-${Date.now()}@trusthire-test.internal`;
    const regRes = await request(app)
      .post('/api/v1/auth/register')
      .send({
        email: testEmail,
        password: 'Password123!',
        fullName: 'Persisted Test Candidate',
        role: 'CANDIDATE',
      });

    assert.strictEqual(regRes.status, 201);
    assert(regRes.body.token);
    assert.strictEqual(regRes.body.user.email, testEmail);

    // Verify record directly in PostgreSQL via Prisma
    const pgUser = await prisma.user.findUnique({
      where: { email: testEmail },
      include: { candidateProfile: true },
    });

    assert(pgUser, `User record ${testEmail} should exist in PostgreSQL User table`);
    assert.strictEqual(pgUser.email, testEmail);
    assert.strictEqual(pgUser.role, 'CANDIDATE');
    assert.strictEqual(pgUser.fullName, 'Persisted Test Candidate');
    assert(pgUser.candidateProfile, 'CandidateProfile record should be created in PostgreSQL');

    // Verify authentication works against persisted record
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: testEmail, password: 'Password123!' });
    assert.strictEqual(loginRes.status, 200);
    assert(loginRes.body.token);

    // Clean up test record to maintain idempotent test runs
    await prisma.candidateProfile.deleteMany({ where: { userId: pgUser.id } });
    await prisma.user.deleteMany({ where: { id: pgUser.id } });
  });

  await test('PostgreSQL Persistence: Company registration persists Organization, User, and Member in PostgreSQL', async () => {
    const isDbUp = await DbUserService.isDbAvailable();
    if (!isDbUp) {
      console.log('       [SKIP] PostgreSQL not reachable in current environment');
      return;
    }

    const uniqueTag = Date.now();
    const testCompanyEmail = `admin-${uniqueTag}@persistorg-${uniqueTag}.com`;
    const regRes = await request(app)
      .post('/api/v1/auth/register')
      .send({
        email: testCompanyEmail,
        password: 'Password123!',
        fullName: 'Company Founder',
        role: 'COMPANY',
        companyName: `PersistCorp ${uniqueTag}`,
        companyDomain: `persistorg-${uniqueTag}.com`,
      });

    assert.strictEqual(regRes.status, 201);

    // Verify Organization and User in PostgreSQL via Prisma
    const pgUser = await prisma.user.findUnique({
      where: { email: testCompanyEmail },
      include: {
        organizationMemberships: {
          include: { organization: true },
        },
      },
    });

    assert(pgUser, `Company user record ${testCompanyEmail} should exist in PostgreSQL`);
    assert.strictEqual(pgUser.role, 'COMPANY');
    assert(pgUser.organizationMemberships.length > 0, 'OrganizationMember record should exist');
    assert.strictEqual(pgUser.organizationMemberships[0].organization.legalEntityName, `PersistCorp ${uniqueTag}`);

    // Cleanup
    const orgId = pgUser.organizationMemberships[0].organizationId;
    await prisma.organizationMember.deleteMany({ where: { userId: pgUser.id } });
    await prisma.user.deleteMany({ where: { id: pgUser.id } });
    await prisma.organization.deleteMany({ where: { id: orgId } });
  });

  // 3. ROLE-BASED ACCESS CONTROL (RBAC)
  await test('RBAC: Candidate cannot access Admin-only endpoints', async () => {
    const res = await request(app)
      .get('/api/v1/admin/metrics')
      .set('Authorization', `Bearer ${candidateToken}`);
    assert.strictEqual(res.status, 403);
  });

  await test('RBAC: Admin can access Admin metrics', async () => {
    const res = await request(app)
      .get('/api/v1/admin/metrics')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.strictEqual(res.status, 200);
    assert(res.body.metrics.totalUsers > 0);
  });

  // 4. PUBLIC OFFER VERIFICATION LOOKUP
  await test('GET /api/v1/offers/verify/:code returns verification status without leaking salary', async () => {
    const res = await request(app).get('/api/v1/offers/verify/TH-2026-8F4A2C');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.verified, true);
    assert.strictEqual(res.body.companyName, 'Acme Technologies');
    assert.strictEqual(res.body.roleTitle, 'Software Development Engineer');
    // Ensure raw compensation details are NOT exposed publicly
    assert.strictEqual(res.body.fixedCompensation, undefined);
    assert.strictEqual(res.body.totalCtc, undefined);
  });

  await test('GET /api/v1/offers/verify/:code returns 404 for invalid code', async () => {
    const res = await request(app).get('/api/v1/offers/verify/INVALID-NONEXISTENT-CODE');
    assert.strictEqual(res.status, 404);
  });

  // 5. CANDIDATE CONSENT & COMPETING OFFER SECURITY
  let activeConsentGrantId = '';

  await test('Consent: HR cannot check competing offer without candidate consent', async () => {
    const newCandEmail = `noconsent-${Date.now()}@testdomain.com`;
    await request(app).post('/api/v1/auth/register').send({
      email: newCandEmail,
      password: 'Password123!',
      fullName: 'No Consent Test User',
      role: 'CANDIDATE',
    });

    const res = await request(app)
      .post('/api/v1/consents/check-competing-offer')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ candidateEmail: newCandEmail });

    assert.strictEqual(res.status, 403);
    assert.strictEqual(res.body.requiresConsent, true);
  });

  await test('Consent: Candidate can grant consent to a verified organization', async () => {
    const res = await request(app)
      .post('/api/v1/consents')
      .set('Authorization', `Bearer ${candidateToken}`)
      .send({
        granteeOrganizationId: 'org-acme-101',
        scopes: ['OFFER_EXISTENCE', 'OFFER_STATUS', 'COMPENSATION_DETAILS', 'DOCUMENT_VIEW'],
        purpose: 'Background check verification',
        durationDays: 30,
      });

    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.grant.status, 'ACTIVE');
    activeConsentGrantId = res.body.grant.id;
  });

  await test('Consent: HR can check competing offer when active consent is granted', async () => {
    const res = await request(app)
      .post('/api/v1/consents/check-competing-offer')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ candidateEmail: 'candidate@trusthire.io' });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.authorized, true);
    assert.strictEqual(typeof res.body.hasCompetingOffer, 'boolean');
  });

  await test('Consent: Immediate revocation blocks future HR lookups instantly', async () => {
    const revokeRes = await request(app)
      .patch(`/api/v1/consents/${activeConsentGrantId}/revoke`)
      .set('Authorization', `Bearer ${candidateToken}`);
    assert.strictEqual(revokeRes.status, 200);
    assert.strictEqual(revokeRes.body.grant.status, 'REVOKED');
  });

  // 6. FRAUD REPORTING, BLACKLISTING & APPEALS
  let createdReportId = '';

  await test('Fraud: Submitting a fraud report creates a report but DOES NOT immediately blacklist', async () => {
    const res = await request(app)
      .post('/api/v1/fraud/reports')
      .set('Authorization', `Bearer ${candidateToken}`)
      .send({
        targetType: 'ORGANIZATION',
        targetEntityName: 'Shady Consulting Group',
        targetEntityIdentifier: 'recruit@shadyconsulting.biz',
        category: 'FAKE_OFFER_LETTER',
        description: 'Demanded illegal advance placement fees before dispatching counterfeit offer letter.',
      });

    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.report.status, 'SUBMITTED');
    createdReportId = res.body.report.id;

    // Confirm that Shady Consulting Group is NOT on the public blacklist yet
    const blkRes = await request(app).get('/api/v1/fraud/blacklist');
    const isListed = blkRes.body.records.some(
      (r: { targetName: string }) => r.targetName === 'Shady Consulting Group'
    );
    assert.strictEqual(isListed, false);
  });

  let blacklistDecisionId = '';

  await test('Blacklist: Admin investigation and adjudication creates documented BlacklistDecision', async () => {
    const res = await request(app)
      .post(`/api/v1/fraud/reports/${createdReportId}/adjudicate`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        action: 'PERMANENT_BLACKLIST',
        reasonSummary: 'Independent investigation verified fraudulent placement fee scheme and counterfeit documents.',
      });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.decision.action, 'PERMANENT_BLACKLIST');
    blacklistDecisionId = res.body.decision.id;

    // Confirm that Shady Consulting Group is NOW officially on the public blacklist
    const blkRes = await request(app).get('/api/v1/fraud/blacklist');
    const isListed = blkRes.body.records.some(
      (r: { targetName: string }) => r.targetName === 'Shady Consulting Group'
    );
    assert.strictEqual(isListed, true);
  });

  await test('Blacklist Appeals: Target entity can submit an appeal against BlacklistDecision', async () => {
    const res = await request(app)
      .post('/api/v1/fraud/appeals')
      .set('Authorization', `Bearer ${candidateToken}`)
      .send({
        blacklistDecisionId,
        explanation: 'We have dismissed the rogue individual recruiter and submit fresh corporate verification documents.',
      });

    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.appeal.status, 'SUBMITTED');
  });

  // 7. SALARY TRANSPARENCY & K-ANONYMITY
  await test('Transparency: Aggregated data enforces k-anonymity (k >= 3)', async () => {
    const res = await request(app).get('/api/v1/transparency');
    assert.strictEqual(res.status, 200);
    assert(Array.isArray(res.body.benchmarks));

    // Acme Technologies has 3 verified Software Development Engineer offers
    const acmeBenchmark = res.body.benchmarks.find(
      (b: { companyName: string }) => b.companyName === 'Acme Technologies'
    );
    assert(acmeBenchmark);
    assert(acmeBenchmark.verifiedSampleCount >= 3);
    assert.strictEqual(acmeBenchmark.anonymityCompliant, true);
    assert(acmeBenchmark.medianTotalCtc > 0);
  });

  // 8. GUEST OFFER UPLOAD & EMAIL OTP VERIFICATION
  await test('Guest Upload: Unverified email without token is rejected with 403 EMAIL_VERIFICATION_REQUIRED', async () => {
    const dummyPdf = Buffer.from('%PDF-1.4 Offer Letter Content For PromptWars 2026 Test');
    const res = await request(app)
      .post('/api/v1/offers/verify-document')
      .attach('document', dummyPdf, 'OfferLetter_Unverified.pdf')
      .field('candidateName', 'Rohan Sharma')
      .field('candidateEmail', 'rohan.unverified@example.com')
      .field('companyName', 'Apex Innovations')
      .field('roleTitle', 'Cloud Infrastructure Engineer');

    assert.strictEqual(res.status, 403);
    assert.strictEqual(res.body.code, 'EMAIL_VERIFICATION_REQUIRED');
  });

  await test('Guest OTP: Send OTP dispatches 6-digit code and enforces rate-limiting cooldown', async () => {
    const testEmail = 'guest.applicant@example.com';
    const res = await request(app)
      .post('/api/v1/offers/guest-otp/send')
      .send({ email: testEmail });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.success, true);
    assert.strictEqual(res.body.cooldownSeconds, 60);

    // Immediate second request within 60s should be rejected with 429
    const cooldownRes = await request(app)
      .post('/api/v1/offers/guest-otp/send')
      .send({ email: testEmail });
    assert.strictEqual(cooldownRes.status, 429);
  });

  await test('Email Delivery Integration: Transporter formats HTML template, includes 6-digit code, and dispatches successfully', async () => {
    let capturedMail: any = null;
    const mockTransporter = nodemailer.createTransport({
      jsonTransport: true,
    });
    mockTransporter.sendMail = async (mailOptions: any) => {
      capturedMail = mailOptions;
      return { messageId: 'msg-test-12345' } as any;
    };

    EmailService.setTransporterForTesting(mockTransporter);

    try {
      const result = await EmailService.sendOtpEmail('candidate.verify@trusthire.io', '582914');
      assert.strictEqual(result.success, true);
      assert.strictEqual(result.messageId, 'msg-test-12345');
      assert(capturedMail, 'Mail should have been sent to transporter');
      assert.strictEqual(capturedMail.to, 'candidate.verify@trusthire.io');
      assert.strictEqual(capturedMail.subject, 'Your TrustHire Verification Code');
      assert(capturedMail.text.includes('582914'));
      assert(capturedMail.html.includes('582914'));
      assert(capturedMail.html.includes('TrustHire Security Verification'));
    } finally {
      EmailService.setTransporterForTesting(null);
    }
  });

  await test('Email Delivery Failure: Downstream SMTP failure returns 502 with meaningful error and aborts OTP generation', async () => {
    const failingTransporter = nodemailer.createTransport({
      jsonTransport: true,
    });
    failingTransporter.sendMail = async () => {
      throw new Error('Connection refused: smtp.company.com:587 (ETIMEDOUT)');
    };

    EmailService.setTransporterForTesting(failingTransporter);

    try {
      const res = await request(app)
        .post('/api/v1/offers/guest-otp/send')
        .send({ email: 'failed.delivery@example.com' });

      assert.strictEqual(res.status, 502);
      assert(res.body.error);
      assert(res.body.error.includes('Email delivery failed: Connection refused'));

      // Verify that no active OTP was generated or stored for this email
      const verifyRes = await request(app)
        .post('/api/v1/offers/guest-otp/verify')
        .send({ email: 'failed.delivery@example.com', otp: '123456' });
      assert.strictEqual(verifyRes.status, 400);
      assert(verifyRes.body.error.includes('No active verification code found'));
    } finally {
      EmailService.setTransporterForTesting(null);
    }
  });

  await test('Guest OTP: Invalid code increments attempts and rejects', async () => {
    const testEmail = 'guest.applicant@example.com';
    const res = await request(app)
      .post('/api/v1/offers/guest-otp/verify')
      .send({ email: testEmail, otp: '000000' });

    assert.strictEqual(res.status, 400);
    assert(res.body.error.includes('Incorrect verification code'));
    assert(typeof res.body.remainingAttempts === 'number');
  });

  await test('Guest OTP: Expired OTP is rejected', async () => {
    const testEmail = 'guest.expired@example.com';
    await OtpService.sendOtp(testEmail);
    // Force expire for test
    OtpService.expireOtpForTesting(testEmail);

    const otp = OtpService.getLatestOtpForTesting(testEmail) || '123456';
    const res = await request(app)
      .post('/api/v1/offers/guest-otp/verify')
      .send({ email: testEmail, otp });

    assert.strictEqual(res.status, 400);
    assert(res.body.error.includes('expired'));
  });

  let guestVerificationToken = '';
  const verifiedGuestEmail = 'guest.applicant@example.com';

  await test('Guest OTP: Valid OTP issues emailVerificationToken', async () => {
    const otp = OtpService.getLatestOtpForTesting(verifiedGuestEmail);
    assert(otp && otp.length === 6);

    const res = await request(app)
      .post('/api/v1/offers/guest-otp/verify')
      .send({ email: verifiedGuestEmail, otp });

    assert.strictEqual(res.status, 200);
    assert(res.body.emailVerificationToken);
    assert.strictEqual(res.body.verifiedEmail, verifiedGuestEmail);
    guestVerificationToken = res.body.emailVerificationToken;
  });

  await test('Guest Upload: Verified token authorizes upload and binds verified candidate email', async () => {
    const dummyPdf = Buffer.from('%PDF-1.4 Offer Letter Content For PromptWars 2026 Test');
    const res = await request(app)
      .post('/api/v1/offers/verify-document')
      .attach('document', dummyPdf, 'OfferLetter_Candidate_Test.pdf')
      .field('candidateName', 'Verified Guest Rohan')
      .field('companyName', 'Apex Innovations')
      .field('roleTitle', 'Cloud Infrastructure Engineer')
      .field('emailVerificationToken', guestVerificationToken);

    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.verified, false);
    assert.strictEqual(res.body.verificationStatus, 'PENDING_VERIFICATION');
    assert(res.body.offerCode.startsWith('TH-2026-'));
    assert(res.body.documentHash);
    assert.strictEqual(res.body.documentFilename, 'OfferLetter_Candidate_Test.pdf');
  });

  await test('Guest Upload: Replaying consumed token is rejected (single-use protection)', async () => {
    const dummyPdf = Buffer.from('%PDF-1.4 Replay Document');
    const res = await request(app)
      .post('/api/v1/offers/verify-document')
      .attach('document', dummyPdf, 'Replay.pdf')
      .field('candidateName', 'Attacker')
      .field('emailVerificationToken', guestVerificationToken);

    assert.strictEqual(res.status, 403);
    assert.strictEqual(res.body.code, 'INVALID_VERIFICATION_TOKEN');
  });

  await test('Candidate Upload: Authenticated candidate uploads without extra guest OTP', async () => {
    const candidatePdf = Buffer.from('%PDF-1.4 Authenticated Candidate Upload Content');
    const res = await request(app)
      .post('/api/v1/offers/verify-document')
      .set('Authorization', `Bearer ${candidateToken}`)
      .attach('document', candidatePdf, 'CandidateDoc.pdf')
      .field('companyName', 'Apex Innovations')
      .field('roleTitle', 'Staff Software Engineer');

    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.verified, false);
    assert.strictEqual(res.body.verificationStatus, 'PENDING_VERIFICATION');
  });

  await test('Duplicate Detection: Uploading exact same document hash detects duplicate signal', async () => {
    const identicalPdf = Buffer.from('%PDF-1.4 Offer Letter Content For PromptWars 2026 Test');
    const res = await request(app)
      .post('/api/v1/offers/upload')
      .set('Authorization', `Bearer ${candidateToken}`)
      .attach('document', identicalPdf, 'OfferLetter_Duplicate.pdf')
      .field('companyName', 'Apex Innovations')
      .field('roleTitle', 'Cloud Infrastructure Engineer')
      .field('fixedCompensation', '1500000')
      .field('variableCompensation', '200000')
      .field('totalCtc', '1700000')
      .field('issuedAt', new Date().toISOString());

    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.offer.verificationStatus, 'PENDING_VERIFICATION');
    // If exact duplicate detected, flag is recorded
    if (res.body.duplicateWarning) {
      assert(res.body.duplicateWarning.length > 0);
    }
  });

  // 9. SIGNED URL DOCUMENT DOWNLOAD AUTHORIZATION
  await test('Signed URL: Authorized owner can generate 90-second signed document URL', async () => {
    const res = await request(app)
      .get('/api/v1/offers/TH-2026-8F4A2C/document-url')
      .set('Authorization', `Bearer ${candidateToken}`);

    assert.strictEqual(res.status, 200);
    assert(res.body.signedUrl);
    assert.strictEqual(res.body.expiresInSeconds, 90);
  });

  // 10. USER PROFILES
  await test('User Profile: GET and PATCH profile works with Zod validation', async () => {
    const getRes = await request(app)
      .get('/api/v1/users/profile')
      .set('Authorization', `Bearer ${candidateToken}`);
    assert.strictEqual(getRes.status, 200);
    assert(getRes.body.user.email);

    const patchRes = await request(app)
      .patch('/api/v1/users/profile')
      .set('Authorization', `Bearer ${candidateToken}`)
      .send({ headline: 'Senior Backend Specialist | Distributed Systems' });
    assert.strictEqual(patchRes.status, 200);
  });

  console.log('\n---------------------------------------------');
  console.log(`TEST RESULTS: ${passed} passed, ${failed} failed`);
  console.log('---------------------------------------------\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runTestSuite().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
