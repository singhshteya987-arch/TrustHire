import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Send,
  CheckCircle2,
  Eye,
  AlertTriangle,
  Building2,
  Lock,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Dialog, DialogFooter } from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import { OfferStatusBadge, VerificationStatusBadge } from '@/components/common/StatusBadge';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/utils';
import { OfferItem, OfferStatus, VerificationStatus } from '@/types';

export function HrDashboard() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'issued';

  const [offers, setOffers] = useState<OfferItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Issue Offer Modal State
  const [issueModalOpen, setIssueModalOpen] = useState(false);
  const [issuing, setIssuing] = useState(false);
  const [candidateEmail, setCandidateEmail] = useState('');
  const [candidateName, setCandidateName] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [employmentType, setEmploymentType] = useState('FULL_TIME');
  const [fixedComp, setFixedComp] = useState('');
  const [variableComp, setVariableComp] = useState('0');
  const [joiningDate, setJoiningDate] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  // Competing Offer Check State
  const [checkEmail, setCheckEmail] = useState('');
  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState<{
    authorized: boolean;
    candidateEmail: string;
    hasCompetingOffer: boolean;
    activeOfferCount: number;
    expiresAt: string;
  } | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);

  // Verification Decision Modal State
  const [verifyTarget, setVerifyTarget] = useState<OfferItem | null>(null);
  const [verificationNotes, setVerificationNotes] = useState('');
  const [deciding, setDeciding] = useState(false);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const res = await apiRequest<{ offers: OfferItem[] }>('/offers');
      setOffers(res.offers || []);
    } catch (err: unknown) {
      console.error('HR fetch error:', err);
      showToast('error', 'Fetch Error', 'Failed to retrieve organization offer records.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Issue Official Offer
  const handleIssueSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!candidateEmail.trim() || !candidateName.trim() || !roleTitle.trim() || !fixedComp) {
      showToast('error', 'Missing Fields', 'Please complete all mandatory offer fields.');
      return;
    }

    setIssuing(true);
    try {
      const fixed = parseFloat(fixedComp);
      const variable = parseFloat(variableComp) || 0;
      const total = fixed + variable;

      const formData = new FormData();
      formData.append('candidateEmail', candidateEmail.trim());
      formData.append('candidateName', candidateName.trim());
      formData.append('roleTitle', roleTitle.trim());
      formData.append('employmentType', employmentType);
      formData.append('fixedCompensation', fixed.toString());
      formData.append('variableCompensation', variable.toString());
      formData.append('totalCtc', total.toString());
      formData.append('issuedAt', new Date().toISOString());
      if (joiningDate) formData.append('joiningDate', joiningDate);
      if (selectedFile) formData.append('document', selectedFile);

      const res = await apiRequest<{ offer: OfferItem; duplicateWarning?: unknown[] }>('/offers/issue', {
        method: 'POST',
        body: formData,
      });

      showToast('success', 'Official Offer Issued', `Offer ID: ${res.offer.offerCode} verified and linked.`);
      if (res.duplicateWarning && res.duplicateWarning.length > 0) {
        showToast('warning', 'Duplicate Signal', 'System flagged potential overlapping offer for this candidate.');
      }

      setIssueModalOpen(false);
      setCandidateEmail('');
      setCandidateName('');
      setRoleTitle('');
      setFixedComp('');
      setVariableComp('0');
      setSelectedFile(null);
      fetchData();
    } catch (err: unknown) {
      showToast('error', 'Issuance Failed', err instanceof Error ? err.message : 'Failed to issue offer.');
    } finally {
      setIssuing(false);
    }
  };

  // Submit Verification Decision (Approve / Reject)
  const handleDecisionSubmit = async (decision: VerificationStatus) => {
    if (!verifyTarget) return;

    setDeciding(true);
    try {
      await apiRequest(`/offers/${verifyTarget.id}/verify-decision`, {
        method: 'POST',
        body: JSON.stringify({
          decision,
          notes: verificationNotes.trim() || undefined,
        }),
      });

      showToast('success', 'Decision Recorded', `Offer ${verifyTarget.offerCode} marked as ${decision}.`);
      setVerifyTarget(null);
      setVerificationNotes('');
      fetchData();
    } catch (err: unknown) {
      showToast('error', 'Decision Error', err instanceof Error ? err.message : 'Failed to record decision.');
    } finally {
      setDeciding(false);
    }
  };

  // Perform Consent-Gated Competing Offer Check
  const handleCompetingCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkEmail.trim()) return;

    setChecking(true);
    setCheckResult(null);
    setCheckError(null);

    try {
      const res = await apiRequest<{
        authorized: boolean;
        candidateEmail: string;
        hasCompetingOffer: boolean;
        activeOfferCount: number;
        expiresAt: string;
      }>('/consents/check-competing-offer', {
        method: 'POST',
        body: JSON.stringify({ candidateEmail: checkEmail.trim() }),
      });

      setCheckResult(res);
      showToast('success', 'Consent Verified', 'Authorized lookup executed and logged in audit trail.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Lookup failed.';
      setCheckError(msg);
      showToast('error', 'Access Restricted', msg);
    } finally {
      setChecking(false);
    }
  };

  // Lifecycle status change
  const handleStatusChange = async (offerId: string, status: OfferStatus) => {
    try {
      await apiRequest(`/offers/${offerId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      showToast('success', 'Offer Status Updated', `Status marked as ${status}.`);
      fetchData();
    } catch (err: unknown) {
      showToast('error', 'Update Failed', err instanceof Error ? err.message : 'Failed to update status.');
    }
  };

  // Filter offers
  const issuedOffers = offers.filter((o) => o.sourceType === 'HR_ISSUED');
  const verificationRequests = offers.filter((o) => o.sourceType === 'CANDIDATE_UPLOADED');

  const pendingVerificationCount = verificationRequests.filter(
    (o) => o.verificationStatus === 'PENDING_VERIFICATION'
  ).length;

  return (
    <AppLayout overrideRole="HR">
      <PageHeader
        title={`Recruitment Console: ${user?.fullName || 'HR Recruiter'}`}
        description={`Authorized recruitment operations for ${user?.organizationName || 'Verified Organization'}. Issue tamper-evident offers, adjudicate candidate submissions, and check competing offer status.`}
        badge={<Badge variant="default">HR Professional</Badge>}
        actions={
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={fetchData}
            >
              Refresh
            </Button>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => setIssueModalOpen(true)}
            >
              Issue Official Offer
            </Button>
          </div>
        }
      />

      {/* Organization Verification Notice Banner */}
      {user?.orgVerificationStatus === 'PENDING' && (
        <div className="mb-6 rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-900 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-600 mt-0.5 flex-shrink-0" />
          <div className="text-sm">
            <p className="font-semibold">Organization Verification Pending</p>
            <p className="text-xs text-amber-800 mt-0.5">
              Your company registration is currently under review by Platform Administrators. Full issuance and candidate query permissions will unlock upon approval.
            </p>
          </div>
        </div>
      )}

      {/* METRIC OVERVIEW CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6 mb-8">
        <Card className="shadow-subtle">
          <CardContent className="pt-6 flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Official Offers Issued
              </span>
              <div className="mt-1.5 text-2xl font-bold text-foreground">{issuedOffers.length}</div>
              <p className="text-xs text-muted-foreground mt-0.5">Cryptographically signed</p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-900 text-white">
              <Send className="h-5 w-5 text-accent" />
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-subtle">
          <CardContent className="pt-6 flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Verification Queue
              </span>
              <div className="mt-1.5 text-2xl font-bold text-amber-600">{pendingVerificationCount}</div>
              <p className="text-xs text-muted-foreground mt-0.5">Candidate requests pending</p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-subtle">
          <CardContent className="pt-6 flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Organization Status
              </span>
              <div className="mt-1.5 text-lg font-bold text-emerald-600">
                {user?.orgVerificationStatus || 'VERIFIED'}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">CIN registered &amp; approved</p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Building2 className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* TABS HEADER */}
      <div className="flex border-b border-border/60 mb-6 gap-2">
        <button
          type="button"
          onClick={() => setSearchParams({ tab: 'issued' })}
          className={`pb-3 px-4 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === 'issued'
              ? 'border-accent text-accent'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          Issued Offers Ledger ({issuedOffers.length})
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
          Candidate Verification Requests ({verificationRequests.length})
        </button>
        <button
          type="button"
          onClick={() => setSearchParams({ tab: 'competing' })}
          className={`pb-3 px-4 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === 'competing'
              ? 'border-accent text-accent'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          Consent-Gated Competing Check
        </button>
      </div>

      {isLoading ? (
        <div className="py-16 text-center">
          <Spinner size="lg" />
          <p className="mt-3 text-sm text-muted-foreground">Loading recruitment console data...</p>
        </div>
      ) : activeTab === 'issued' ? (
        /* ISSUED OFFERS TABLE */
        <Card className="shadow-card">
          <CardHeader>
            <CardTitle>Official Organization Offers</CardTitle>
            <CardDescription>
              Ledger of authentic offers issued by your team. All records are verifiable by Offer ID.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Unique Offer Code</TableHead>
                  <TableHead>Candidate</TableHead>
                  <TableHead>Role Title</TableHead>
                  <TableHead>Total Package</TableHead>
                  <TableHead>Candidate Response</TableHead>
                  <TableHead>Issued On</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {issuedOffers.length > 0 ? (
                  issuedOffers.map((o) => (
                    <TableRow key={o.id}>
                      <TableCell className="font-mono font-medium text-navy-950">
                        {o.offerCode}
                      </TableCell>
                      <TableCell>
                        <div className="font-semibold text-foreground">{o.candidateName || 'Candidate'}</div>
                        <div className="text-xs text-muted-foreground">{o.candidateEmail}</div>
                      </TableCell>
                      <TableCell>
                        <span className="font-medium text-foreground">{o.roleTitle}</span>
                        <div className="text-[11px] text-muted-foreground">{o.employmentType}</div>
                      </TableCell>
                      <TableCell className="font-semibold text-foreground text-sm">
                        {formatCurrency(o.totalCtc, o.currency)}
                      </TableCell>
                      <TableCell>
                        <OfferStatusBadge status={o.offerStatus} />
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatDate(o.issuedAt)}
                      </TableCell>
                      <TableCell className="text-right space-x-1">
                        {o.offerStatus === 'ACCEPTED' && (
                          <Button
                            variant="primary"
                            size="sm"
                            className="bg-emerald-600 hover:bg-emerald-700 text-xs"
                            onClick={() => handleStatusChange(o.id, 'JOINED')}
                          >
                            Confirm Joined
                          </Button>
                        )}
                        {o.offerStatus !== 'WITHDRAWN' && o.offerStatus !== 'JOINED' && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-xs text-destructive hover:bg-destructive/10"
                            onClick={() => handleStatusChange(o.id, 'WITHDRAWN')}
                          >
                            Withdraw
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                      No offers issued yet. Click &ldquo;Issue Official Offer&rdquo; to issue your first verified letter.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : activeTab === 'verifications' ? (
        /* CANDIDATE VERIFICATION REQUESTS TABLE */
        <Card className="shadow-card">
          <CardHeader>
            <CardTitle>Candidate Verification Inquiries</CardTitle>
            <CardDescription>
              Review offer letters submitted by candidates claiming to have received an offer from your company.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Candidate</TableHead>
                  <TableHead>Claimed Role</TableHead>
                  <TableHead>Claimed Package</TableHead>
                  <TableHead>Current State</TableHead>
                  <TableHead>Submitted On</TableHead>
                  <TableHead className="text-right">Adjudicate</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {verificationRequests.length > 0 ? (
                  verificationRequests.map((req) => (
                    <TableRow key={req.id}>
                      <TableCell>
                        <div className="font-semibold text-foreground">{req.candidateName || 'Candidate'}</div>
                        <div className="text-xs text-muted-foreground">{req.candidateEmail}</div>
                      </TableCell>
                      <TableCell className="font-medium text-foreground">
                        {req.roleTitle}
                      </TableCell>
                      <TableCell className="font-semibold text-foreground text-sm">
                        {formatCurrency(req.totalCtc, req.currency)}
                      </TableCell>
                      <TableCell>
                        <VerificationStatusBadge status={req.verificationStatus} />
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatDate(req.createdAt || req.issuedAt)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setVerifyTarget(req)}
                        >
                          Review &amp; Verify
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-12 text-muted-foreground">
                      No pending candidate verification requests.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : (
        /* COMPETING OFFER CHECK TAB (STRICT CONSENT ENFORCEMENT) */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2">
            <Card className="shadow-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Lock className="h-5 w-5 text-accent" /> Consent-Gated Competing Offer Verification
                </CardTitle>
                <CardDescription>
                  Verify if a prospective candidate holds another competing or accepted offer. Queries are strictly blocked unless active candidate consent exists.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCompetingCheck} className="space-y-4">
                  <div>
                    <Label htmlFor="check-cand-email" required>Candidate Email Address</Label>
                    <Input
                      id="check-cand-email"
                      type="email"
                      required
                      placeholder="e.g. candidate@trusthire.io"
                      value={checkEmail}
                      onChange={(e) => setCheckEmail(e.target.value)}
                    />
                    <p className="mt-1 text-xs text-muted-foreground">
                      Try <code>candidate@trusthire.io</code> (has active consent grant in demo).
                    </p>
                  </div>

                  <Button
                    type="submit"
                    variant="primary"
                    isLoading={checking}
                    leftIcon={<Eye className="h-4 w-4" />}
                  >
                    Check Competing Offer Status
                  </Button>
                </form>

                {/* Error / Consent Missing Banner */}
                {checkError && (
                  <div className="mt-6 rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-destructive">
                    <div className="flex items-start gap-2.5">
                      <AlertTriangle className="h-5 w-5 flex-shrink-0 mt-0.5" />
                      <div className="text-xs sm:text-sm">
                        <p className="font-semibold">Access Prohibited: Consent Required</p>
                        <p className="mt-0.5 opacity-90">{checkError}</p>
                        <p className="mt-2 text-xs">
                          In compliance with candidate privacy regulations, you cannot view whether a candidate holds another offer until they explicitly authorize your company in their Consent Manager.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Authorized Result Banner */}
                {checkResult && (
                  <div className="mt-6 rounded-lg border border-emerald-200 bg-emerald-50/80 p-5 text-emerald-950">
                    <div className="flex items-start gap-3">
                      <CheckCircle2 className="h-6 w-6 text-emerald-600 flex-shrink-0 mt-0.5" />
                      <div className="space-y-2 text-sm">
                        <div>
                          <p className="font-bold text-base text-emerald-950">
                            Authorized Verification Succeeded
                          </p>
                          <p className="text-xs text-emerald-800">
                            Candidate granted active permission for competing offer existence queries.
                          </p>
                        </div>

                        <div className="rounded-md border border-emerald-300 bg-white p-3 space-y-1.5 text-xs text-foreground">
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Candidate Email:</span>
                            <span className="font-mono font-semibold">{checkResult.candidateEmail}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Holds Other Active/Accepted Offer:</span>
                            <span className={`font-bold ${checkResult.hasCompetingOffer ? 'text-amber-600' : 'text-emerald-600'}`}>
                              {checkResult.hasCompetingOffer ? 'YES (Competing Offer Exists)' : 'NO (No Competing Offers)'}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Verified Offer Count:</span>
                            <span className="font-semibold">{checkResult.activeOfferCount}</span>
                          </div>
                          <div className="flex justify-between border-t border-border pt-1.5 text-[11px] text-muted-foreground">
                            <span>Consent Valid Until:</span>
                            <span>{formatDate(checkResult.expiresAt)}</span>
                          </div>
                        </div>

                        <p className="text-[11px] text-emerald-800">
                          Notice: Detailed compensation numbers and competing employer names remain masked under scope restrictions. This query has been logged to the candidate&apos;s audit ledger.
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Lock className="h-4 w-4 text-accent" /> Privacy Safeguard
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs text-muted-foreground leading-relaxed">
                <p>
                  TrustHire strictly prevents unsolicited background snooping. Every query executes against an active, cryptographic <code>ConsentGrant</code> record.
                </p>
                <p>
                  Any unauthorized lookup attempts are logged as access violations in the immutable compliance audit ledger.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* MODAL 1: ISSUE OFFICIAL OFFER */}
      <Dialog
        isOpen={issueModalOpen}
        onClose={() => setIssueModalOpen(false)}
        title="Issue Official Verified Offer"
        description="Issue an official offer on behalf of your organization. A unique Offer ID and cryptographic SHA-256 digest will be generated."
      >
        <form onSubmit={handleIssueSubmit} className="space-y-4 text-sm mt-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="cand-email" required>Candidate Email</Label>
              <Input
                id="cand-email"
                type="email"
                required
                placeholder="candidate@university.edu"
                value={candidateEmail}
                onChange={(e) => setCandidateEmail(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="cand-name" required>Candidate Full Name</Label>
              <Input
                id="cand-name"
                required
                placeholder="Alex Morgan"
                value={candidateName}
                onChange={(e) => setCandidateName(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="issue-role" required>Role Title</Label>
              <Input
                id="issue-role"
                required
                placeholder="Software Development Engineer"
                value={roleTitle}
                onChange={(e) => setRoleTitle(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="issue-type" required>Employment Type</Label>
              <Select
                id="issue-type"
                value={employmentType}
                onChange={(e) => setEmploymentType(e.target.value)}
                options={[
                  { value: 'FULL_TIME', label: 'Full Time' },
                  { value: 'INTERNSHIP', label: 'Internship' },
                  { value: 'CONTRACT', label: 'Contract' },
                ]}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="issue-fixed" required>Fixed Base (INR)</Label>
              <Input
                id="issue-fixed"
                type="number"
                required
                min="0"
                placeholder="1600000"
                value={fixedComp}
                onChange={(e) => setFixedComp(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="issue-var">Variable Incentive (INR)</Label>
              <Input
                id="issue-var"
                type="number"
                min="0"
                placeholder="200000"
                value={variableComp}
                onChange={(e) => setVariableComp(e.target.value)}
              />
            </div>
          </div>

          <div>
            <Label htmlFor="issue-joining">Expected Joining Date</Label>
            <Input
              id="issue-joining"
              type="date"
              value={joiningDate}
              onChange={(e) => setJoiningDate(e.target.value)}
            />
          </div>

          <div>
            <Label htmlFor="issue-doc">Upload Official PDF Letter</Label>
            <input
              id="issue-doc"
              type="file"
              accept=".pdf"
              onChange={(e) => {
                if (e.target.files && e.target.files[0]) {
                  setSelectedFile(e.target.files[0]);
                }
              }}
              className="mt-1 block w-full text-xs text-muted-foreground file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-secondary file:text-foreground hover:file:bg-secondary/80"
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setIssueModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={issuing} leftIcon={<Send className="h-4 w-4" />}>
              Issue Verified Offer
            </Button>
          </DialogFooter>
        </form>
      </Dialog>

      {/* MODAL 2: VERIFICATION ADJUDICATION */}
      <Dialog
        isOpen={!!verifyTarget}
        onClose={() => setVerifyTarget(null)}
        title={verifyTarget ? `Verify Claim: ${verifyTarget.roleTitle}` : 'Verify Claim'}
        description="Review the candidate-submitted offer and confirm or reject its authenticity."
      >
        {verifyTarget && (
          <div className="space-y-4 text-sm mt-2">
            <div className="rounded border p-3 bg-secondary/20 space-y-1">
              <p><strong>Candidate:</strong> {verifyTarget.candidateName} ({verifyTarget.candidateEmail})</p>
              <p><strong>Claimed CTC:</strong> {formatCurrency(verifyTarget.totalCtc, verifyTarget.currency)}</p>
              <p><strong>Claimed Issue Date:</strong> {formatDate(verifyTarget.issuedAt)}</p>
              <p className="font-mono text-xs text-muted-foreground">Digest: {verifyTarget.documentHash}</p>
            </div>

            <div>
              <Label htmlFor="verify-notes">Adjudication / Verification Notes</Label>
              <textarea
                id="verify-notes"
                rows={3}
                placeholder="State confirmation reference or reason for rejection..."
                value={verificationNotes}
                onChange={(e) => setVerificationNotes(e.target.value)}
                className="flex w-full rounded-md border border-input bg-card px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 transition-colors"
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="destructive"
                isLoading={deciding}
                onClick={() => handleDecisionSubmit('REJECTED')}
              >
                Reject Claim
              </Button>
              <Button
                type="button"
                variant="primary"
                className="bg-emerald-600 hover:bg-emerald-700"
                isLoading={deciding}
                onClick={() => handleDecisionSubmit('VERIFIED')}
              >
                Confirm Verified
              </Button>
            </DialogFooter>
          </div>
        )}
      </Dialog>
    </AppLayout>
  );
}
