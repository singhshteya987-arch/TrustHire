import { Badge } from '@/components/ui/badge';
import { getRoleBadgeProps } from '@/lib/badge-utils';
import { UserRole } from '@/types';

export function RoleBadge({ role }: { role: UserRole }) {
  const { variant, label } = getRoleBadgeProps(role);
  return <Badge variant={variant}>{label}</Badge>;
}
