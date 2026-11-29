import { useState, useEffect } from 'react';
import {
  BarChart3,
  Search,
  Lock,
  Building2,
  TrendingUp,
} from 'lucide-react';
import { Container } from '@/components/layout/Container';
import { PublicNavbar } from '@/components/layout/PublicNavbar';
import { Footer } from '@/components/layout/Footer';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Spinner } from '@/components/ui/spinner';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/table';
import { apiRequest } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';

interface Benchmark {
  companyName: string;
  roleTitle: string;
  currency: string;
  verifiedSampleCount: number;
  minTotalCtc: number;
  medianTotalCtc: number;
  maxTotalCtc: number;
  avgFixedCompensation: number;
  anonymityCompliant: boolean;
}

interface TransparencyResponse {
  disclaimer: string;
  totalVerifiedOffersIndexed: number;
  benchmarks: Benchmark[];
}

export function SalaryTransparencyPage() {
  const [data, setData] = useState<TransparencyResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    apiRequest<TransparencyResponse>('/transparency')
      .then((res) => setData(res))
      .catch((err) => console.error('Transparency fetch error:', err))
      .finally(() => setIsLoading(false));
  }, []);

  const filteredBenchmarks =
    data?.benchmarks.filter(
      (b) =>
        b.roleTitle.toLowerCase().includes(searchTerm.toLowerCase()) ||
        b.companyName.toLowerCase().includes(searchTerm.toLowerCase())
    ) || [];

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <PublicNavbar />

      <main className="flex-1 py-10 sm:py-16">
        <Container>
          <PageHeader
            title="Recruitment Salary Transparency"
            description="Aggregated compensation intelligence computed exclusively from verified employment offers, governed by strict k-anonymity algorithms."
            badge={<Badge variant="accent">k &ge; 3 Anonymity Enforced</Badge>}
          />

          {/* Privacy & Compliance Banner */}
          <div className="mb-8 rounded-xl border border-border bg-card p-4 sm:p-5 shadow-subtle flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-navy-900 text-white">
                <Lock className="h-5 w-5 text-accent" />
              </div>
              <div>
                <h4 className="font-semibold text-foreground text-sm">
                  Candidate Confidentiality Guarantee
                </h4>
                <p className="text-xs text-muted-foreground mt-0.5 max-w-2xl">
                  {data?.disclaimer ||
                    'All compensation data is strictly computed from verified offers and aggregated under k-anonymity (k >= 3) to protect candidate privacy.'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto bg-secondary/60 px-3 py-1.5 rounded-lg border border-border text-xs text-foreground font-semibold flex-shrink-0">
              <TrendingUp className="h-4 w-4 text-emerald-600" />
              <span>{data?.totalVerifiedOffersIndexed || 0} Verified Offers Indexed</span>
            </div>
          </div>

          {/* Search Filter */}
          <div className="mb-6 flex flex-col sm:flex-row gap-4 items-center justify-between">
            <div className="w-full sm:max-w-md">
              <Input
                placeholder="Filter by role (e.g. Software Engineer) or company..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                leftIcon={<Search className="h-4 w-4" />}
              />
            </div>
            <div className="text-xs text-muted-foreground self-end sm:self-auto">
              Showing {filteredBenchmarks.length} benchmark buckets
            </div>
          </div>

          {/* Loading Indicator */}
          {isLoading ? (
            <div className="py-16 text-center">
              <Spinner size="lg" />
              <p className="mt-3 text-sm text-muted-foreground">
                Aggregating verified compensation percentiles...
              </p>
            </div>
          ) : (
            <Card className="shadow-card">
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Role Title</TableHead>
                      <TableHead>Organization / Industry Pool</TableHead>
                      <TableHead>Verified Samples</TableHead>
                      <TableHead>Median Total CTC</TableHead>
                      <TableHead>Compensation Range (Min – Max)</TableHead>
                      <TableHead className="text-right">Avg Base Salary</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredBenchmarks.length > 0 ? (
                      filteredBenchmarks.map((b, idx) => (
                        <TableRow key={idx}>
                          <TableCell className="font-semibold text-foreground">
                            {b.roleTitle}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                              <Building2 className="h-3.5 w-3.5 text-navy-700 flex-shrink-0" />
                              <span className={b.verifiedSampleCount < 3 ? 'italic' : 'font-medium text-foreground'}>
                                {b.companyName}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant={b.verifiedSampleCount >= 3 ? 'success' : 'secondary'} className="text-xs font-mono">
                              {b.verifiedSampleCount} verified
                            </Badge>
                          </TableCell>
                          <TableCell className="font-semibold text-navy-900 text-sm">
                            {formatCurrency(b.medianTotalCtc, b.currency)}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground font-mono">
                            {formatCurrency(b.minTotalCtc, b.currency)} &ndash; {formatCurrency(b.maxTotalCtc, b.currency)}
                          </TableCell>
                          <TableCell className="text-right font-medium text-xs text-foreground">
                            {formatCurrency(b.avgFixedCompensation, b.currency)}
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8 text-muted-foreground text-sm">
                          No compensation benchmarks found matching &ldquo;{searchTerm}&rdquo;.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}

          {/* Metric Explanation Cards */}
          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6 text-sm">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-accent" /> K-Anonymity Threshold
                </CardTitle>
                <CardDescription>Privacy-Preserving Analytics</CardDescription>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground leading-relaxed">
                TrustHire mandates that individual company compensation curves require at least $k \ge 3$ distinct verified offers. If fewer exist, data is pooled into broader industry benchmarks to prevent reverse-engineering individual salaries.
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-emerald-600" /> Median Metric (p50)
                </CardTitle>
                <CardDescription>Resistance to Outliers</CardDescription>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground leading-relaxed">
                Rather than simple averages which can be distorted by one-time executive packages or massive signing bonuses, TrustHire highlights the Median CTC (50th percentile) as the most reliable indicator of real compensation.
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Lock className="h-4 w-4 text-navy-800" /> Candidate Data Rights
                </CardTitle>
                <CardDescription>Zero Public PII Exposure</CardDescription>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground leading-relaxed">
                Candidates control whether their verified offers contribute to aggregate benchmark curves. Candidate identity, resume data, and contact coordinates are completely isolated and never joined to public statistics.
              </CardContent>
            </Card>
          </div>
        </Container>
      </main>

      <Footer />
    </div>
  );
}
