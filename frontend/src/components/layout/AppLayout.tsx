import React from 'react';
import { Sidebar } from './Sidebar';
import { DashboardHeader } from './DashboardHeader';
import { Footer } from './Footer';
import { useAuth } from '@/context/AuthContext';
import { UserRole } from '@/types';

export interface AppLayoutProps {
  children: React.ReactNode;
  overrideRole?: UserRole;
}

export function AppLayout({ children, overrideRole }: AppLayoutProps) {
  const { user } = useAuth();
  const currentRole: UserRole = overrideRole || user?.role || 'CANDIDATE';

  const [isCollapsed, setIsCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Sidebar */}
      <Sidebar
        currentRole={currentRole}
        isCollapsed={isCollapsed}
        onToggleCollapse={() => setIsCollapsed(!isCollapsed)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      {/* Main Content Column */}
      <div className="flex flex-1 flex-col min-w-0">
        <DashboardHeader
          currentRole={currentRole}
          onOpenMobileNav={() => setMobileOpen(true)}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          {children}
        </main>

        <Footer />
      </div>
    </div>
  );
}
