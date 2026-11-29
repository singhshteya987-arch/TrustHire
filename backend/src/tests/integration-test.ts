process.env.NODE_ENV = 'test';
import assert from 'assert';
import request from 'supertest';
import app from '../app';
import { OtpService } from '../services/otp.service';

async function runIntegrationVerification() {
  console.log('\n======================================================');
  console.log('  RUNNING TRUSTHIRE FRONTEND-TO-BACKEND INTEGRATION TESTS');
  console.log('======================================================\n');

  let passed = 0;
  let failed = 0;

  async function testStep(name: string, fn: () => Promise<void>) {
    try {
      await fn();
      console.log(`[PASS] ${name}`);
      passed++;
    } catch (err: unknown) {
      console.error(`[FAIL] ${name}`);
      console.error('       ' + (err instanceof Error ? err.stack || err.message : String(err)));
      failed++;
    }
  }

  let candidateToken = '';
  let candidateId = '';
  let hrToken = '';
  let companyToken = '';
  let adminToken = '';
  let uploadedOfferCode = '';
  let uploadedOfferId = '';
  let grantedConsentId = '';
  let fraudReportId = '';

  // 1. AUTH INTEGRATION
  await testStep('Auth: Candidate Login via /api/auth/login', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'candidate@trusthire.io', password: 'Password123!' });
    assert.strictEqual(res.status, 200);
    assert(res.body.token);
    assert.strictEqual(res.body.user.role, 'CANDIDATE');
    candidateToken = res.body.token;
    candidateId = res.body.user.id;
  });

  await testStep('Auth: Session verification via /api/auth/me', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${candidateToken}`);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.user.id, candidateId);
    assert.strictEqual(res.body.user.email, 'candidate@trusthire.io');
  });

  await testStep('Auth: HR Login via /api/auth/login', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'hr@acme.com', password: 'Password123!' });
    assert.strictEqual(res.status, 200);
    assert(res.body.token);
    assert.strictEqual(res.body.user.role, 'HR');
    hrToken = res.body.token;
  });

  await testStep('Auth: Company Login via /api/auth/login', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'company@acme.com', password: 'Password123!' });
    assert.strictEqual(res.status, 200);
    assert(res.body.token);
    assert.strictEqual(res.body.user.role, 'COMPANY');
    companyToken = res.body.token;
  });

  await testStep('Auth: Admin Login via /api/auth/login', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@trusthire.io', password: 'Password123!' });
    assert.strictEqual(res.status, 200);
    assert(res.body.token);
    assert(res.body.user.role === 'ADMIN' || res.body.user.role === 'PLATFORM_ADMIN');
    adminToken = res.body.token;
  });

  // 2. CANDIDATE DASHBOARD APIS
  await testStep('Candidate Dashboard: GET /api/offers', async () => {
    const res = await request(app)
      .get('/api/offers')
      .set('Authorization', `Bearer ${candidateToken}`);
    assert.strictEqual(res.status, 200);
    assert(Array.isArray(res.body.offers));
    assert(res.body.offers.length > 0);
  });

  await testStep('Candidate Dashboard: GET /api/consents', async () => {
    const res = await request(app)
      .get('/api/consents')
      .set('Authorization', `Bearer ${candidateToken}`);
    assert.strictEqual(res.status, 200);
    assert(Array.isArray(res.body.grants));
  });

  await testStep('Candidate Dashboard: GET /api/consents/organizations', async () => {
    const res = await request(app)
      .get('/api/consents/organizations')
      .set('Authorization', `Bearer ${candidateToken}`);
    assert.strictEqual(res.status, 200);
    assert(Array.isArray(res.body.organizations));
    assert(res.body.organizations.length > 0);
  });

  await testStep('Candidate Dashboard: POST /api/offers/upload (Offer Letter Upload)', async () => {
    const pdfDummy = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\nxref\n0 2\ntrailer<</Root 1 0 R>>\n%%EOF');
    const res = await request(app)
      .post('/api/offers/upload')
      .set('Authorization', `Bearer ${candidateToken}`)
      .field('companyName', 'Initech Systems')
      .field('roleTitle', 'Senior Full Stack Engineer')
      .field('employmentType', 'FULL_TIME')
      .field('location', 'Bangalore / Hybrid')
      .field('currency', 'INR')
      .field('fixedCompensation', '2800000')
      .field('variableCompensation', '400000')
      .field('totalCtc', '3200000')
      .field('issuedAt', new Date().toISOString())
      .attach('document', pdfDummy, 'Initech_Offer.pdf');

    assert(res.status === 200 || res.status === 201);
    assert.strictEqual(res.body.offer.verificationStatus, 'PENDING_VERIFICATION');
    assert.strictEqual(res.body.offer.companyName, 'Initech Systems');
    uploadedOfferCode = res.body.offer.offerCode;
    uploadedOfferId = res.body.offer.id;
  });

  await testStep('Candidate Dashboard: PATCH /api/offers/:id/status (Accept / Decline)', async () => {
    const res = await request(app)
      .patch(`/api/offers/${uploadedOfferId}/status`)
      .set('Authorization', `Bearer ${candidateToken}`)
      .send({ status: 'ACCEPTED' });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.offer.offerStatus, 'ACCEPTED');
  });

  await testStep('Candidate Dashboard: POST /api/consents (Grant Consent)', async () => {
    const res = await request(app)
      .post('/api/consents')
      .set('Authorization', `Bearer ${candidateToken}`)
      .send({
        granteeOrganizationId: 'org-acme-101',
        scopes: ['OFFER_EXISTENCE', 'OFFER_STATUS'],
        purpose: 'Background verification check for senior role',
        durationDays: 30,
      });
    assert(res.status === 200 || res.status === 201);
    assert.strictEqual(res.body.grant.status, 'ACTIVE');
    grantedConsentId = res.body.grant.id;
  });

  await testStep('Candidate Dashboard: PATCH /api/consents/:id/revoke (Revoke Consent)', async () => {
    const res = await request(app)
      .patch(`/api/consents/${grantedConsentId}/revoke`)
      .set('Authorization', `Bearer ${candidateToken}`);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.grant.status, 'REVOKED');
  });

  // 3. HR DASHBOARD APIS
  await testStep('HR Dashboard: GET /api/offers', async () => {
    const res = await request(app)
      .get('/api/offers')
      .set('Authorization', `Bearer ${hrToken}`);
    assert.strictEqual(res.status, 200);
    assert(Array.isArray(res.body.offers));
  });

  await testStep('HR Dashboard: POST /api/offers/issue (Issue Official Offer)', async () => {
    const res = await request(app)
      .post('/api/offers/issue')
      .set('Authorization', `Bearer ${hrToken}`)
      .field('candidateEmail', 'newhire@trusthire.io')
      .field('candidateName', 'Priya Patel')
      .field('roleTitle', 'Lead Frontend Architect')
      .field('employmentType', 'FULL_TIME')
      .field('location', 'Hyderabad')
      .field('currency', 'INR')
      .field('fixedCompensation', '3500000')
      .field('variableCompensation', '500000')
      .field('totalCtc', '4000000')
      .field('issuedAt', new Date().toISOString());

    assert(res.status === 200 || res.status === 201);
    assert.strictEqual(res.body.offer.sourceType, 'HR_ISSUED');
    assert.strictEqual(res.body.offer.verificationStatus, 'VERIFIED');
  });

  await testStep('HR Dashboard: POST /api/offers/:id/verify-decision (Approve Verification)', async () => {
    const res = await request(app)
      .post(`/api/offers/${uploadedOfferId}/verify-decision`)
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        decision: 'VERIFIED',
        notes: 'Document metadata, signature and employment role confirmed authentic.',
      });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.offer.verificationStatus, 'VERIFIED');
  });

  // 4. COMPANY DASHBOARD APIS
  await testStep('Company Dashboard: GET /api/company/profile', async () => {
    const res = await request(app)
      .get('/api/company/profile')
      .set('Authorization', `Bearer ${companyToken}`);
    assert.strictEqual(res.status, 200);
    assert(res.body.organization.id);
    assert(res.body.organization.tradeName);
  });

  await testStep('Company Dashboard: GET /api/company/team', async () => {
    const res = await request(app)
      .get('/api/company/team')
      .set('Authorization', `Bearer ${companyToken}`);
    assert.strictEqual(res.status, 200);
    assert(Array.isArray(res.body.members));
  });

  await testStep('Company Dashboard: GET /api/company/activity', async () => {
    const res = await request(app)
      .get('/api/company/activity')
      .set('Authorization', `Bearer ${companyToken}`);
    assert.strictEqual(res.status, 200);
    assert(typeof res.body.metrics.totalOffersIssued === 'number');
    assert(typeof res.body.metrics.verifiedOffersCount === 'number');
    assert(Array.isArray(res.body.recentIssued));
    assert(Array.isArray(res.body.recentVerificationRequests));
  });

  await testStep('Company Dashboard: POST /api/company/team/invite', async () => {
    const inviteEmail = `recruiter-${Date.now()}@acme.com`;
    const res = await request(app)
      .post('/api/company/team/invite')
      .set('Authorization', `Bearer ${companyToken}`)
      .send({
        fullName: 'Rahul Sharma',
        email: inviteEmail,
        jobTitle: 'Senior Talent Acquisition Lead',
        password: 'Password123!',
      });
    assert(res.status === 200 || res.status === 201);
    assert.strictEqual(res.body.member.email, inviteEmail);
  });

  // 5. ADMIN DASHBOARD APIS
  await testStep('Admin Dashboard: GET /api/admin/metrics', async () => {
    const res = await request(app)
      .get('/api/admin/metrics')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.strictEqual(res.status, 200);
    assert(res.body.metrics.totalUsers > 0);
    assert(res.body.metrics.totalOffers > 0);
  });

  await testStep('Admin Dashboard: GET /api/admin/organizations', async () => {
    const res = await request(app)
      .get('/api/admin/organizations')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.strictEqual(res.status, 200);
    assert(Array.isArray(res.body.organizations));
  });

  await testStep('Admin Dashboard: GET /api/admin/audit-logs', async () => {
    const res = await request(app)
      .get('/api/admin/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.strictEqual(res.status, 200);
    assert(Array.isArray(res.body.logs));
  });

  // 6. PUBLIC & FRAUD VERIFICATION APIS
  await testStep('Public Verification: GET /api/offers/verify/:code', async () => {
    const res = await request(app).get(`/api/offers/verify/${uploadedOfferCode}`);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.offerCode, uploadedOfferCode);
    assert.strictEqual(res.body.verified, true);
    // Ensure compensation is not leaked on public lookup
    assert.strictEqual(res.body.totalCtc, undefined);
  });

  await testStep('Public Verification: POST /api/offers/verify-document rejects unverified guest upload', async () => {
    const freshPdf = Buffer.from('%PDF-1.4\n%FreshDocument_' + Date.now());
    const res = await request(app)
      .post('/api/offers/verify-document')
      .field('candidateName', 'Unverified Guest')
      .field('companyName', 'Nexus Corp')
      .attach('document', freshPdf, 'Unverified.pdf');

    assert.strictEqual(res.status, 403);
    assert.strictEqual(res.body.code, 'EMAIL_VERIFICATION_REQUIRED');
  });

  let guestTokenForIntegration = '';
  const integrationGuestEmail = 'guest.integration@trusthire.io';

  await testStep('Guest OTP: Send and verify OTP flow for guest upload', async () => {
    await request(app)
      .post('/api/offers/guest-otp/send')
      .send({ email: integrationGuestEmail });

    const code = OtpService.getLatestOtpForTesting(integrationGuestEmail);
    assert(code && code.length === 6);

    const verifyRes = await request(app)
      .post('/api/offers/guest-otp/verify')
      .send({ email: integrationGuestEmail, otp: code });

    assert.strictEqual(verifyRes.status, 200);
    assert(verifyRes.body.emailVerificationToken);
    guestTokenForIntegration = verifyRes.body.emailVerificationToken;
  });

  await testStep('Public Verification: POST /api/offers/verify-document (New Document with Verified Token)', async () => {
    const freshPdf = Buffer.from('%PDF-1.4\n%FreshDocument_' + Date.now());
    const res = await request(app)
      .post('/api/offers/verify-document')
      .field('candidateName', 'Vikram Rao')
      .field('companyName', 'Nexus Corp')
      .field('roleTitle', 'Cloud DevOps Engineer')
      .field('emailVerificationToken', guestTokenForIntegration)
      .attach('document', freshPdf, 'PublicUpload.pdf');

    assert(res.status === 200 || res.status === 201);
    assert.strictEqual(res.body.verified, false);
    assert.strictEqual(res.body.verificationStatus, 'PENDING_VERIFICATION');
  });

  await testStep('Public Verification: POST /api/offers/verify-document (Authenticated Candidate Matches Hash)', async () => {
    const pdfDummy = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\nxref\n0 2\ntrailer<</Root 1 0 R>>\n%%EOF');
    const res = await request(app)
      .post('/api/offers/verify-document')
      .set('Authorization', `Bearer ${candidateToken}`)
      .attach('document', pdfDummy, 'Initech_Offer.pdf');

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.verified, true);
    assert.strictEqual(res.body.isExistingRecord, true);
    assert.strictEqual(res.body.offerCode, uploadedOfferCode);
  });

  await testStep('Salary Transparency: GET /api/transparency', async () => {
    const res = await request(app).get('/api/transparency');
    assert.strictEqual(res.status, 200);
    assert(Array.isArray(res.body.benchmarks));
    assert(res.body.benchmarks.every((b: { anonymityCompliant: boolean }) => b.anonymityCompliant));
  });

  await testStep('Fraud Registry: GET /api/fraud/blacklist', async () => {
    const res = await request(app).get('/api/fraud/blacklist');
    assert.strictEqual(res.status, 200);
    assert(Array.isArray(res.body.records));
  });

  await testStep('Fraud Reporting: POST /api/fraud/reports with Evidence Upload', async () => {
    const evidenceDummy = Buffer.from('Photoshop altered signatures detected on document header.');
    const res = await request(app)
      .post('/api/fraud/reports')
      .set('Authorization', `Bearer ${candidateToken}`)
      .field('targetType', 'ORGANIZATION')
      .field('targetEntityName', 'Scam Recruitment Agency')
      .field('targetEntityIdentifier', 'contact@scamagency.com')
      .field('category', 'FAKE_OFFER_LETTER')
      .field('description', 'Demanded upfront security deposit before releasing joining letters. Fraudulent behavior confirmed.')
      .attach('evidence', evidenceDummy, 'ChatEvidence.txt');

    assert(res.status === 200 || res.status === 201);
    assert.strictEqual(res.body.report.status, 'SUBMITTED');
    fraudReportId = res.body.report.id;
  });

  await testStep('Admin Adjudication: POST /api/fraud/reports/:id/adjudicate', async () => {
    const res = await request(app)
      .post(`/api/fraud/reports/${fraudReportId}/adjudicate`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        action: 'PERMANENT_BLACKLIST',
        reasonSummary: 'Documented extortion and fraudulent issuance of non-existent employment letters.',
      });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.decision.action, 'PERMANENT_BLACKLIST');
  });

  console.log('\n------------------------------------------------------');
  console.log(`INTEGRATION TEST RESULTS: ${passed} passed, ${failed} failed`);
  console.log('------------------------------------------------------\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runIntegrationVerification();
