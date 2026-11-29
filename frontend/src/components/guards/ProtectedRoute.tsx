import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { UserRole } from '@/types';
import { PageLoader } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}

export function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const { user, isLoading, getDashboardPath } = useAuth();
  const location = useLocation();
  const { showToast } = useToast();
  const [deniedToastShown, setDeniedToastShown] = React.useState(false);

  if (isLoading) {
    return <PageLoader text="Authenticating TrustHire session..." />;
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  const isRoleAllowed =
    !allowedRoles ||
    allowedRoles.includes(user.role) ||
    (allowedRoles.includes('ADMIN') && user.role === 'PLATFORM_ADMIN') ||
    (allowedRoles.includes('PLATFORM_ADMIN') && user.role === 'ADMIN');

  if (!isRoleAllowed) {
    if (!deniedToastShown) {
      setDeniedToastShown(true);
      showToast(
        'error',
        'Access Restricted',
        `Your account role (${user.role}) is not authorized to access this dashboard. Redirected to your workspace.`
      );
    }
    return <Navigate to={getDashboardPath(user.role)} replace />;
  }

  return <>{children}</>;
}
