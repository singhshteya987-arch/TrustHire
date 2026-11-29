import {
  FileText,
  Upload,
  ShieldCheck,
  BarChart3,
  Building2,
  AlertTriangle,
  History,
  Send,
  Eye,
  CheckCircle2,
  LayoutDashboard,
  Users,
} from 'lucide-react';
import { NavGroup, UserRole } from '@/types';

/**
 * Role-scoped navigation definition for TrustHire
 */
export const ROLE_NAVIGATION: Record<UserRole, NavGroup[]> = {
  CANDIDATE: [
    {
      label: 'Offer Vault',
      items: [
        {
          title: 'Candidate Dashboard',
          href: '/candidate/dashboard',
          icon: LayoutDashboard,
        },
        {
          title: 'Upload Offer Letter',
          href: '/candidate/dashboard?tab=upload',
          icon: Upload,
        },
      ],
    },
    {
      label: 'Privacy & Governance',
      items: [
        {
          title: 'Consent Manager',
          href: '/candidate/dashboard?tab=consents',
          icon: ShieldCheck,
        },
        {
          title: 'Report Fake Offer',
          href: '/report-fraud',
          icon: AlertTriangle,
        },
        {
          title: 'Salary Transparency',
          href: '/transparency',
          icon: BarChart3,
        },
      ],
    },
  ],

  HR: [
    {
      label: 'Recruitment Console',
      items: [
        {
          title: 'HR Dashboard',
          href: '/hr/dashboard',
          icon: LayoutDashboard,
        },
        {
          title: 'Issue Official Offer',
          href: '/hr/dashboard?tab=issue',
          icon: Send,
        },
        {
          title: 'Candidate Verifications',
          href: '/hr/dashboard?tab=verifications',
          icon: CheckCircle2,
        },
      ],
    },
    {
      label: 'Verification & Checks',
      items: [
        {
          title: 'Competing Offer Check',
          href: '/hr/dashboard?tab=competing',
          icon: Eye,
        },
        {
          title: 'Report Fraud',
          href: '/report-fraud',
          icon: AlertTriangle,
        },
      ],
    },
  ],

  COMPANY: [
    {
      label: 'Corporate Workspace',
      items: [
        {
          title: 'Company Dashboard',
          href: '/company/dashboard',
          icon: LayoutDashboard,
        },
        {
          title: 'Authorized HR Accounts',
          href: '/company/dashboard?tab=team',
          icon: Users,
        },
        {
          title: 'Authentic Offer Ledger',
          href: '/company/dashboard?tab=offers',
          icon: FileText,
        },
      ],
    },
    {
      label: 'Compliance',
      items: [
        {
          title: 'Company Profile & CIN',
          href: '/company/dashboard?tab=profile',
          icon: Building2,
        },
        {
          title: 'Dispute / Fraud Center',
          href: '/report-fraud',
          icon: AlertTriangle,
        },
      ],
    },
  ],

  ADMIN: [
    {
      label: 'Platform Administration',
      items: [
        {
          title: 'Admin Dashboard',
          href: '/admin/dashboard',
          icon: LayoutDashboard,
        },
        {
          title: 'Organization Approvals',
          href: '/admin/dashboard?tab=orgs',
          icon: Building2,
        },
        {
          title: 'Offer Verification Queue',
          href: '/admin/dashboard?tab=verifications',
          icon: CheckCircle2,
        },
      ],
    },
    {
      label: 'Governance & Auditing',
      items: [
        {
          title: 'Fraud & Blacklist',
          href: '/admin/dashboard?tab=fraud',
          icon: AlertTriangle,
        },
        {
          title: 'Compliance Audit Logs',
          href: '/admin/dashboard?tab=audit',
          icon: History,
        },
        {
          title: 'Salary Transparency',
          href: '/transparency',
          icon: BarChart3,
        },
      ],
    },
  ],
  PLATFORM_ADMIN: [
    {
      label: 'Platform Administration',
      items: [
        {
          title: 'Admin Dashboard',
          href: '/admin/dashboard',
          icon: LayoutDashboard,
        },
        {
          title: 'Organization Approvals',
          href: '/admin/dashboard?tab=orgs',
          icon: Building2,
        },
        {
          title: 'Offer Verification Queue',
          href: '/admin/dashboard?tab=verifications',
          icon: CheckCircle2,
        },
      ],
    },
    {
      label: 'Governance & Auditing',
      items: [
        {
          title: 'Fraud & Blacklist',
          href: '/admin/dashboard?tab=fraud',
          icon: AlertTriangle,
        },
        {
          title: 'Compliance Audit Logs',
          href: '/admin/dashboard?tab=audit',
          icon: History,
        },
        {
          title: 'Salary Transparency',
          href: '/transparency',
          icon: BarChart3,
        },
      ],
    },
  ],
};

/**
 * Public navigation links required by specifications:
 * - Home
 * - Verify Offer
 * - Salary Transparency
 * - Report Fraud
 */
export const PUBLIC_NAV_ITEMS = [
  { title: 'Platform Overview', href: '/' },
  { title: 'Verify Offer', href: '/verify' },
  { title: 'Salary Transparency', href: '/transparency' },
  { title: 'Report Fraud', href: '/report-fraud' },
  { title: 'UI Design System', href: '/showcase' },
];
