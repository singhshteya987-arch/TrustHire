import React from 'react';
import {
  FileCheck,
  Send,
  Download,
  Lock,
  Search,
  Mail,
  Eye,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/table';
import { Dialog, DialogFooter } from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useToast } from '@/components/ui/toast';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorBanner } from '@/components/ui/error-banner';
import { Spinner } from '@/components/ui/spinner';
import { Skeleton } from '@/components/ui/skeleton';
import { Container } from '@/components/layout/Container';
import { PageHeader } from '@/components/layout/PageHeader';
import { PublicNavbar } from '@/components/layout/PublicNavbar';
import { Footer } from '@/components/layout/Footer';
import {
  OfferStatusBadge,
  VerificationStatusBadge,
} from '@/components/common/StatusBadge';
import { RoleBadge } from '@/components/common/RoleBadge';
import { OfferStatus, VerificationStatus, UserRole } from '@/types';

export function DesignSystemShowcase() {
  const { showToast } = useToast();

  // Dialog States
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [showErrorBanner, setShowErrorBanner] = React.useState(true);

  // Form States for interactive testing
  const [emailInput, setEmailInput] = React.useState('');
  const [passwordInput, setPasswordInput] = React.useState('');
  const [selectValue, setSelectValue] = React.useState('');

  const offerStatuses: OfferStatus[] = [
    'OFFERED',
    'ACCEPTED',
    'DECLINED',
    'WITHDRAWN',
    'JOINED',
  ];
  const verificationStatuses: VerificationStatus[] = [
    'PENDING_VERIFICATION',
    'VERIFIED',
    'REJECTED',
    'EXPIRED',
  ];
  const roles: UserRole[] = ['CANDIDATE', 'HR', 'ADMIN'];

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <PublicNavbar />

      <main className="flex-1 py-8 sm:py-12">
        <Container>
          <PageHeader
            title="TrustHire UI Design System"
            description="Production-grade, accessible component library adhering to strict design guidelines for the OfferTrust recruitment verification platform."
            badge={<Badge variant="accent">Phase 2 Foundation</Badge>}
            actions={
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    showToast(
                      'info',
                      'Design System Active',
                      'Strict TypeScript mode & accessible components verified.'
                    )
                  }
                >
                  Test Notification
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setDialogOpen(true)}
                >
                  Open Test Modal
                </Button>
              </div>
            }
          />

          {showErrorBanner && (
            <div className="mb-8">
              <ErrorBanner
                title="System Operational Notice"
                message="This is the reusable ErrorBanner component with dismissible actions and optional retry handlers."
                onRetry={() =>
                  showToast(
                    'success',
                    'Action Retried',
                    'Retry callback executed successfully.'
                  )
                }
                onDismiss={() => setShowErrorBanner(false)}
              />
            </div>
          )}

          <div className="space-y-12">
            {/* 1. BUTTONS SECTION */}
            <section className="space-y-4">
              <div className="border-b border-border/60 pb-2">
                <h2 className="text-xl font-bold tracking-tight text-foreground">
                  1. Buttons &amp; Action Controls
                </h2>
                <p className="text-sm text-muted-foreground">
                  Primary deep navy, secondary neutral, accent blue, outline,
                  ghost, and destructive variants.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Variants</CardTitle>
                    <CardDescription>Visual hierarchy states</CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-wrap gap-2.5">
                    <Button variant="primary">Primary Navy</Button>
                    <Button variant="secondary">Secondary</Button>
                    <Button variant="accent">Accent Blue</Button>
                    <Button variant="outline">Outline</Button>
                    <Button variant="ghost">Ghost</Button>
                    <Button variant="destructive">Destructive</Button>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Sizes &amp; Icons</CardTitle>
                    <CardDescription>Scale and icon positions</CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-wrap items-center gap-2.5">
                    <Button size="sm" leftIcon={<Send className="h-3.5 w-3.5" />}>
                      Small Icon
                    </Button>
                    <Button
                      size="default"
                      rightIcon={<Download className="h-4 w-4" />}
                    >
                      Default
                    </Button>
                    <Button size="lg" variant="primary">
                      Large CTA
                    </Button>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">States &amp; Spinners</CardTitle>
                    <CardDescription>
                      Loading and disabled accessibility
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-wrap gap-2.5">
                    <Button variant="primary" isLoading>
                      Processing...
                    </Button>
                    <Button variant="outline" disabled>
                      Disabled State
                    </Button>
                  </CardContent>
                </Card>
              </div>
            </section>

            {/* 2. FORM CONTROLS */}
            <section className="space-y-4">
              <div className="border-b border-border/60 pb-2">
                <h2 className="text-xl font-bold tracking-tight text-foreground">
                  2. Input Fields &amp; Form Controls
                </h2>
                <p className="text-sm text-muted-foreground">
                  Accessible form labels, prefix/suffix icons, helper text, and
                  password show/hide toggles.
                </p>
              </div>

              <Card>
                <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-6">
                  {/* Text Input with Icon */}
                  <div>
                    <Label htmlFor="demo-email" required>
                      Candidate Email
                    </Label>
                    <Input
                      id="demo-email"
                      type="email"
                      placeholder="candidate@university.edu"
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      leftIcon={<Mail className="h-4 w-4" />}
                      helperText="Official university or personal contact email"
                    />
                  </div>

                  {/* Password with Toggle */}
                  <div>
                    <Label htmlFor="demo-password" required>
                      Account Password
                    </Label>
                    <PasswordInput
                      id="demo-password"
                      placeholder="Enter secure password"
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      helperText="Must be at least 8 characters"
                    />
                  </div>

                  {/* Select Dropdown */}
                  <div>
                    <Label htmlFor="demo-role" required>
                      Account Role
                    </Label>
                    <Select
                      id="demo-role"
                      placeholder="Choose workspace role..."
                      value={selectValue}
                      onChange={(e) => setSelectValue(e.target.value)}
                      options={[
                        { value: 'candidate', label: 'Candidate' },
                        { value: 'hr', label: 'HR / Company Representative' },
                        { value: 'admin', label: 'Platform Administrator' },
                      ]}
                      helperText="Determines security and access permissions"
                    />
                  </div>

                  {/* Input with Error State */}
                  <div>
                    <Label htmlFor="demo-error">Offer Code Input</Label>
                    <Input
                      id="demo-error"
                      value="INVALID-CODE"
                      readOnly
                      error="Offer ID must follow format TH-YYYY-XXXXXX"
                      leftIcon={<Search className="h-4 w-4" />}
                    />
                  </div>

                  {/* Disabled Input */}
                  <div>
                    <Label htmlFor="demo-disabled">SHA-256 Digest</Label>
                    <Input
                      id="demo-disabled"
                      value="e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
                      disabled
                      leftIcon={<Lock className="h-4 w-4" />}
                      helperText="Computed server-side upon file submission"
                    />
                  </div>
                </CardContent>
              </Card>
            </section>

            {/* 3. STATUS & ROLE BADGES */}
            <section className="space-y-4">
              <div className="border-b border-border/60 pb-2">
                <h2 className="text-xl font-bold tracking-tight text-foreground">
                  3. Badges &amp; Status Indicators
                </h2>
                <p className="text-sm text-muted-foreground">
                  Accessible, semantic color badges mapping to all official
                  OfferTrust lifecycle states.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Offer Lifecycle</CardTitle>
                    <CardDescription>Candidate action states</CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-wrap gap-2">
                    {offerStatuses.map((st) => (
                      <OfferStatusBadge key={st} status={st} />
                    ))}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">
                      Verification Status
                    </CardTitle>
                    <CardDescription>Audit &amp; HR outcomes</CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-wrap gap-2">
                    {verificationStatuses.map((st) => (
                      <VerificationStatusBadge key={st} status={st} />
                    ))}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Platform Roles</CardTitle>
                    <CardDescription>Role boundaries</CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-wrap gap-2">
                    {roles.map((r) => (
                      <RoleBadge key={r} role={r} />
                    ))}
                  </CardContent>
                </Card>
              </div>
            </section>

            {/* 4. TABLES & DATA DISPLAY */}
            <section className="space-y-4">
              <div className="border-b border-border/60 pb-2">
                <h2 className="text-xl font-bold tracking-tight text-foreground">
                  4. Tables &amp; Data Grids
                </h2>
                <p className="text-sm text-muted-foreground">
                  Clean, readable tables with subtle borders, status badges, and
                  action cells.
                </p>
              </div>

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Unique Offer Code</TableHead>
                    <TableHead>Company &amp; Role</TableHead>
                    <TableHead>Lifecycle Status</TableHead>
                    <TableHead>Verification</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow>
                    <TableCell className="font-mono font-medium text-navy-900">
                      TH-2026-9A4C1E
                    </TableCell>
                    <TableCell>
                      <div className="font-semibold text-foreground">
                        Acme Technologies Ltd.
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Software Engineer (Full-Time)
                      </div>
                    </TableCell>
                    <TableCell>
                      <OfferStatusBadge status="ACCEPTED" />
                    </TableCell>
                    <TableCell>
                      <VerificationStatusBadge status="VERIFIED" />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        leftIcon={<Eye className="h-3.5 w-3.5" />}
                        onClick={() =>
                          showToast(
                            'info',
                            'Inspect Offer',
                            'Viewing verified offer ledger details.'
                          )
                        }
                      >
                        Inspect
                      </Button>
                    </TableCell>
                  </TableRow>

                  <TableRow>
                    <TableCell className="font-mono font-medium text-navy-900">
                      TH-2026-3B8F20
                    </TableCell>
                    <TableCell>
                      <div className="font-semibold text-foreground">
                        Apex Systems Inc.
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Product Designer
                      </div>
                    </TableCell>
                    <TableCell>
                      <OfferStatusBadge status="OFFERED" />
                    </TableCell>
                    <TableCell>
                      <VerificationStatusBadge status="PENDING_VERIFICATION" />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        leftIcon={<Eye className="h-3.5 w-3.5" />}
                        onClick={() =>
                          showToast(
                            'info',
                            'Inspect Offer',
                            'Viewing pending offer ledger details.'
                          )
                        }
                      >
                        Inspect
                      </Button>
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </section>

            {/* 5. MODALS, TOASTS & FEEDBACK */}
            <section className="space-y-4">
              <div className="border-b border-border/60 pb-2">
                <h2 className="text-xl font-bold tracking-tight text-foreground">
                  5. Feedback, Dialogs &amp; Toasts
                </h2>
                <p className="text-sm text-muted-foreground">
                  Interactive modals, confirmation dialogs, and toast notifications.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Toast Notifications</CardTitle>
                    <CardDescription>
                      Floating contextual feedback
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        showToast(
                          'success',
                          'Offer Verified',
                          'Official offer verified by issuer organization.'
                        )
                      }
                    >
                      Trigger Success Toast
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        showToast(
                          'warning',
                          'Consent Revoked',
                          'Competing offer visibility immediately revoked.'
                        )
                      }
                    >
                      Trigger Warning Toast
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        showToast(
                          'error',
                          'Access Denied',
                          'Consent required before viewing compensation details.'
                        )
                      }
                    >
                      Trigger Error Toast
                    </Button>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Confirmation Modal</CardTitle>
                    <CardDescription>
                      Destructive action safeguards
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => setConfirmOpen(true)}
                    >
                      Trigger Destructive Confirm
                    </Button>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">
                      Spinners &amp; Skeletons
                    </CardTitle>
                    <CardDescription>Loading placeholding states</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex items-center gap-4">
                      <Spinner size="sm" />
                      <Spinner size="md" />
                      <Spinner size="lg" />
                    </div>
                    <div className="space-y-2 pt-2">
                      <Skeleton className="h-4 w-full" />
                      <Skeleton className="h-4 w-3/4" />
                    </div>
                  </CardContent>
                </Card>
              </div>
            </section>

            {/* 6. EMPTY STATE */}
            <section className="space-y-4">
              <div className="border-b border-border/60 pb-2">
                <h2 className="text-xl font-bold tracking-tight text-foreground">
                  6. Empty States
                </h2>
                <p className="text-sm text-muted-foreground">
                  Clean placeholder when no data exists in queues or filters.
                </p>
              </div>

              <EmptyState
                icon={FileCheck}
                title="No Pending Verification Requests"
                description="All candidate-submitted offers for your organization have been adjudicated. New requests will appear here in real-time."
                actionLabel="Inspect Issued Offers"
                onAction={() =>
                  showToast('info', 'Action Clicked', 'Navigating to issued offers.')
                }
              />
            </section>
          </div>
        </Container>
      </main>

      {/* Standard Dialog Test */}
      <Dialog
        isOpen={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title="Candidate Consent Request"
        description="Acme Technologies is requesting permission to verify whether you hold a competing offer."
      >
        <div className="space-y-3 text-sm text-muted-foreground">
          <div className="rounded-lg border border-border bg-secondary/30 p-3">
            <div className="font-semibold text-foreground">
              Scope: Competing Offer Existence Only
            </div>
            <div className="text-xs mt-1">
              Exact compensation details and employer names remain strictly
              confidential.
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setDialogOpen(false)}>
            Decline Request
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              setDialogOpen(false);
              showToast(
                'success',
                'Consent Granted',
                'Permission granted for 14 days. You can revoke at any time.'
              );
            }}
          >
            Grant Consent
          </Button>
        </DialogFooter>
      </Dialog>

      {/* Confirmation Dialog Test */}
      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmOpen(false);
          showToast(
            'warning',
            'Consent Revoked',
            'HR can no longer view your competing offer status.'
          );
        }}
        title="Revoke Candidate Consent?"
        description="Are you sure you want to revoke data access for Apex Systems? They will immediately lose access to your verification status."
        confirmLabel="Yes, Revoke Access"
        isDestructive
      />

      <Footer />
    </div>
  );
}
