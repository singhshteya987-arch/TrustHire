import { Badge } from '@/components/ui/badge';
import {
  getOfferStatusBadgeProps,
  getVerificationStatusBadgeProps,
} from '@/lib/badge-utils';
import { OfferStatus, VerificationStatus } from '@/types';

export function OfferStatusBadge({ status }: { status: OfferStatus }) {
  const { variant, label } = getOfferStatusBadgeProps(status);
  return (
    <Badge variant={variant} dot>
      {label}
    </Badge>
  );
}

export function VerificationStatusBadge({
  status,
}: {
  status: VerificationStatus;
}) {
  const { variant, label } = getVerificationStatusBadgeProps(status);
  return (
    <Badge variant={variant} dot>
      {label}
    </Badge>
  );
}
