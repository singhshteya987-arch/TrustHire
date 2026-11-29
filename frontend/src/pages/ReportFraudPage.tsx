import React, { useState, useEffect } from 'react';
import {
  AlertTriangle,
  Upload,
  CheckCircle2,
  Scale,
  Building2,
  UserX,
} from 'lucide-react';
import { Container } from '@/components/layout/Container';
import { PublicNavbar } from '@/components/layout/PublicNavbar';
import { Footer } from '@/components/layout/Footer';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/lib/api';
import { formatDate } from '@/lib/utils';
import { BlacklistRecord } from '@/types';

export function ReportFraudPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<'report' | 'blacklist'>('report');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedReportId, setSubmittedReportId] = useState<string | null>(null);

  // Form State
  const [targetType, setTargetType] = useState<'ORGANIZATION' | 'HR_PROFESSIONAL' | 'CANDIDATE'>('ORGANIZATION');
  const [targetEntityName, setTargetEntityName] = useState('');
  const [targetEntityIdentifier, setTargetEntityIdentifier] = useState('');
  const [category, setCategory] = useState('FAKE_OFFER_LETTER');
  const [description, setDescription] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  // Blacklist Records State
  const [blacklistRecords, setBlacklistRecords] = useState<BlacklistRecord[]>([]);

  useEffect(() => {
    apiRequest<{ records: BlacklistRecord[] }>('/fraud/blacklist')
      .then((res) => setBlacklistRecords(res.records || []))
      .catch((err) => console.error('Blacklist fetch error:', err));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!user) {
      showToast('error', 'Authentication Required', 'Please log in to submit a verified fraud investigation report.');
      return;
    }

    if (!targetEntityName.trim() || !targetEntityIdentifier.trim() || description.trim().length < 10) {
      showToast('error', 'Incomplete Form', 'Please provide target details and a thorough factual description.');
      return;
    }

    setIsSubmitting(true);

    try {
      const formData = new FormData();
      formData.append('targetType', targetType);
      formData.append('targetEntityName', targetEntityName.trim());
      formData.append('targetEntityIdentifier', targetEntityIdentifier.trim());
      formData.append('category', category);
      formData.append('description', description.trim());

      if (selectedFile) {
        formData.append('evidence', selectedFile);
      }

      const res = await apiRequest<{ report: { id: string } }>('/fraud/reports', {
        method: 'POST',
        body: formData,
      });

      setSubmittedReportId(res.report.id);
      showToast('success', 'Investigation Opened', 'Your report has been queued for administrative adjudication.');
    } catch (err: unknown) {
      showToast('error', 'Submission Failed', err instanceof Error ? err.message : 'Failed to submit fraud report.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <PublicNavbar />

      <main className="flex-1 py-10 sm:py-16">
        <Container size="default">
          <PageHeader
            title="Fraud Reporting &amp; Blacklist Registry"
            description="Protect the recruiting ecosystem against forged documents, recruiter impersonation, advance fee demands, and credential tampering."
            badge={<Badge variant="destructive">Due Process Protected</Badge>}
            actions={
              <div className="flex gap-2">
                <Button
                  variant={activeTab === 'report' ? 'primary' : 'outline'}
                  size="sm"
                  onClick={() => setActiveTab('report')}
                  leftIcon={<AlertTriangle className="h-4 w-4" />}
                >
                  File Fraud Report
                </Button>
                <Button
                  variant={activeTab === 'blacklist' ? 'primary' : 'outline'}
                  size="sm"
                  onClick={() => setActiveTab('blacklist')}
                  leftIcon={<Scale className="h-4 w-4" />}
                >
                  Confirmed Blacklist Registry
                </Button>
              </div>
            }
          />

          {/* Due Process Safeguard Notice */}
          <div className="mb-8 rounded-xl border border-border bg-card p-4 sm:p-5 shadow-subtle flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
                <Scale className="h-5 w-5" />
              </div>
              <div>
                <h4 className="font-semibold text-foreground text-sm">
                  Constitutional Fair Hearing &amp; Non-Defamation Policy
                </h4>
                <p className="text-xs text-muted-foreground mt-0.5 max-w-3xl leading-relaxed">
                  A report alone <strong>never</strong> causes automated blacklisting. TrustHire mandates administrative inquiry, evidence verification, and an opportunity for the accused entity to respond before formal sanctions or public registry publication.
                </p>
              </div>
            </div>
          </div>

          {activeTab === 'report' ? (
            submittedReportId ? (
              <Card className="border-emerald-200 bg-emerald-50/40 p-8 text-center max-w-xl mx-auto shadow-card">
                <CheckCircle2 className="h-12 w-12 text-emerald-600 mx-auto mb-3" />
                <h3 className="text-xl font-bold text-emerald-950">Investigation Docket Opened</h3>
                <p className="text-sm text-emerald-800 mt-2">
                  Your report has been assigned reference ID:
                </p>
                <div className="my-3 font-mono text-sm bg-white p-2.5 rounded border border-emerald-300 font-bold text-navy-900 inline-block">
                  {submittedReportId}
                </div>
                <p className="text-xs text-emerald-700 leading-relaxed max-w-md mx-auto">
                  A Platform Administrator will evaluate the cryptographic signatures and evidence submitted. The accused party will be served notice to respond before any formal blacklist determinations.
                </p>
                <div className="mt-6 flex justify-center gap-3">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSubmittedReportId(null);
                      setTargetEntityName('');
                      setTargetEntityIdentifier('');
                      setDescription('');
                      setSelectedFile(null);
                    }}
                  >
                    File Another Report
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => setActiveTab('blacklist')}
                  >
                    View Blacklist Registry
                  </Button>
                </div>
              </Card>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Reporting Form */}
                <div className="lg:col-span-2">
                  <Card className="shadow-card">
                    <CardHeader>
                      <CardTitle>Submit Incident Report</CardTitle>
                      <CardDescription>
                        Provide factual details and attach digital evidence (emails, payment demands, screenshots).
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <form onSubmit={handleSubmit} className="space-y-5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <Label htmlFor="target-type" required>
                              Subject Under Investigation
                            </Label>
                            <Select
                              id="target-type"
                              value={targetType}
                              onChange={(e) => setTargetType(e.target.value as 'ORGANIZATION' | 'HR_PROFESSIONAL' | 'CANDIDATE')}
                              options={[
                                { value: 'ORGANIZATION', label: 'Company / Employer / Agency' },
                                { value: 'HR_PROFESSIONAL', label: 'Individual Recruiter / HR' },
                                { value: 'CANDIDATE', label: 'Candidate (Credential Tampering)' },
                              ]}
                            />
                          </div>

                          <div>
                            <Label htmlFor="fraud-category" required>
                              Misconduct Category
                            </Label>
                            <Select
                              id="fraud-category"
                              value={category}
                              onChange={(e) => setCategory(e.target.value)}
                              options={[
                                { value: 'FAKE_OFFER_LETTER', label: 'Forged / Fabricated Offer Letter' },
                                { value: 'IMPERSONATION', label: 'Recruiter or Brand Impersonation' },
                                { value: 'ADVANCE_FEE_DEMAND', label: 'Advance Payment / Training Deposit Demand' },
                                { value: 'COMPENSATION_MISREPRESENTATION', label: 'Deceptive CTC / Term Alteration' },
                                { value: 'FORGED_CREDENTIALS', label: 'Candidate Forged Experience / Degrees' },
                                { value: 'OTHER', label: 'Other Fraudulent Hiring Practice' },
                              ]}
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <Label htmlFor="target-name" required>
                              Accused Entity / Person Name
                            </Label>
                            <Input
                              id="target-name"
                              placeholder="e.g. Acme Recruitment Services Pvt Ltd"
                              value={targetEntityName}
                              onChange={(e) => setTargetEntityName(e.target.value)}
                              leftIcon={<Building2 className="h-4 w-4" />}
                            />
                          </div>

                          <div>
                            <Label htmlFor="target-identifier" required>
                              Contact Identifier (Email, Website or CIN)
                            </Label>
                            <Input
                              id="target-identifier"
                              placeholder="e.g. hr@acme-fake-domain.top or CIN"
                              value={targetEntityIdentifier}
                              onChange={(e) => setTargetEntityIdentifier(e.target.value)}
                              leftIcon={<UserX className="h-4 w-4" />}
                            />
                          </div>
                        </div>

                        <div>
                          <Label htmlFor="incident-desc" required>
                            Factual Statement &amp; Sequence of Events
                          </Label>
                          <textarea
                            id="incident-desc"
                            rows={4}
                            required
                            placeholder="Detail the incident: date, communication channel, exact demand made, offer letter references, or payment requests..."
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            className="flex w-full rounded-md border border-input bg-card px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 transition-colors"
                          />
                        </div>

                        {/* Evidence Upload */}
                        <div>
                          <Label htmlFor="evidence-file">
                            Digital Evidence Upload (PDF, Screenshots, Receipts)
                          </Label>
                          <div className="mt-1 flex justify-center rounded-lg border border-dashed border-border px-6 pt-5 pb-6 bg-secondary/20">
                            <div className="space-y-1 text-center">
                              <Upload className="mx-auto h-8 w-8 text-muted-foreground" />
                              <div className="flex text-sm text-muted-foreground justify-center">
                                <label
                                  htmlFor="evidence-file"
                                  className="relative cursor-pointer rounded-md font-semibold text-accent hover:text-accent-hover focus-within:outline-none"
                                >
                                  <span>Upload evidence file</span>
                                  <input
                                    id="evidence-file"
                                    type="file"
                                    className="sr-only"
                                    onChange={(e) => {
                                      if (e.target.files && e.target.files[0]) {
                                        setSelectedFile(e.target.files[0]);
                                      }
                                    }}
                                  />
                                </label>
                              </div>
                              <p className="text-xs text-muted-foreground">
                                {selectedFile ? `Selected: ${selectedFile.name} (${Math.round(selectedFile.size / 1024)} KB)` : 'PNG, JPG, PDF up to 5MB'}
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="pt-2">
                          <Button
                            type="submit"
                            variant="primary"
                            className="w-full"
                            isLoading={isSubmitting}
                            leftIcon={<AlertTriangle className="h-4 w-4" />}
                          >
                            Submit Verified Investigation Docket
                          </Button>
                        </div>
                      </form>
                    </CardContent>
                  </Card>
                </div>

                {/* Sidebar Guidance */}
                <div className="space-y-6">
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base flex items-center gap-2">
                        <Scale className="h-4 w-4 text-accent" /> Investigation Protocol
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3 text-xs text-muted-foreground leading-relaxed">
                      <p>
                        <strong>1. Intake &amp; Hashing:</strong> Every evidence file is cryptographically hashed with SHA-256 for non-repudiation.
                      </p>
                      <p>
                        <strong>2. Right to Respond:</strong> Accused organizations receive formal docket notice to furnish counter-evidence within a statutory response window.
                      </p>
                      <p>
                        <strong>3. Adjudication:</strong> Platform Admins review both submissions before issuing warnings, dismissals, or public blacklist entries.
                      </p>
                    </CardContent>
                  </Card>

                  <Card className="border-amber-200 bg-amber-50/50">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base text-amber-950 flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4 text-amber-700" /> Whistleblower Protection
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="text-xs text-amber-900 leading-relaxed">
                      Your identity and contact information are protected and will never be disclosed to the accused entity without prior written authorization.
                    </CardContent>
                  </Card>
                </div>
              </div>
            )
          ) : (
            /* Blacklist Registry Tab */
            <Card className="shadow-card">
              <CardHeader>
                <CardTitle>Confirmed Blacklist Registry</CardTitle>
                <CardDescription>
                  Entities officially sanctioned following concluded due-process investigations and administrative rulings.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Entity Name</TableHead>
                      <TableHead>Subject Type</TableHead>
                      <TableHead>Identifier</TableHead>
                      <TableHead>Sanction Action</TableHead>
                      <TableHead>Documented Ruling Summary</TableHead>
                      <TableHead className="text-right">Effective Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {blacklistRecords.length > 0 ? (
                      blacklistRecords.map((b) => (
                        <TableRow key={b.id}>
                          <TableCell className="font-semibold text-foreground">
                            {b.targetName}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-xs">
                              {b.targetType}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-mono text-xs text-muted-foreground">
                            {b.targetIdentifier}
                          </TableCell>
                          <TableCell>
                            <Badge variant="destructive" className="font-semibold">
                              {b.action.replace('_', ' ')}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground max-w-sm">
                            {b.reasonSummary}
                          </TableCell>
                          <TableCell className="text-right text-xs text-muted-foreground font-mono">
                            {formatDate(b.effectiveAt)}
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-12 text-muted-foreground text-sm">
                          No entities are currently sanctioned under the permanent blacklist registry.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </Container>
      </main>

      <Footer />
    </div>
  );
}
