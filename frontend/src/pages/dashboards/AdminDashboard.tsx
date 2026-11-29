import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ShieldAlert,
  Building2,
  Users,
  FileCheck2,
  Scale,
  RefreshCw,
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Dialog, DialogFooter } from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';
import { apiRequest } from '@/lib/api';
import { formatDate } from '@/lib/utils';
import { OrganizationItem, FraudReportItem, AuditLogItem } from '@/types';

interface AdminMetrics {
  totalUsers: number;
  candidatesCount: number;
  hrCount: number;
  companyCount: number;
  totalOrganizations: number;
  pendingOrgVerifications: number;
  verifiedOrganizations: number;
  totalOffers: number;
  verifiedOffers: number;
  openFraudReports: number;
  activeBlacklistCount: number;
  detectedDuplicates: number;
  totalAuditEvents: number;
}

export function AdminDashboard() {
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'orgs';

  const [metrics, setMetrics] = useState<AdminMetrics | null>(null);
  const [organizations, setOrganizations] = useState<OrganizationItem[]>([]);
  const [fraudReports, setFraudReports] = useState<FraudReportItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Adjudication Dialog State
  const [selectedReport, setSelectedReport] = useState<FraudReportItem | null>(null);
  const [adjudicationReason, setAdjudicationReason] = useState('');
  const [adjudicating, setAdjudicating] = useState(false);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [metricsRes, orgsRes, reportsRes, auditRes] = await Promise.all([
        apiRequest<{ metrics: AdminMetrics }>('/admin/metrics'),
        apiRequest<{ organizations: OrganizationItem[] }>('/admin/organizations'),
        apiRequest<{ reports: FraudReportItem[] }>('/fraud/reports'),
        apiRequest<{ logs: AuditLogItem[] }>('/admin/audit-logs'),
      ]);

      setMetrics(metricsRes.metrics);
      setOrganizations(orgsRes.organizations || []);
      setFraudReports(reportsRes.reports || []);
      setAuditLogs(auditRes.logs || []);
    } catch (err: unknown) {
      console.error('Admin fetch error:', err);
      showToast('error', 'Fetch Error', 'Failed to retrieve administrative records.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Approve / Reject Organization
  const handleOrgDecision = async (orgId: string, status: 'VERIFIED' | 'REJECTED') => {
    try {
      await apiRequest(`/admin/organizations/${orgId}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      showToast('success', 'Organization Status Updated', `Organization marked as ${status}.`);
      fetchData();
    } catch (err: unknown) {
      showToast('error', 'Verification Failed', err instanceof Error ? err.message : 'Failed to update org.');
    }
  };

  // Adjudicate Fraud Report
  const handleAdjudicateFraud = async (
    action: 'DISMISSED' | 'FORMAL_WARNING' | 'TEMPORARY_SUSPENSION' | 'PERMANENT_BLACKLIST'
  ) => {
    if (!selectedReport) return;
    if (!adjudicationReason.trim() || adjudicationReason.length < 10) {
      showToast('error', 'Rationale Required', 'A thorough written reason summary is mandatory for audit records.');
      return;
    }

    setAdjudicating(true);
    try {
      await apiRequest(`/fraud/reports/${selectedReport.id}/adjudicate`, {
        method: 'POST',
        body: JSON.stringify({
          action,
          reasonSummary: adjudicationReason.trim(),
        }),
      });

      showToast('success', 'Adjudication Complete', `Investigation resolved with outcome: ${action}.`);
      setSelectedReport(null);
      setAdjudicationReason('');
      fetchData();
    } catch (err: unknown) {
      showToast('error', 'Adjudication Error', err instanceof Error ? err.message : 'Failed to record ruling.');
    } finally {
      setAdjudicating(false);
    }
  };

  return (
    <AppLayout overrideRole="ADMIN">
      <PageHeader
        title="Platform Administration &amp; Governance"
        description="Oversee company legal verifications, adjudicate recruitment fraud dockets, enforce blacklist decisions, and inspect compliance audit ledgers."
        badge={<Badge variant="destructive">Platform Administrator</Badge>}
        actions={
          <Button
            variant="outline"
            size="sm"
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={fetchData}
          >
            Sync System Metrics
          </Button>
        }
      />

      {/* METRIC CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 sm:gap-6 mb-8">
        <Card className="shadow-subtle">
          <CardContent className="pt-6 flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Total Users
              </span>
              <div className="mt-1.5 text-2xl font-bold text-foreground">{metrics?.totalUsers || 0}</div>
              <p className="text-xs text-muted-foreground mt-0.5">
                {metrics?.candidatesCount || 0} Cand &bull; {metrics?.hrCount || 0} HR &bull; {metrics?.companyCount || 0} Org
              </p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent/10 text-accent">
              <Users className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-subtle">
          <CardContent className="pt-6 flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Pending Org Approvals
              </span>
              <div className="mt-1.5 text-2xl font-bold text-amber-600">
                {metrics?.pendingOrgVerifications || 0}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">CIN filings awaiting review</p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Building2 className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-subtle">
          <CardContent className="pt-6 flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Open Fraud Inquiries
              </span>
              <div className="mt-1.5 text-2xl font-bold text-destructive">
                {metrics?.openFraudReports || 0}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">Active investigation dockets</p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
              <ShieldAlert className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-subtle">
          <CardContent className="pt-6 flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Verified Offers Stored
              </span>
              <div className="mt-1.5 text-2xl font-bold text-emerald-600">
                {metrics?.verifiedOffers || 0}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">Immutable cryptographic records</p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <FileCheck2 className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* TABS HEADER */}
      <div className="flex border-b border-border/60 mb-6 gap-2">
        <button
          type="button"
          onClick={() => setSearchParams({ tab: 'orgs' })}
          className={`pb-3 px-4 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === 'orgs'
              ? 'border-accent text-accent'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          Company Verifications ({organizations.length})
        </button>
        <button
          type="button"
          onClick={() => setSearchParams({ tab: 'fraud' })}
          className={`pb-3 px-4 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === 'fraud'
              ? 'border-accent text-accent'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          Fraud Adjudication Dockets ({fraudReports.length})
        </button>
        <button
          type="button"
          onClick={() => setSearchParams({ tab: 'audit' })}
          className={`pb-3 px-4 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === 'audit'
              ? 'border-accent text-accent'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          Compliance Audit Log ({auditLogs.length})
        </button>
      </div>

      {isLoading ? (
        <div className="py-16 text-center">
          <Spinner size="lg" />
          <p className="mt-3 text-sm text-muted-foreground">Loading platform governance logs...</p>
        </div>
      ) : activeTab === 'orgs' ? (
        /* ORGANIZATION VERIFICATION TABLE */
        <Card className="shadow-card">
          <CardHeader>
            <CardTitle>Employer Legal Verification Filings</CardTitle>
            <CardDescription>
              Review corporate identity, legal entity name, and registration numbers (CIN/EIN) before granting official offer issuance rights.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Company Legal Entity</TableHead>
                  <TableHead>Registration CIN / EIN</TableHead>
                  <TableHead>Corporate Domain</TableHead>
                  <TableHead>Verification Status</TableHead>
                  <TableHead>Registered Date</TableHead>
                  <TableHead className="text-right">Administrative Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {organizations.map((o) => (
                  <TableRow key={o.id}>
                    <TableCell>
                      <div className="font-semibold text-foreground">{o.legalEntityName}</div>
                      <div className="text-xs text-muted-foreground">Trade Name: {o.tradeName}</div>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-navy-950 font-bold">
                      {o.registrationNumber}
                    </TableCell>
                    <TableCell className="text-xs font-mono text-muted-foreground">
                      {o.primaryEmailDomain}
                    </TableCell>
                    <TableCell>
                      <Badge variant={o.verificationStatus === 'VERIFIED' ? 'success' : o.verificationStatus === 'PENDING' ? 'warning' : 'destructive'}>
                        {o.verificationStatus}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDate(o.createdAt)}
                    </TableCell>
                    <TableCell className="text-right space-x-1">
                      {o.verificationStatus === 'PENDING' && (
                        <>
                          <Button
                            variant="primary"
                            size="sm"
                            className="bg-emerald-600 hover:bg-emerald-700 text-xs"
                            onClick={() => handleOrgDecision(o.id, 'VERIFIED')}
                          >
                            Approve CIN
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-xs text-destructive hover:bg-destructive/10"
                            onClick={() => handleOrgDecision(o.id, 'REJECTED')}
                          >
                            Reject
                          </Button>
                        </>
                      )}
                      {o.verificationStatus === 'VERIFIED' && (
                        <span className="text-xs text-emerald-700 font-semibold italic">Approved Legal Entity</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : activeTab === 'fraud' ? (
        /* FRAUD ADJUDICATION DOCKETS */
        <Card className="shadow-card">
          <CardHeader>
            <CardTitle>Fraud Reports &amp; Investigation Dockets</CardTitle>
            <CardDescription>
              Review evidentiary claims, inspect SHA-256 evidence digests, and issue legally binding administrative rulings.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Accused Entity</TableHead>
                  <TableHead>Target Type</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Reporter</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Filed On</TableHead>
                  <TableHead className="text-right">Adjudicate</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {fraudReports.length > 0 ? (
                  fraudReports.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell>
                        <div className="font-semibold text-foreground">{r.targetEntityName}</div>
                        <div className="text-xs font-mono text-muted-foreground">{r.targetEntityIdentifier}</div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">{r.targetType}</Badge>
                      </TableCell>
                      <TableCell className="text-xs font-medium text-foreground">
                        {r.category.replace('_', ' ')}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {r.reporterEmail}
                      </TableCell>
                      <TableCell>
                        <Badge variant={r.status === 'ADJUDICATED_FRAUD' ? 'destructive' : r.status === 'SUBMITTED' ? 'warning' : 'secondary'}>
                          {r.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground font-mono">
                        {formatDate(r.createdAt)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setSelectedReport(r);
                            setAdjudicationReason('');
                          }}
                        >
                          Review Docket
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                      No fraud reports on file.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : (
        /* AUDIT LOG TRAIL */
        <Card className="shadow-card">
          <CardHeader>
            <CardTitle>Immutable Compliance Audit Trail</CardTitle>
            <CardDescription>
              Tamper-evident record of all security-sensitive events, offer status changes, and consent access operations.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Timestamp</TableHead>
                  <TableHead>Actor &amp; Role</TableHead>
                  <TableHead>Security Action</TableHead>
                  <TableHead>Target Entity</TableHead>
                  <TableHead>Outcome</TableHead>
                  <TableHead className="text-right">Metadata Context</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {auditLogs.slice(0, 50).map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="font-mono text-xs text-muted-foreground whitespace-nowrap">
                      {formatDate(log.timestamp)}
                    </TableCell>
                    <TableCell>
                      <div className="font-medium text-xs text-foreground">{log.actorEmail || 'System Core'}</div>
                      <Badge variant="outline" className="text-[10px] mt-0.5">{log.actorRole}</Badge>
                    </TableCell>
                    <TableCell className="font-semibold text-xs text-navy-950 font-mono">
                      {log.action}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {log.entityType} ({log.entityId})
                    </TableCell>
                    <TableCell>
                      <Badge variant={log.outcome === 'SUCCESS' ? 'success' : log.outcome === 'DENIED' ? 'warning' : 'destructive'} className="text-[10px]">
                        {log.outcome}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right text-[11px] font-mono text-muted-foreground max-w-xs truncate">
                      {log.metadata ? JSON.stringify(log.metadata) : '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* ADJUDICATION DIALOG */}
      <Dialog
        isOpen={!!selectedReport}
        onClose={() => setSelectedReport(null)}
        title={selectedReport ? `Adjudicate: ${selectedReport.targetEntityName}` : 'Adjudicate Report'}
        description="Evaluate evidence and record formal administrative sanction or dismissal."
      >
        {selectedReport && (
          <div className="space-y-4 text-sm mt-2">
            <div className="rounded border p-3 bg-secondary/20 space-y-1 text-xs">
              <p><strong>Accused Party:</strong> {selectedReport.targetEntityName} ({selectedReport.targetEntityIdentifier})</p>
              <p><strong>Allegation:</strong> {selectedReport.category}</p>
              <p><strong>Factual Statement:</strong> {selectedReport.description}</p>
              {selectedReport.evidenceFiles && selectedReport.evidenceFiles.length > 0 && (
                <div className="mt-2 border-t border-border pt-1">
                  <strong>Attached Evidence Checksums:</strong>
                  {selectedReport.evidenceFiles.map((f, i) => (
                    <div key={i} className="font-mono text-[11px] text-muted-foreground mt-0.5">
                      &bull; {f.filename} (sha256:{f.fileHash.substring(0, 16)}...)
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <Label htmlFor="adj-reason" required>Administrative Findings &amp; Rationale</Label>
              <textarea
                id="adj-reason"
                rows={3}
                required
                placeholder="State the evidence-backed justification for this administrative ruling..."
                value={adjudicationReason}
                onChange={(e) => setAdjudicationReason(e.target.value)}
                className="flex w-full rounded-md border border-input bg-card px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 transition-colors"
              />
            </div>

            <DialogFooter className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => handleAdjudicateFraud('DISMISSED')}
                disabled={adjudicating}
              >
                Dismiss Complaint
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => handleAdjudicateFraud('FORMAL_WARNING')}
                disabled={adjudicating}
              >
                Issue Formal Warning
              </Button>
              <Button
                type="button"
                variant="destructive"
                isLoading={adjudicating}
                onClick={() => handleAdjudicateFraud('PERMANENT_BLACKLIST')}
                leftIcon={<Scale className="h-4 w-4" />}
              >
                Confirm Blacklist
              </Button>
            </DialogFooter>
          </div>
        )}
      </Dialog>
    </AppLayout>
  );
}
