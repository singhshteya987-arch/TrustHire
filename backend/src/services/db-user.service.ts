import bcrypt from 'bcryptjs';
import { PrismaClient, UserRole as PrismaUserRole, BlacklistStatus as PrismaBlacklistStatus } from '@prisma/client';
import { prisma } from '../config/db';
import { store } from './store';
import { User, UserRole, BlacklistStatus, Organization } from '../types';

export class DbUserService {
  /**
   * Helper to check if PostgreSQL via Prisma is available and reachable
   */
  public static async isDbAvailable(): Promise<boolean> {
    try {
      await prisma.$queryRaw`SELECT 1`;
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Finds a user by email from PostgreSQL, falling back to MemoryStore if offline or not found
   */
  public static async findUserByEmail(email: string): Promise<User | undefined> {
    const normalizedEmail = email.toLowerCase().trim();

    try {
      const dbUser = await prisma.user.findUnique({
        where: { email: normalizedEmail },
        include: {
          organizationMemberships: {
            include: { organization: true },
          },
        },
      });

      if (dbUser) {
        const primaryMembership = dbUser.organizationMemberships[0];
        const org = primaryMembership?.organization;

        const mappedRole = (dbUser.role === 'PLATFORM_ADMIN' ? 'ADMIN' : dbUser.role) as UserRole;
        const mappedBlacklist = (dbUser.blacklistStatus || 'NONE') as BlacklistStatus;

        const user: User = {
          id: dbUser.id,
          email: dbUser.email,
          passwordHash: dbUser.passwordHash,
          fullName: dbUser.fullName,
          role: mappedRole,
          organizationId: primaryMembership?.organizationId,
          organizationName: org?.tradeName || org?.legalEntityName,
          jobTitle: primaryMembership?.jobTitle,
          isActive: dbUser.isActive,
          blacklistStatus: mappedBlacklist,
          createdAt: dbUser.createdAt.toISOString(),
          updatedAt: dbUser.updatedAt.toISOString(),
        };

        // Sync to memory store
        store.createUser(user);
        return user;
      }
    } catch (err: unknown) {
      console.warn('PostgreSQL findUserByEmail fallback to MemoryStore:', err instanceof Error ? err.message : String(err));
    }

    return store.getUserByEmail(normalizedEmail);
  }

  /**
   * Finds a user by ID from PostgreSQL, falling back to MemoryStore if offline or not found
   */
  public static async findUserById(id: string): Promise<User | undefined> {
    try {
      const dbUser = await prisma.user.findUnique({
        where: { id },
        include: {
          organizationMemberships: {
            include: { organization: true },
          },
        },
      });

      if (dbUser) {
        const primaryMembership = dbUser.organizationMemberships[0];
        const org = primaryMembership?.organization;

        const mappedRole = (dbUser.role === 'PLATFORM_ADMIN' ? 'ADMIN' : dbUser.role) as UserRole;
        const mappedBlacklist = (dbUser.blacklistStatus || 'NONE') as BlacklistStatus;

        const user: User = {
          id: dbUser.id,
          email: dbUser.email,
          passwordHash: dbUser.passwordHash,
          fullName: dbUser.fullName,
          role: mappedRole,
          organizationId: primaryMembership?.organizationId,
          organizationName: org?.tradeName || org?.legalEntityName,
          jobTitle: primaryMembership?.jobTitle,
          isActive: dbUser.isActive,
          blacklistStatus: mappedBlacklist,
          createdAt: dbUser.createdAt.toISOString(),
          updatedAt: dbUser.updatedAt.toISOString(),
        };

        store.createUser(user);
        return user;
      }
    } catch (err: unknown) {
      console.warn('PostgreSQL findUserById fallback to MemoryStore:', err instanceof Error ? err.message : String(err));
    }

    return store.getUserById(id);
  }

  /**
   * Creates a user in PostgreSQL and stores in MemoryStore.
   * Handles Company Organization creation and HR OrganizationMember linking.
   */
  public static async createUser(data: {
    email: string;
    passwordHash: string;
    fullName: string;
    role: UserRole;
    companyName?: string;
    registrationNumber?: string;
    jobTitle?: string;
  }): Promise<User> {
    const normalizedEmail = data.email.toLowerCase().trim();
    const now = new Date();
    const nowIso = now.toISOString();

    let organizationId: string | undefined;
    let organizationName: string | undefined = data.companyName;

    let dbSucceeded = false;
    let createdUserId = `user-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

    try {
      // 1. If COMPANY, create Organization in PostgreSQL first
      if (data.role === 'COMPANY') {
        const legalName = data.companyName || data.fullName;
        const tradeName = data.companyName || data.fullName;
        const emailDomain = normalizedEmail.split('@')[1];

        const dbOrg = await prisma.organization.create({
          data: {
            legalEntityName: legalName,
            tradeName,
            normalizedName: legalName.toLowerCase().trim(),
            registrationNumber: data.registrationNumber || 'PENDING_VERIFICATION',
            primaryEmailDomain: emailDomain,
            verificationStatus: 'PENDING',
          },
        });

        organizationId = dbOrg.id;
        organizationName = dbOrg.tradeName || dbOrg.legalEntityName;

        // Also sync organization to MemoryStore
        const storeOrg: Organization = {
          id: dbOrg.id,
          legalEntityName: dbOrg.legalEntityName,
          tradeName: dbOrg.tradeName || dbOrg.legalEntityName,
          registrationNumber: dbOrg.registrationNumber || 'PENDING_VERIFICATION',
          primaryEmailDomain: emailDomain,
          verificationStatus: 'PENDING',
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        store.createOrganization(storeOrg);
      } else if (data.role === 'HR') {
        // Match existing organization by domain
        const emailDomain = normalizedEmail.split('@')[1];
        const matchedOrg = await prisma.organization.findFirst({
          where: {
            primaryEmailDomain: { equals: emailDomain, mode: 'insensitive' },
          },
        });

        if (matchedOrg) {
          organizationId = matchedOrg.id;
          organizationName = matchedOrg.tradeName || matchedOrg.legalEntityName;
        } else {
          // Check memory store for matching org
          const storeOrg = store.getOrganizations().find(
            (o) => o.primaryEmailDomain.toLowerCase() === emailDomain.toLowerCase()
          );
          if (storeOrg) {
            organizationId = storeOrg.id;
            organizationName = storeOrg.tradeName;
          }
        }
      }

      // 2. Create User in PostgreSQL
      const prismaRole = (
        data.role === 'PLATFORM_ADMIN' ? 'PLATFORM_ADMIN' : data.role
      ) as PrismaUserRole;

      const dbUser = await prisma.user.create({
        data: {
          email: normalizedEmail,
          passwordHash: data.passwordHash,
          fullName: data.fullName,
          role: prismaRole,
          isActive: true,
          emailVerified: false,
          blacklistStatus: 'NONE' as PrismaBlacklistStatus,
        },
      });

      createdUserId = dbUser.id;
      dbSucceeded = true;

      // 3. Create role-specific relational entities in PostgreSQL
      if (data.role === 'CANDIDATE') {
        await prisma.candidateProfile.create({
          data: {
            userId: dbUser.id,
          },
        });
      } else if ((data.role === 'COMPANY' || data.role === 'HR') && organizationId) {
        let existingOrg = await prisma.organization.findUnique({
          where: { id: organizationId },
        });

        if (!existingOrg) {
          const storeOrg = store.getOrganizationById(organizationId);
          if (storeOrg) {
            existingOrg = await prisma.organization.create({
              data: {
                id: storeOrg.id,
                legalEntityName: storeOrg.legalEntityName || storeOrg.tradeName,
                tradeName: storeOrg.tradeName,
                normalizedName: (storeOrg.legalEntityName || storeOrg.tradeName).toLowerCase(),
                registrationNumber: storeOrg.registrationNumber,
                registrationType: 'CIN',
                primaryEmailDomain: storeOrg.primaryEmailDomain,
                verificationStatus: (storeOrg.verificationStatus as any) || 'VERIFIED',
                verifiedAt: new Date(),
              },
            });
          }
        }

        if (existingOrg) {
          await prisma.organizationMember.create({
            data: {
              userId: dbUser.id,
              organizationId: existingOrg.id,
              jobTitle: data.jobTitle || (data.role === 'COMPANY' ? 'Company Administrator' : 'HR Recruiter'),
              workEmail: normalizedEmail,
              isOrgAdmin: data.role === 'COMPANY',
              verificationStatus: 'PENDING',
            },
          });
        }
      }

      console.log(`[TrustHire Database] User successfully persisted to PostgreSQL: ${dbUser.email} (ID: ${dbUser.id})`);
    } catch (err: unknown) {
      console.warn('PostgreSQL createUser failed, falling back to MemoryStore:', err instanceof Error ? err.message : String(err));
    }

    // 4. Create and sync in MemoryStore for in-memory operations and tests
    const newUser: User = {
      id: createdUserId,
      email: normalizedEmail,
      passwordHash: data.passwordHash,
      fullName: data.fullName,
      role: data.role,
      organizationId,
      organizationName,
      jobTitle: data.jobTitle,
      isActive: true,
      blacklistStatus: 'NONE',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    store.createUser(newUser);

    if (dbSucceeded) {
      console.log(`[TrustHire Database] User synchronized across PostgreSQL and MemoryStore: ${newUser.email}`);
    }

    return newUser;
  }

  /**
   * Updates user fields in PostgreSQL and synchronizes with MemoryStore
   */
  public static async updateUser(id: string, updates: Partial<User>): Promise<User | undefined> {
    try {
      const dataToUpdate: Record<string, unknown> = {};
      if (updates.fullName !== undefined) dataToUpdate.fullName = updates.fullName;
      if (updates.isActive !== undefined) dataToUpdate.isActive = updates.isActive;
      if (updates.blacklistStatus !== undefined) {
        dataToUpdate.blacklistStatus = updates.blacklistStatus as PrismaBlacklistStatus;
      }

      if (Object.keys(dataToUpdate).length > 0) {
        const userExists = await prisma.user.findUnique({ where: { id } });
        if (userExists) {
          await prisma.user.update({
            where: { id },
            data: dataToUpdate,
          });
          console.log(`[TrustHire Database] User ${id} updated in PostgreSQL.`);
        } else {
          const memUser = store.getUserById(id);
          if (memUser?.email) {
            const res = await prisma.user.updateMany({
              where: { email: memUser.email.toLowerCase().trim() },
              data: dataToUpdate,
            });
            if (res.count > 0) {
              console.log(`[TrustHire Database] User ${memUser.email} updated in PostgreSQL by email match.`);
            }
          }
        }
      }
    } catch (err: unknown) {
      console.warn('PostgreSQL updateUser fallback:', err instanceof Error ? err.message : String(err));
    }

    return store.updateUser(id, updates);
  }

  /**
   * Seeds initial administrative and demo accounts into PostgreSQL if User table is empty
   */
  public static async seedInitialUsersIfEmpty(): Promise<void> {
    try {
      const userCount = await prisma.user.count();
      if (userCount > 0) {
        return;
      }

      console.log('🌱 Initializing PostgreSQL tables with platform baseline records...');
      const salt = bcrypt.genSaltSync(10);
      const passwordHash = bcrypt.hashSync('Password123!', salt);

      // 1. Admin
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

      // 2. Organization: Acme Technologies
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

      // 3. Company Representative
      await prisma.user.upsert({
        where: { email: 'company@acme.com' },
        update: {},
        create: {
          email: 'company@acme.com',
          fullName: 'Acme Corporate Representative',
          passwordHash,
          role: 'COMPANY',
          isActive: true,
          emailVerified: true,
        },
      });

      // 4. HR Recruiter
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

      await prisma.organizationMember.upsert({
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

      // 5. Candidate
      const candidateUser = await prisma.user.upsert({
        where: { email: 'candidate@trusthire.io' },
        update: {},
        create: {
          email: 'candidate@trusthire.io',
          fullName: 'Aarav Patel',
          passwordHash,
          role: 'CANDIDATE',
          isActive: true,
          emailVerified: true,
        },
      });

      await prisma.candidateProfile.upsert({
        where: { userId: candidateUser.id },
        update: {},
        create: {
          userId: candidateUser.id,
          headline: 'Full-Stack Software Engineer',
        },
      });

      console.log('✅ Baseline users successfully seeded into PostgreSQL.');
    } catch (err: unknown) {
      console.warn('PostgreSQL seedInitialUsersIfEmpty error:', err instanceof Error ? err.message : String(err));
    }
  }
}
