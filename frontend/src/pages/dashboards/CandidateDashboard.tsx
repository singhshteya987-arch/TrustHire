import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  FileText,
  Upload,
  CheckCircle2,
  ShieldCheck,
  Lock,
  AlertTriangle,
  Eye,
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
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Spinner } from '@/components/ui/spinner';
import { OfferStatusBadge, VerificationStatusBadge } from '@/components/common/StatusBadge';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/utils';
import { OfferItem, ConsentItem, OfferStatus } from '@/types';

export function CandidateDashboard() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'offers';

  const [offers, setOffers] = useState<OfferItem[]>([]);
  const [consents, setConsents] = useState<ConsentItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Upload Modal State
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [companyName, setCompanyName] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [fixedComp, setFixedComp] = useState('');
  const [variableComp, setVariableComp] = useState('0');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  // Grant Consent Modal State
  const [consentModalOpen, setConsentModalOpen] = useState(false);
  const [grantingConsent, setGrantingConsent] = useState(false);
  const [granteeOrgName, setGranteeOrgName] = useState('');
  const [consentPurpose, setConsentPurpose] = useState('');
  const [availableOrgs, setAvailableOrgs] = useState<{ id: string; tradeName: string }[]>([]);

  // Revoke Dialog State
  const [revokeTargetId, setRevokeTargetId] = useState<string | null>(null);

  // Selected Offer View Modal
  const [selectedOffer, setSelectedOffer] = useState<OfferItem | null>(null);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [offerRes, consentRes] = await Promise.all([
        apiRequest<{ offers: OfferItem[] }>('/offers'),
        apiRequest<{ grants: ConsentItem[] }>('/consents'),
      ]);
      setOffers(offerRes.offers || []);
      setConsents(consentRes.grants || []);
    } catch (err: unknown) {
      console.error('Candidate data error:', err);
      showToast('error', 'Sync Failed', 'Could not refresh offer records.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fetch verified orgs for consent dropdown
  const loadVerifiedOrgs = async () => {
    try {
      const res = await apiRequest<{ organizations: { id: string; tradeName: string }[] }>('/consents/organizations');
      if (res.organizations && res.organizations.length > 0) {
        setAvailableOrgs(res.organizations);
      } else {
        setAvailableOrgs([
          { id: 'org-acme-101', tradeName: 'Acme Technologies Ltd.' },
        ]);
      }
    } catch {
      setAvailableOrgs([
        { id: 'org-acme-101', tradeName: 'Acme Technologies Ltd.' },
      ]);
    }
  };

  // Upload Offer
  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim() || !roleTitle.trim() || !fixedComp) {
      showToast('error', 'Missing Data', 'Please fill in all mandatory compensation fields.');
      return;
    }

    setUploading(true);
    try {
      const fixed = parseFloat(fixedComp);
      const variable = parseFloat(variableComp) || 0;
      const total = fixed + variable;

      const formData = new FormData();
      formData.append('companyName', companyName.trim());
      formData.append('roleTitle', roleTitle.trim());
      formData.append('fixedCompensation', fixed.toString());
      formData.append('variableCompensation', variable.toString());
      formData.append('totalCtc', total.toString());
      formData.append('issuedAt', new Date().toISOString());

      if (selectedFile) {
        formData.append('document', selectedFile);
      }

      const res = await apiRequest<{ offer: OfferItem; duplicateWarning?: unknown[] }>('/offers/upload', {
        method: 'POST',
        body: formData,
      });

      showToast('success', 'Offer Uploaded', `Offer registered with ID: ${res.offer.offerCode}`);
      if (res.duplicateWarning && res.duplicateWarning.length > 0) {
        showToast('warning', 'Duplicate Flag Detected', 'A matching offer hash or role was detected. Flagged for review.');
      }

      setUploadModalOpen(false);
      setCompanyName('');
      setRoleTitle('');
      setFixedComp('');
      setVariableComp('0');
      setSelectedFile(null);
      fetchData();
    } catch (err: unknown) {
      showToast('error', 'Upload Failed', err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  // Status Transition (Accept, Decline, Withdraw)
  const handleStatusChange = async (offerId: string, status: OfferStatus) => {
    try {
      await apiRequest(`/offers/${offerId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      showToast('success', 'Status Updated', `Offer status changed to ${status}.`);
      fetchData();
    } catch (err: unknown) {
      showToast('error', 'Status Change Failed', err instanceof Error ? err.message : 'Failed to update status.');
    }
  };

  // Grant Consent
  const handleGrantConsentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!granteeOrgName || !consentPurpose.trim()) {
      showToast('error', 'Missing Fields', 'Please select an organization and state the verification purpose.');
      return;
    }

    setGrantingConsent(true);
    try {
      await apiRequest('/consents', {
        method: 'POST',
        body: JSON.stringify({
          granteeOrganizationId: granteeOrgName,
          scopes: ['OFFER_EXISTENCE', 'OFFER_STATUS'],
          purpose: consentPurpose.trim(),
          durationDays: 30,
        }),
      });

      showToast('success', 'Consent Granted', 'Employer is now authorized to verify competing offer existence for 30 days.');
      setConsentModalOpen(false);
      setConsentPurpose('');
      fetchData();
    } catch (err: unknown) {
      showToast('error', 'Consent Error', err instanceof Error ? err.message : 'Failed to grant consent.');
    } finally {
      setGrantingConsent(false);
    }
  };

  // Revoke Consent
  const handleRevokeConsent = async () => {
    if (!revokeTargetId) return;

    try {
      await apiRequest(`/consents/${revokeTargetId}/revoke`, {
        method: 'PATCH',
      });
      showToast('warning', 'Consent Revoked', 'Employer access to your offer records was terminated immediately.');
      setRevokeTargetId(null);
      fetchData();
    } catch (err: unknown) {
      showToast('error', 'Revocation Failed', err instanceof Error ? err.message : 'Could not revoke consent.');
    }
  };

  const verifiedOffersCount = offers.filter((o) => o.verificationStatus === 'VERIFIED').length;
  const activeConsentsCount = consents.filter((c) => c.status === 'ACTIVE').length;

  return (
    <AppLayout overrideRole="CANDIDATE">
      <PageHeader
        title={`Welcome, ${user?.fullName || 'Candidate'}`}
        description="Your secure candidate vault. Track received and uploaded employment offers, inspect cryptographic verification, and manage employer data sharing consent."
        badge={<Badge variant="accent">Candidate Portal</Badge>}
        actions={
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={fetchData}
            >
              Sync Records
            </Button>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => setUploadModalOpen(true)}
            >
              Upload Offer Letter
            </Button>
          </div>
        }
      />

      {/* METRIC CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6 mb-8">
        <Card className="shadow-subtle">
          <CardContent className="pt-6 flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Total Offers Tracked
              </span>
              <div className="mt-1.5 text-2xl font-bold text-foreground">{offers.length}</div>
              <p className="text-xs text-muted-foreground mt-0.5">Recorded in your vault</p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent/10 text-accent">
              <FileText className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-subtle">
          <CardContent className="pt-6 flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Verified by Employers
              </span>
              <div className="mt-1.5 text-2xl font-bold text-emerald-600">{verifiedOffersCount}</div>
              <p className="text-xs text-muted-foreground mt-0.5">Cryptographically confirmed</p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-subtle">
          <CardContent className="pt-6 flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Active Consent Grants
              </span>
              <div className="mt-1.5 text-2xl font-bold text-navy-900">{activeConsentsCount}</div>
              <p className="text-xs text-muted-foreground mt-0.5">Revocable at any time</p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-50 text-navy-900">
              <Lock className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* TAB NAVIGATION */}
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
          My Offer Letters ({offers.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setSearchParams({ tab: 'consents' });
            loadVerifiedOrgs();
          }}
          className={`pb-3 px-4 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === 'consents'
              ? 'border-accent text-accent'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          Consent Manager ({consents.length})
        </button>
      </div>

      {isLoading ? (
        <div className="py-16 text-center">
          <Spinner size="lg" />
          <p className="mt-3 text-sm text-muted-foreground">Loading candidate offer records...</p>
        </div>
      ) : activeTab === 'offers' ? (
        /* OFFERS TABLE */
        <Card className="shadow-card">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Offer Documents &amp; Status</CardTitle>
              <CardDescription>
                View official offers and update your response (Accept, Decline, Withdraw).
              </CardDescription>
            </div>
            <Link to="/report-fraud">
              <Button variant="ghost" size="sm" leftIcon={<AlertTriangle className="h-3.5 w-3.5 text-amber-600" />}>
                Report Suspicious Offer
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Unique Offer Code</TableHead>
                  <TableHead>Organization &amp; Role</TableHead>
                  <TableHead>Total CTC</TableHead>
                  <TableHead>Offer Status</TableHead>
                  <TableHead>Verification</TableHead>
                  <TableHead>Issued Date</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {offers.length > 0 ? (
                  offers.map((offer) => (
                    <TableRow key={offer.id}>
                      <TableCell className="font-mono font-medium text-navy-950">
                        {offer.offerCode}
                      </TableCell>
                      <TableCell>
                        <div className="font-semibold text-foreground">{offer.companyName}</div>
                        <div className="text-xs text-muted-foreground">{offer.roleTitle} ({offer.employmentType})</div>
                      </TableCell>
                      <TableCell className="font-semibold text-foreground text-sm">
                        {formatCurrency(offer.totalCtc, offer.currency)}
                      </TableCell>
                      <TableCell>
                        <OfferStatusBadge status={offer.offerStatus} />
                      </TableCell>
                      <TableCell>
                        <VerificationStatusBadge status={offer.verificationStatus} />
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatDate(offer.issuedAt)}
                      </TableCell>
                      <TableCell className="text-right space-x-1">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setSelectedOffer(offer)}
                          title="View offer document & cryptographic hash"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </Button>

                        {/* Lifecycle action buttons */}
                        {offer.offerStatus === 'OFFERED' && (
                          <>
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => handleStatusChange(offer.id, 'ACCEPTED')}
                              className="bg-emerald-600 hover:bg-emerald-700"
                            >
                              Accept
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleStatusChange(offer.id, 'DECLINED')}
                              className="text-destructive hover:bg-destructive/10"
                            >
                              Decline
                            </Button>
                          </>
                        )}

                        {offer.offerStatus === 'ACCEPTED' && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleStatusChange(offer.id, 'WITHDRAWN')}
                            className="text-xs text-destructive hover:bg-destructive/10"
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
                      No offers in your vault yet. Upload an external offer or wait for an employer to issue one.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : (
        /* CONSENT MANAGER TAB */
        <Card className="shadow-card">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Candidate Consent Manager</CardTitle>
              <CardDescription>
                Control which employers are permitted to check whether you hold a competing offer or verify compensation.
              </CardDescription>
            </div>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<ShieldCheck className="h-4 w-4" />}
              onClick={() => {
                loadVerifiedOrgs();
                setConsentModalOpen(true);
              }}
            >
              Grant New Consent
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Authorized Organization</TableHead>
                  <TableHead>Permitted Scopes</TableHead>
                  <TableHead>Declared Purpose</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Valid Until</TableHead>
                  <TableHead className="text-right">Revocation</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {consents.length > 0 ? (
                  consents.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="font-semibold text-foreground">
                        {c.granteeOrganizationName}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {c.scopes.map((s) => (
                            <Badge key={s} variant="outline" className="text-[10px]">
                              {s.replace('_', ' ')}
                            </Badge>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground max-w-xs truncate">
                        {c.purpose}
                      </TableCell>
                      <TableCell>
                        <Badge variant={c.status === 'ACTIVE' ? 'success' : 'secondary'}>
                          {c.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground font-mono">
                        {formatDate(c.expiresAt)}
                      </TableCell>
                      <TableCell className="text-right">
                        {c.status === 'ACTIVE' ? (
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => setRevokeTargetId(c.id)}
                          >
                            Revoke Now
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground italic">Revoked</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-12 text-muted-foreground">
                      No active consent grants. Employers cannot view your competing offer status.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* MODAL 1: UPLOAD OFFER LETTER */}
      <Dialog
        isOpen={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        title="Upload External Offer Letter"
        description="Submit an offer letter received from a company. The document will be cryptographically hashed and submitted for authenticity verification."
      >
        <form onSubmit={handleUploadSubmit} className="space-y-4 text-sm mt-3">
          <div>
            <Label htmlFor="upload-company" required>Company / Employer Name</Label>
            <Input
              id="upload-company"
              required
              placeholder="e.g. Acme Technologies Ltd."
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
            />
          </div>

          <div>
            <Label htmlFor="upload-role" required>Job Title / Role</Label>
            <Input
              id="upload-role"
              required
              placeholder="e.g. Software Development Engineer"
              value={roleTitle}
              onChange={(e) => setRoleTitle(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="upload-fixed" required>Fixed Base (INR)</Label>
              <Input
                id="upload-fixed"
                type="number"
                required
                min="0"
                placeholder="1400000"
                value={fixedComp}
                onChange={(e) => setFixedComp(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="upload-var">Variable Bonus (INR)</Label>
              <Input
                id="upload-var"
                type="number"
                min="0"
                placeholder="200000"
                value={variableComp}
                onChange={(e) => setVariableComp(e.target.value)}
              />
            </div>
          </div>

          <div>
            <Label htmlFor="offer-file">Offer Letter Document (PDF)</Label>
            <input
              id="offer-file"
              type="file"
              accept=".pdf,.png,.jpg"
              onChange={(e) => {
                if (e.target.files && e.target.files[0]) {
                  setSelectedFile(e.target.files[0]);
                }
              }}
              className="mt-1 block w-full text-xs text-muted-foreground file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-secondary file:text-foreground hover:file:bg-secondary/80"
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setUploadModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={uploading} leftIcon={<Upload className="h-4 w-4" />}>
              Upload &amp; Hash
            </Button>
          </DialogFooter>
        </form>
      </Dialog>

      {/* MODAL 2: GRANT CONSENT */}
      <Dialog
        isOpen={consentModalOpen}
        onClose={() => setConsentModalOpen(false)}
        title="Grant Employer Verification Consent"
        description="Authorize a verified employer to query whether you hold an active competing offer. You can immediately revoke this consent at any time."
      >
        <form onSubmit={handleGrantConsentSubmit} className="space-y-4 text-sm mt-3">
          <div>
            <Label htmlFor="grant-org" required>Select Verified Employer</Label>
            <Select
              id="grant-org"
              required
              value={granteeOrgName}
              onChange={(e) => setGranteeOrgName(e.target.value)}
              options={[
                { value: '', label: 'Choose employer...' },
                ...availableOrgs.map((o) => ({ value: o.id, label: o.tradeName })),
              ]}
            />
          </div>

          <div>
            <Label htmlFor="grant-purpose" required>Verification Purpose</Label>
            <Input
              id="grant-purpose"
              required
              placeholder="e.g. Pre-joining competing offer status confirmation"
              value={consentPurpose}
              onChange={(e) => setConsentPurpose(e.target.value)}
            />
          </div>

          <div className="rounded-lg border border-border bg-secondary/30 p-3 text-xs text-muted-foreground space-y-1">
            <p className="font-semibold text-foreground">Permitted Permissions:</p>
            <p>&bull; <strong>OFFER_EXISTENCE:</strong> Employer can see whether you hold another offer (Yes/No).</p>
            <p>&bull; <strong>OFFER_STATUS:</strong> Employer can see if the other offer is Accepted or Joined.</p>
            <p>&bull; Exact CTC figures and other employer names remain confidential.</p>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setConsentModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={grantingConsent} leftIcon={<ShieldCheck className="h-4 w-4" />}>
              Grant 30-Day Consent
            </Button>
          </DialogFooter>
        </form>
      </Dialog>

      {/* MODAL 3: VIEW OFFER DOCUMENT DETAILS */}
      <Dialog
        isOpen={!!selectedOffer}
        onClose={() => setSelectedOffer(null)}
        title={selectedOffer ? `Offer ${selectedOffer.offerCode}` : 'Offer Details'}
        description="Verified record provenance and cryptographic hash"
      >
        {selectedOffer && (
          <div className="space-y-4 text-sm mt-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded border p-2.5 bg-secondary/20">
                <span className="text-xs text-muted-foreground">Employer</span>
                <p className="font-semibold text-foreground">{selectedOffer.companyName}</p>
              </div>
              <div className="rounded border p-2.5 bg-secondary/20">
                <span className="text-xs text-muted-foreground">Role</span>
                <p className="font-semibold text-foreground">{selectedOffer.roleTitle}</p>
              </div>
              <div className="rounded border p-2.5 bg-secondary/20">
                <span className="text-xs text-muted-foreground">Total Package</span>
                <p className="font-bold text-navy-950">{formatCurrency(selectedOffer.totalCtc, selectedOffer.currency)}</p>
              </div>
              <div className="rounded border p-2.5 bg-secondary/20">
                <span className="text-xs text-muted-foreground">Verification State</span>
                <div className="mt-0.5"><VerificationStatusBadge status={selectedOffer.verificationStatus} /></div>
              </div>
            </div>

            <div className="rounded-lg border border-border bg-card p-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-accent" /> SHA-256 Digest
              </span>
              <p className="font-mono text-xs text-foreground break-all bg-secondary/40 p-2 rounded mt-1 select-all">
                {selectedOffer.documentHash}
              </p>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setSelectedOffer(null)}>
                Close
              </Button>
            </DialogFooter>
          </div>
        )}
      </Dialog>

      {/* CONFIRM REVOCATION DIALOG */}
      <ConfirmDialog
        isOpen={!!revokeTargetId}
        onClose={() => setRevokeTargetId(null)}
        onConfirm={handleRevokeConsent}
        title="Immediately Revoke Employer Consent?"
        description="Are you sure? Once revoked, the employer will immediately be blocked from querying your competing offer status."
        confirmLabel="Yes, Revoke Access"
        isDestructive
      />
    </AppLayout>
  );
}
