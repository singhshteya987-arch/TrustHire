import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function seed() {
  console.log('🌱 Starting TrustHire database seed...');
  const salt = bcrypt.genSaltSync(12);
  const passwordHash = bcrypt.hashSync('Password123!', salt);

  // 1. Provision Platform Admin (Protected Account)
  const admin = await prisma.user.upsert({
    where: { email: 'admin@trusthire.io' },
    update: {},
    create: {
      email: 'admin@trusthire.io',
      fullName: 'System Security Administrator',
      passwordHash,
      role: 'ADMIN',
      isActive: true,
      emailVerified: true,
    },
  });
  console.log('✅ Admin provisioned:', admin.email);

  // 2. Verified Organization: Acme Technologies
  const acme = await prisma.organization.upsert({
    where: { id: 'org-acme-101' },
    update: {},
    create: {
      id: 'org-acme-101',
      legalEntityName: 'Acme Technologies Private Limited',
      tradeName: 'Acme Technologies',
      normalizedName: 'acme technologies private limited',
      registrationType: 'CIN',
      registrationNumber: 'U72200MH2020PTC123456',
      primaryEmailDomain: 'acme.com',
      verificationStatus: 'VERIFIED',
      verifiedAt: new Date(),
      verifiedByAdminId: admin.id,
    },
  });
  console.log('✅ Organization provisioned:', acme.tradeName);

  // 3. Company Representative User
  const companyUser = await prisma.user.upsert({
    where: { email: 'company@acme.com' },
    update: {},
    create: {
      email: 'company@acme.com',
      fullName: 'Vikram Mehta (VP Talent)',
      passwordHash,
      role: 'COMPANY',
      isActive: true,
      emailVerified: true,
    },
  });

  // 4. HR Recruiter User
  const hrUser = await prisma.user.upsert({
    where: { email: 'hr@acme.com' },
    update: {},
    create: {
      email: 'hr@acme.com',
      fullName: 'Priya Sharma (Senior Recruiter)',
      passwordHash,
      role: 'HR',
      isActive: true,
      emailVerified: true,
    },
  });

  // 5. HR Organization Membership
  const hrMember = await prisma.organizationMember.upsert({
    where: {
      userId_organizationId: {
        userId: hrUser.id,
        organizationId: acme.id,
      },
    },
    update: {},
    create: {
      userId: hrUser.id,
      organizationId: acme.id,
      jobTitle: 'Senior Technical Recruiter',
      workEmail: 'hr@acme.com',
      verificationStatus: 'VERIFIED',
      verifiedAt: new Date(),
      verifiedByAdminId: admin.id,
    },
  });
  console.log('✅ HR Member verified:', hrMember.workEmail);

  // 6. Candidate User
  const candidate = await prisma.user.upsert({
    where: { email: 'candidate@trusthire.io' },
    update: {},
    create: {
      email: 'candidate@trusthire.io',
      fullName: 'Aarav Patel',
      passwordHash,
      role: 'CANDIDATE',
      isActive: true,
      emailVerified: true,
      candidateProfile: {
        create: {
          institution: 'Indian Institute of Technology, Bombay',
          degree: 'B.Tech Computer Science',
          graduationYear: 2024,
          headline: 'Full-Stack Software Engineer & Distributed Systems Enthusiast',
        },
      },
    },
  });
  console.log('✅ Candidate provisioned:', candidate.email);

  // 7. Official Verified Offer: TH-2026-8F4A2C
  const verifiedOffer = await prisma.offer.upsert({
    where: { offerCode: 'TH-2026-8F4A2C' },
    update: {},
    create: {
      offerCode: 'TH-2026-8F4A2C',
      sourceType: 'HR_ISSUED',
      candidateId: candidate.id,
      candidateEmail: candidate.email,
      organizationId: acme.id,
      companyNameRaw: 'Acme Technologies',
      companyNameNormalized: 'acme technologies',
      issuingMemberId: hrMember.id,
      roleTitle: 'Software Development Engineer II',
      roleNormalized: 'software development engineer ii',
      employmentType: 'FULL_TIME',
      location: 'Bengaluru, Karnataka (Hybrid)',
      currency: 'INR',
      fixedCompensation: 2400000,
      variableCompensation: 400000,
      totalCtc: 2800000,
      offerStatus: 'ACCEPTED',
      verificationStatus: 'VERIFIED',
      documents: {
        create: {
          uploadedByUserId: hrUser.id,
          storageBucket: 'offer-letters',
          storagePath: 'offers/TH-2026-8F4A2C.pdf',
          originalFilename: 'Acme_Offer_AaravPatel.pdf',
          mimeType: 'application/pdf',
          fileSizeBytes: 245760,
          sha256Hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
          extractionMethod: 'PDF_TEXT',
        },
      },
    },
  });
  console.log('✅ Verified offer seeded:', verifiedOffer.offerCode);

  // 8. Active Candidate Consent for Acme Technologies
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 30);

  await prisma.consentGrant.create({
    data: {
      candidateId: candidate.id,
      granteeOrganizationId: acme.id,
      scopes: ['OFFER_EXISTENCE', 'OFFER_STATUS', 'COMPENSATION_DETAILS', 'DOCUMENT_VIEW'],
      status: 'ACTIVE',
      purpose: 'Pre-employment background verification & competing offer review',
      expiresAt,
    },
  });
  console.log('✅ Active consent grant seeded.');

  console.log('🎉 Seed completed successfully!');
}

seed()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
