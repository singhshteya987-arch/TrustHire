import { OfferStatus, VerificationStatus, UserRole } from '@/types';

export type BadgeVariant =
  | 'default'
  | 'secondary'
  | 'accent'
  | 'destructive'
  | 'success'
  | 'warning'
  | 'info'
  | 'outline';

/**
 * Maps an OfferStatus to appropriate Badge variant and human readable label
 */
export function getOfferStatusBadgeProps(status: OfferStatus): {
  variant: BadgeVariant;
  label: string;
} {
  switch (status) {
    case 'OFFERED':
      return { variant: 'info', label: 'Offered' };
    case 'ACCEPTED':
      return { variant: 'success', label: 'Accepted' };
    case 'DECLINED':
      return { variant: 'secondary', label: 'Declined' };
    case 'WITHDRAWN':
      return { variant: 'destructive', label: 'Withdrawn' };
    case 'JOINED':
      return { variant: 'success', label: 'Joined' };
    default:
      return { variant: 'secondary', label: status };
  }
}

/**
 * Maps a VerificationStatus to appropriate Badge variant and human readable label
 */
export function getVerificationStatusBadgeProps(status: VerificationStatus): {
  variant: BadgeVariant;
  label: string;
} {
  switch (status) {
    case 'PENDING_VERIFICATION':
      return { variant: 'warning', label: 'Pending Verification' };
    case 'VERIFIED':
      return { variant: 'success', label: 'Verified' };
    case 'REJECTED':
      return { variant: 'destructive', label: 'Rejected' };
    case 'EXPIRED':
      return { variant: 'secondary', label: 'Expired' };
    default:
      return { variant: 'secondary', label: status };
  }
}

/**
 * Maps a UserRole to badge properties
 */
export function getRoleBadgeProps(role: UserRole): {
  variant: BadgeVariant;
  label: string;
} {
  switch (role) {
    case 'CANDIDATE':
      return { variant: 'accent', label: 'Candidate' };
    case 'HR':
      return { variant: 'default', label: 'HR Professional' };
    case 'COMPANY':
      return { variant: 'info', label: 'Company Representative' };
    case 'ADMIN':
    case 'PLATFORM_ADMIN':
      return { variant: 'destructive', label: 'Platform Admin' };
    default:
      return { variant: 'secondary', label: role };
  }
}
