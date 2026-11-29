import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Users,
  FileText,
  CheckCircle2,
  AlertTriangle,
  UserPlus,
  RefreshCw,
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Dialog, DialogFooter } from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import { OfferStatusBadge, VerificationStatusBadge } from '@/components/common/StatusBadge';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/utils';
import { OrganizationItem, OfferItem } from '@/types';

interface HrMember {
  id: string;
  fullName: string;
  email: string;
  jobTitle: string;
  isActive: boolean;
  createdAt: string;
}

interface ActivityMetrics {
  totalOffersIssued: number;
  verifiedOffersCount: number;
  pendingVerificationRequests: number;
  activeRecruiters: number;
  verificationPassRate: number;
}

export function CompanyDashboard() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'offers';

  const [org, setOrg] = useState<OrganizationItem | null>(null);
  const [team, setTeam] = useState<HrMember[]>([]);
  const [metrics, setMetrics] = useState<ActivityMetrics | null>(null);
  const [issuedOffers, setIssuedOffers] = useState<OfferItem[]>([]);
  const [verificationRequests, setVerificationRequests] = useState<OfferItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Invite HR Modal
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [hrName, setHrName] = useState('');
  const [hrEmail, setHrEmail] = useState('');
  const [hrTitle, setHrTitle] = useState('Technical Recruiter');

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [profileRes, teamRes, activityRes] = await Promise.all([
        apiRequest<{ organization: OrganizationItem }>('/company/profile'),
        apiRequest<{ members: HrMember[] }>('/company/team'),
        apiRequest<{
          metrics: ActivityMetrics;
          recentIssued: OfferItem[];
          recentVerificationRequests: OfferItem[];
        }>('/company/activity'),
      ]);

      setOrg(profileRes.organization);
      setTeam(teamRes.members || []);
      setMetrics(activityRes.metrics);
      setIssuedOffers(activityRes.recentIssued || []);
      setVerificationRequests(activityRes.recentVerificationRequests || []);
    } catch {
      // Fallback
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleInviteHr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hrName.trim() || !hrEmail.trim()) {
      showToast('error', 'Validation Error', 'Recruiter name and corporate email are required.');
      return;
    }

    setInviting(true);
    try {
      const res = await apiRequest<{ member: HrMember }>('/company/team/invite', {
        method: 'POST',
        body: JSON.stringify({
          fullName: hrName.trim(),
          email: hrEmail.trim().toLowerCase(),
          jobTitle: hrTitle.trim() || 'Technical Recruiter',
        }),
      });

      setTeam((prev) => [res.member, ...prev]);
      showToast('success', 'Recruiter Authorized', `${res.member.fullName} has been granted HR portal access.`);
      setInviteModalOpen(false);
      setHrName('');
      setHrEmail('');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to authorize recruiter';
      showToast('error', 'Authorization Failed', message);
    } finally {
      setInviting(false);
    }
  };

  return (
    <AppLayout>
      <PageHeader
        title={`${org?.tradeName || user?.organizationName || 'Company'} Console`}
        description="Manage official corporate profile, authorized HR hiring team, and tamper-proof offer records."
        actions={
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              leftIcon={<RefreshCw className="h-4 w-4" />}
              onClick={fetchData}
              disabled={isLoading}
            >
              Sync
            </Button>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<UserPlus className="h-4 w-4" />}
              onClick={() => setInviteModalOpen(true)}
            >
              Add Recruiter
            </Button>
          </div>
        }
      />

      {/* METRIC CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <Card className="shadow-card border-border/80">
          <CardContent className="p-5 flex items-center gap-4">
            <div className="p-3 rounded-lg bg-navy-50 text-navy-800">
              <FileText className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">
                Issued Offers
              </p>
              <h3 className="text-2xl font-bold text-foreground">
                {metrics?.totalOffersIssued || issuedOffers.length}
              </h3>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-card border-border/80">
          <CardContent className="p-5 flex items-center gap-4">
            <div className="p-3 rounded-lg bg-emerald-50 text-emerald-700">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">
                Verified Issued
              </p>
              <h3 className="text-2xl font-bold text-foreground">
                {metrics?.verifiedOffersCount || 0}
              </h3>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-card border-border/80">
          <CardContent className="p-5 flex items-center gap-4">
            <div className="p-3 rounded-lg bg-blue-50 text-accent">
              <Users className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">
                Authorized Recruiters
              </p>
              <h3 className="text-2xl font-bold text-foreground">
                {metrics?.activeRecruiters || team.length}
              </h3>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-card border-border/80">
          <CardContent className="p-5 flex items-center gap-4">
            <div className="p-3 rounded-lg bg-amber-50 text-amber-700">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">
                Pending Verification
              </p>
              <h3 className="text-2xl font-bold text-foreground">
                {metrics?.pendingVerificationRequests || verificationRequests.length}
              </h3>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* TABS HEADER */}
      <div className="flex border-b border-border/60 mb-6 gap-2">
        <button
          type="button"
          onClick={() => setSearchParams({ tab: 'offers' })}
          className={`pb-3 px-4 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === 'offers'
              ? 'border-accent text-accent'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          Company Offers Ledger ({issuedOffers.length})
        </button>
        <button
          type="button"
          onClick={() => setSearchParams({ tab: 'verifications' })}
          className={`pb-3 px-4 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === 'verifications'
              ? 'border-accent text-accent'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          Verification Records ({verificationRequests.length})
        </button>
        <button
          type="button"
          onClick={() => setSearchParams({ tab: 'team' })}
          className={`pb-3 px-4 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === 'team'
              ? 'border-accent text-accent'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          Authorized HR Accounts ({team.length})
        </button>
        <button
          type="button"
          onClick={() => setSearchParams({ tab: 'profile' })}
          className={`pb-3 px-4 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === 'profile'
              ? 'border-accent text-accent'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          Company Profile &amp; CIN
        </button>
      </div>

      {isLoading ? (
        <div className="py-16 text-center">
          <Spinner size="lg" />
          <p className="text-sm text-muted-foreground mt-3">Loading company records...</p>
        </div>
      ) : activeTab === 'offers' ? (
        /* OFFERS LEDGER */
        <Card className="shadow-card">
          <CardHeader>
            <CardTitle>Company Offer Issuance Ledger</CardTitle>
            <CardDescription>
              All official offers registered under {org?.tradeName}. Every offer holds a tamper-proof SHA-256 fingerprint.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Offer ID</TableHead>
                  <TableHead>Candidate</TableHead>
                  <TableHead>Role Title</TableHead>
                  <TableHead>Total CTC</TableHead>
                  <TableHead>Offer Status</TableHead>
                  <TableHead>Verification</TableHead>
                  <TableHead className="text-right">Issued Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {issuedOffers.length > 0 ? (
                  issuedOffers.map((o) => (
                    <TableRow key={o.id}>
                      <TableCell className="font-mono font-bold text-accent">
                        {o.offerCode}
                      </TableCell>
                      <TableCell className="font-medium text-foreground">
                        {o.candidateName || o.candidateEmail}
                      </TableCell>
                      <TableCell>{o.roleTitle}</TableCell>
                      <TableCell className="font-semibold text-foreground text-sm">
                        {formatCurrency(o.totalCtc, o.currency)}
                      </TableCell>
                      <TableCell>
                        <OfferStatusBadge status={o.offerStatus} />
                      </TableCell>
                      <TableCell>
                        <VerificationStatusBadge status={o.verificationStatus} />
                      </TableCell>
                      <TableCell className="text-right text-xs text-muted-foreground">
                        {formatDate(o.issuedAt)}
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                      No offers issued yet under this company profile.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : activeTab === 'verifications' ? (
        /* VERIFICATION RECORDS */
        <Card className="shadow-card">
          <CardHeader>
            <CardTitle>Company Offer Verification Records</CardTitle>
            <CardDescription>
              Candidate-submitted offers uploaded for verification review against {org?.tradeName} records.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Offer ID</TableHead>
                  <TableHead>Candidate</TableHead>
                  <TableHead>Role Title</TableHead>
                  <TableHead>Compensation</TableHead>
                  <TableHead>Verification Status</TableHead>
                  <TableHead className="text-right">Submission Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {verificationRequests.length > 0 ? (
                  verificationRequests.map((req) => (
                    <TableRow key={req.id}>
                      <TableCell className="font-mono font-bold text-accent">
                        {req.offerCode}
                      </TableCell>
                      <TableCell className="font-medium text-foreground">
                        {req.candidateName || req.candidateEmail}
                      </TableCell>
                      <TableCell>{req.roleTitle}</TableCell>
                      <TableCell className="font-semibold text-foreground text-sm">
                        {formatCurrency(req.totalCtc, req.currency)}
                      </TableCell>
                      <TableCell>
                        <VerificationStatusBadge status={req.verificationStatus} />
                      </TableCell>
                      <TableCell className="text-right text-xs text-muted-foreground">
                        {formatDate(req.issuedAt)}
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-12 text-muted-foreground">
                      No candidate-submitted verification requests currently pending for {org?.tradeName}.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : activeTab === 'team' ? (
        /* AUTHORIZED HR TEAM */
        <Card className="shadow-card">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Authorized HR Recruiters</CardTitle>
              <CardDescription>
                Recruiter accounts granted permission to issue and verify offers on behalf of {org?.tradeName}.
              </CardDescription>
            </div>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<UserPlus className="h-4 w-4" />}
              onClick={() => setInviteModalOpen(true)}
            >
              Add Recruiter
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Recruiter Name</TableHead>
                  <TableHead>Corporate Email</TableHead>
                  <TableHead>Job Title</TableHead>
                  <TableHead>Account Status</TableHead>
                  <TableHead className="text-right">Authorized Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {team.length > 0 ? (
                  team.map((m) => (
                    <TableRow key={m.id}>
                      <TableCell className="font-semibold text-foreground">
                        {m.fullName}
                      </TableCell>
                      <TableCell className="text-xs font-mono text-muted-foreground">
                        {m.email}
                      </TableCell>
                      <TableCell className="text-xs text-foreground font-medium">
                        {m.jobTitle}
                      </TableCell>
                      <TableCell>
                        <Badge variant={m.isActive ? 'success' : 'secondary'}>
                          {m.isActive ? 'Active Recruiter' : 'Deactivated'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right text-xs text-muted-foreground">
                        {formatDate(m.createdAt)}
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-12 text-muted-foreground">
                      No additional HR accounts authorized. Click &ldquo;Add Recruiter&rdquo; to add your hiring team.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : (
        /* COMPANY PROFILE & LEGAL IDENTITY */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card className="shadow-card">
            <CardHeader>
              <CardTitle>Legal Entity Information</CardTitle>
              <CardDescription>
                Corporate details registered in government registries.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div>
                <span className="text-xs text-muted-foreground">Registered Legal Name</span>
                <p className="font-semibold text-foreground text-base">{org?.legalEntityName}</p>
              </div>
              <div>
                <span className="text-xs text-muted-foreground">Trade / Brand Name</span>
                <p className="font-medium text-foreground">{org?.tradeName}</p>
              </div>
              <div>
                <span className="text-xs text-muted-foreground">Corporate Registration Number (CIN / EIN)</span>
                <p className="font-mono font-semibold text-navy-950">{org?.registrationNumber}</p>
              </div>
              <div>
                <span className="text-xs text-muted-foreground">Verified Email Domain</span>
                <p className="font-mono text-xs text-foreground">{org?.primaryEmailDomain}</p>
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-card">
            <CardHeader>
              <CardTitle>Platform Verification Seal</CardTitle>
              <CardDescription>
                Administrative authenticity certification
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 text-emerald-950">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="h-6 w-6 text-emerald-600 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="font-bold">Verified Employer Credentials</p>
                    <p className="text-xs text-emerald-800 mt-0.5">
                      Your organization holds legal verification seal on TrustHire. Offers issued under this entity carry public authenticity verification stamps.
                    </p>
                  </div>
                </div>
              </div>

              <div className="text-xs text-muted-foreground leading-relaxed">
                Domain verification alone is not treated as sufficient legal proof. Official corporate registration records (CIN / ROC filing) are verified by Platform Admins to protect candidates from malicious impersonation.
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* MODAL: INVITE HR RECRUITER */}
      <Dialog
        isOpen={inviteModalOpen}
        onClose={() => setInviteModalOpen(false)}
        title="Authorize HR Recruiter Account"
        description="Add a talent acquisition team member to issue and verify offer letters under your verified company profile."
      >
        <form onSubmit={handleInviteHr} className="space-y-4 text-sm mt-3">
          <div>
            <Label htmlFor="hr-recruiter-name" required>Recruiter Full Name</Label>
            <Input
              id="hr-recruiter-name"
              required
              placeholder="e.g. Priya Sharma"
              value={hrName}
              onChange={(e) => setHrName(e.target.value)}
            />
          </div>

          <div>
            <Label htmlFor="hr-recruiter-email" required>Corporate Work Email</Label>
            <Input
              id="hr-recruiter-email"
              type="email"
              required
              placeholder={`recruiter@${org?.primaryEmailDomain || 'company.com'}`}
              value={hrEmail}
              onChange={(e) => setHrEmail(e.target.value)}
            />
          </div>

          <div>
            <Label htmlFor="hr-recruiter-title">Job Title</Label>
            <Input
              id="hr-recruiter-title"
              placeholder="e.g. Senior Technical Recruiter"
              value={hrTitle}
              onChange={(e) => setHrTitle(e.target.value)}
            />
          </div>

          <DialogFooter className="mt-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => setInviteModalOpen(false)}
              disabled={inviting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={inviting}
            >
              Authorize Recruiter
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
    </AppLayout>
  );
}

export default CompanyDashboard;
