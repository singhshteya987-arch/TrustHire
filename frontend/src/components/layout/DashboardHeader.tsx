import { useState } from 'react';
import { Menu, Bell, LogOut, Building2 } from 'lucide-react';
import { DropdownMenu } from '@/components/ui/dropdown-menu';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { RoleBadge } from '@/components/common/RoleBadge';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/context/AuthContext';
import { UserRole } from '@/types';

export interface DashboardHeaderProps {
  currentRole: UserRole;
  onOpenMobileNav: () => void;
}

export function DashboardHeader({
  currentRole,
  onOpenMobileNav,
}: DashboardHeaderProps) {
  const { user, logout } = useAuth();
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  const userMenuItems = [
    {
      label: user ? `${user.fullName} (${user.email})` : 'User',
      disabled: true,
    },
    'divider' as const,
    {
      label: 'Public Homepage',
      onClick: () => {
        window.location.href = '/';
      },
    },
    {
      label: 'Verify Offer Code',
      onClick: () => {
        window.location.href = '/verify';
      },
    },
    {
      label: 'Salary Transparency',
      onClick: () => {
        window.location.href = '/transparency';
      },
    },
    'divider' as const,
    {
      label: 'Sign Out',
      destructive: true,
      icon: <LogOut className="h-4 w-4 text-destructive" />,
      onClick: () => setLogoutConfirmOpen(true),
    },
  ];

  return (
    <>
      <header className="sticky top-0 z-20 flex h-16 w-full items-center justify-between border-b border-border/60 bg-card/85 px-4 backdrop-blur-md sm:px-6">
        {/* Left: Mobile trigger & Workspace context */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileNav}
            className="md:hidden rounded-md p-2 text-muted-foreground hover:bg-secondary hover:text-foreground focus:outline-none"
            aria-label="Open sidebar"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-foreground hidden sm:inline-block">
              TrustHire Console
            </span>
            <span className="text-muted-foreground/40 hidden sm:inline-block">/</span>
            <RoleBadge role={currentRole} />

            {/* Org verification status badge for HR and Company */}
            {user?.organizationName && (
              <div className="hidden lg:flex items-center gap-1.5 ml-2 pl-2 border-l border-border/60 text-xs text-muted-foreground">
                <Building2 className="h-3.5 w-3.5 text-navy-700" />
                <span className="font-medium text-foreground">{user.organizationName}</span>
                {user.orgVerificationStatus && (
                  <Badge
                    variant={user.orgVerificationStatus === 'VERIFIED' ? 'success' : 'warning'}
                    className="text-[10px] py-0"
                  >
                    {user.orgVerificationStatus === 'VERIFIED' ? 'Verified Org' : 'Pending Org Verification'}
                  </Badge>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right: Notifications & User Profile Menu */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Notification Bell */}
          <button
            type="button"
            className="relative rounded-md p-2 text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
            aria-label="Notifications"
            title="Notification Alerts"
          >
            <Bell className="h-4 w-4" />
            <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-accent animate-pulse" />
          </button>

          <div className="h-4 w-px bg-border/60 mx-1 hidden sm:block" />

          {/* User Profile Avatar Dropdown */}
          <DropdownMenu
            trigger={
              <div className="flex items-center gap-2 cursor-pointer rounded-full p-0.5 hover:ring-2 hover:ring-border transition-all">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-navy-900 text-xs font-semibold text-white shadow-subtle">
                  {(user?.fullName || 'U').charAt(0).toUpperCase()}
                </div>
                <div className="hidden md:flex flex-col text-left">
                  <span className="text-xs font-semibold text-foreground leading-none">
                    {user?.fullName || 'Active User'}
                  </span>
                  <span className="text-[10px] text-muted-foreground mt-0.5 leading-none">
                    {user?.email || ''}
                  </span>
                </div>
              </div>
            }
            items={userMenuItems}
            align="right"
          />
        </div>
      </header>

      {/* Logout Confirmation Dialog */}
      <ConfirmDialog
        isOpen={logoutConfirmOpen}
        onClose={() => setLogoutConfirmOpen(false)}
        onConfirm={() => {
          setLogoutConfirmOpen(false);
          logout();
        }}
        title="Confirm Sign Out"
        description="Are you sure you want to end your active TrustHire session? You will be redirected to the login screen and will need your credentials to re-enter."
        confirmLabel="Sign Out"
        cancelLabel="Stay Logged In"
        isDestructive={true}
      />
    </>
  );
}
