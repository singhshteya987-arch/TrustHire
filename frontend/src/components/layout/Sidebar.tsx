import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  LogOut,
  ChevronLeft,
  ChevronRight,
  Shield,
  HelpCircle,
  ExternalLink,
  X,
} from 'lucide-react';
import { ROLE_NAVIGATION } from '@/config/navigation';
import { Logo } from '@/components/common/Logo';
import { RoleBadge } from '@/components/common/RoleBadge';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useAuth } from '@/context/AuthContext';
import { UserRole } from '@/types';
import { cn } from '@/lib/utils';

export interface SidebarProps {
  currentRole: UserRole;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export function Sidebar({
  currentRole,
  isCollapsed = false,
  onToggleCollapse,
  mobileOpen = false,
  onCloseMobile,
}: SidebarProps) {
  const location = useLocation();
  const { logout } = useAuth();
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const navGroups = ROLE_NAVIGATION[currentRole] || [];

  const handleLogoutClick = () => {
    if (onCloseMobile) onCloseMobile();
    setLogoutConfirmOpen(true);
  };

  const navContent = (
    <div className="flex h-full flex-col justify-between overflow-y-auto">
      <div>
        {/* Brand / Logo Section */}
        <div className="flex h-16 items-center justify-between px-4 border-b border-border/40">
          {!isCollapsed ? (
            <Link to="/" className="flex items-center">
              <Logo size="sm" />
            </Link>
          ) : (
            <Link to="/" className="mx-auto flex items-center justify-center">
              <Shield className="h-6 w-6 text-accent" />
            </Link>
          )}

          {/* Mobile Close Button */}
          {mobileOpen && (
            <button
              onClick={onCloseMobile}
              className="md:hidden rounded p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
              aria-label="Close sidebar"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Current Active Role Badge */}
        {!isCollapsed && (
          <div className="px-4 py-3 border-b border-border/40 bg-secondary/30 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Workspace
            </span>
            <RoleBadge role={currentRole} />
          </div>
        )}

        {/* Navigation Groups */}
        <div className="p-3 space-y-6">
          {navGroups.map((group) => (
            <div key={group.label} className="space-y-1">
              {!isCollapsed && (
                <h4 className="px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80 mb-2">
                  {group.label}
                </h4>
              )}
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive =
                  location.pathname === item.href ||
                  (item.href !== '/' &&
                    location.pathname.startsWith(item.href));

                return (
                  <Link
                    key={item.href}
                    to={item.href}
                    onClick={onCloseMobile}
                    title={isCollapsed ? item.title : undefined}
                    className={cn(
                      'group flex items-center rounded-md px-3 py-2 text-sm font-medium transition-colors cursor-pointer select-none',
                      isActive
                        ? 'bg-navy-900 text-white shadow-subtle font-semibold'
                        : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
                      isCollapsed && 'justify-center px-2'
                    )}
                  >
                    <Icon
                      className={cn(
                        'h-4 w-4 flex-shrink-0 transition-colors',
                        isActive
                          ? 'text-accent'
                          : 'text-muted-foreground group-hover:text-foreground',
                        !isCollapsed && 'mr-3'
                      )}
                    />
                    {!isCollapsed && (
                      <span className="truncate flex-1">{item.title}</span>
                    )}
                    {!isCollapsed && item.badge && (
                      <span className="ml-auto rounded-full bg-accent/20 text-accent px-2 py-0.5 text-xs font-semibold">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Footer Section */}
      <div className="p-3 border-t border-border/40 space-y-1 bg-card/60">
        <Link
          to="/showcase"
          className={cn(
            'flex items-center rounded-md px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors',
            isCollapsed && 'justify-center px-2'
          )}
          title={isCollapsed ? 'Design System Showcase' : undefined}
        >
          <HelpCircle className={cn('h-4 w-4 flex-shrink-0', !isCollapsed && 'mr-3')} />
          {!isCollapsed && <span>Design System</span>}
        </Link>

        <Link
          to="/"
          className={cn(
            'flex items-center rounded-md px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors',
            isCollapsed && 'justify-center px-2'
          )}
          title={isCollapsed ? 'Public Portal' : undefined}
        >
          <ExternalLink className={cn('h-4 w-4 flex-shrink-0', !isCollapsed && 'mr-3')} />
          {!isCollapsed && <span>Public Portal</span>}
        </Link>

        {/* Dashboard Logout Action */}
        <button
          type="button"
          onClick={handleLogoutClick}
          className={cn(
            'flex w-full items-center rounded-md px-3 py-2 text-xs font-medium text-destructive hover:bg-destructive/10 transition-colors cursor-pointer text-left',
            isCollapsed && 'justify-center px-2'
          )}
          title={isCollapsed ? 'Sign Out of TrustHire' : undefined}
        >
          <LogOut className={cn('h-4 w-4 flex-shrink-0', !isCollapsed && 'mr-3')} />
          {!isCollapsed && <span className="font-semibold">Sign Out</span>}
        </button>

        {/* Desktop Collapse Toggle */}
        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden md:flex w-full items-center justify-center rounded-md p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors mt-2"
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <div className="flex items-center gap-1 text-xs">
                <ChevronLeft className="h-4 w-4" />
                <span>Collapse Navigation</span>
              </div>
            )}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside
        className={cn(
          'hidden md:flex flex-col border-r border-border/60 bg-card transition-all duration-200 z-30 flex-shrink-0',
          isCollapsed ? 'w-18' : 'w-64'
        )}
      >
        {navContent}
      </aside>

      {/* Mobile Drawer (with backdrop) */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm transition-opacity"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative flex w-full max-w-xs flex-1 flex-col bg-card shadow-dropdown animate-in slide-in-from-left">
            {navContent}
          </div>
        </div>
      )}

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
