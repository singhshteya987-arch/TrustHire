import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  UserCheck,
  Building2,
  Lock,
  ArrowRight,
  Search,
  CheckCircle,
  FileText,
  BarChart2,
  Scale,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Container } from '@/components/layout/Container';
import { PublicNavbar } from '@/components/layout/PublicNavbar';
import { Footer } from '@/components/layout/Footer';
import { Badge } from '@/components/ui/badge';

export function PublicHome() {
  const [offerCodeInput, setOfferCodeInput] = React.useState('');
  const navigate = useNavigate();

  const handleQuickVerify = (e: React.FormEvent) => {
    e.preventDefault();
    if (offerCodeInput.trim()) {
      navigate(`/verify?code=${encodeURIComponent(offerCodeInput.trim())}`);
    } else {
      navigate('/verify');
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <PublicNavbar />

      <main className="flex-1">
        {/* HERO SECTION */}
        <section className="relative overflow-hidden border-b border-border/60 bg-gradient-to-b from-card to-background py-16 sm:py-24">
          <Container>
            <div className="mx-auto max-w-3xl text-center">
              <Badge variant="accent" className="mb-4">
                Recruitment Offer Verification &amp; Transparency Platform
              </Badge>
              <h1 className="text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
                Verified Recruitment Offers, Built on <span className="text-accent">Consent &amp; Trust</span>
              </h1>
              <p className="mt-6 text-lg text-muted-foreground leading-relaxed">
                TrustHire replaces unverified PDF claims and unauthorized recruiter snooping with tamper-evident cryptographic verification, candidate-governed privacy, and anonymized compensation transparency.
              </p>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
                <Link to="/register">
                  <Button size="lg" variant="primary" rightIcon={<ArrowRight className="h-4 w-4" />}>
                    Get Started Free
                  </Button>
                </Link>
                <Link to="/verify">
                  <Button size="lg" variant="outline" leftIcon={<Search className="h-4 w-4" />}>
                    Verify an Offer Code
                  </Button>
                </Link>
              </div>

              {/* Instant Verification Search Bar */}
              <form
                onSubmit={handleQuickVerify}
                className="mt-12 rounded-xl border border-border bg-card p-3 shadow-card max-w-xl mx-auto flex items-center gap-2"
              >
                <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-navy-900 text-white">
                  <Search className="h-5 w-5 text-accent" />
                </div>
                <input
                  type="text"
                  placeholder="Enter Offer ID (e.g. TH-2026-8F4A2C)"
                  value={offerCodeInput}
                  onChange={(e) => setOfferCodeInput(e.target.value)}
                  className="flex-1 bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none"
                />
                <Button size="sm" variant="accent" type="submit">
                  Verify Code
                </Button>
              </form>
            </div>
          </Container>
        </section>

        {/* FOUR ROLES BREAKDOWN */}
        <section className="py-16 sm:py-20 border-b border-border/60 bg-card/40">
          <Container>
            <div className="text-center max-w-2xl mx-auto mb-12">
              <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Dedicated Portals for Every Stakeholder
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Role-specific workspaces ensuring authentic records, rigorous verification, and privacy compliance.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {/* Role 1: Candidate */}
              <Card className="hover:shadow-elevated transition-shadow flex flex-col justify-between">
                <CardHeader>
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent/10 text-accent mb-2">
                    <UserCheck className="h-5 w-5" />
                  </div>
                  <CardTitle className="text-lg">Candidate Portal</CardTitle>
                  <CardDescription>
                    Complete ownership over your offers and privacy.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2.5 text-xs text-muted-foreground">
                  <div className="flex items-start gap-2">
                    <CheckCircle className="h-3.5 w-3.5 text-emerald-600 mt-0.5 flex-shrink-0" />
                    <span>Upload &amp; store offers with SHA-256 integrity</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle className="h-3.5 w-3.5 text-emerald-600 mt-0.5 flex-shrink-0" />
                    <span>Accept, decline or withdraw offers</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle className="h-3.5 w-3.5 text-emerald-600 mt-0.5 flex-shrink-0" />
                    <span>Manage consent for salary and status sharing</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle className="h-3.5 w-3.5 text-emerald-600 mt-0.5 flex-shrink-0" />
                    <span>Report suspicious recruiting offers</span>
                  </div>
                </CardContent>
              </Card>

              {/* Role 2: HR Professional */}
              <Card className="hover:shadow-elevated transition-shadow flex flex-col justify-between">
                <CardHeader>
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-navy-900 text-white mb-2">
                    <ShieldCheck className="h-5 w-5 text-accent" />
                  </div>
                  <CardTitle className="text-lg">HR Professional</CardTitle>
                  <CardDescription>
                    Issue and verify authentic employment offers.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2.5 text-xs text-muted-foreground">
                  <div className="flex items-start gap-2">
                    <CheckCircle className="h-3.5 w-3.5 text-emerald-600 mt-0.5 flex-shrink-0" />
                    <span>Issue official offers with unique Offer IDs</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle className="h-3.5 w-3.5 text-emerald-600 mt-0.5 flex-shrink-0" />
                    <span>Verify candidate-submitted claims</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle className="h-3.5 w-3.5 text-emerald-600 mt-0.5 flex-shrink-0" />
                    <span>Multi-signal duplicate offer detection</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle className="h-3.5 w-3.5 text-emerald-600 mt-0.5 flex-shrink-0" />
                    <span>Consent-gated competing offer checks</span>
                  </div>
                </CardContent>
              </Card>

              {/* Role 3: Company */}
              <Card className="hover:shadow-elevated transition-shadow flex flex-col justify-between">
                <CardHeader>
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-800 mb-2">
                    <Building2 className="h-5 w-5" />
                  </div>
                  <CardTitle className="text-lg">Company Workspace</CardTitle>
                  <CardDescription>
                    Manage enterprise profile and authorized recruiters.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2.5 text-xs text-muted-foreground">
                  <div className="flex items-start gap-2">
                    <CheckCircle className="h-3.5 w-3.5 text-emerald-600 mt-0.5 flex-shrink-0" />
                    <span>Corporate identity &amp; CIN verification</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle className="h-3.5 w-3.5 text-emerald-600 mt-0.5 flex-shrink-0" />
                    <span>Authorize &amp; manage HR recruiter team</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle className="h-3.5 w-3.5 text-emerald-600 mt-0.5 flex-shrink-0" />
                    <span>Maintain authentic company offer ledger</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle className="h-3.5 w-3.5 text-emerald-600 mt-0.5 flex-shrink-0" />
                    <span>Monitor offer verification activity</span>
                  </div>
                </CardContent>
              </Card>

              {/* Role 4: Platform Admin */}
              <Card className="hover:shadow-elevated transition-shadow flex flex-col justify-between">
                <CardHeader>
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-destructive/10 text-destructive mb-2">
                    <Scale className="h-5 w-5" />
                  </div>
                  <CardTitle className="text-lg">Platform Admin</CardTitle>
                  <CardDescription>
                    Adjudication, blacklist appeals, and governance.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2.5 text-xs text-muted-foreground">
                  <div className="flex items-start gap-2">
                    <CheckCircle className="h-3.5 w-3.5 text-emerald-600 mt-0.5 flex-shrink-0" />
                    <span>Review company legal registration filings</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle className="h-3.5 w-3.5 text-emerald-600 mt-0.5 flex-shrink-0" />
                    <span>Investigate fraud reports with evidence</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle className="h-3.5 w-3.5 text-emerald-600 mt-0.5 flex-shrink-0" />
                    <span>Manage blacklist records and appeals</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle className="h-3.5 w-3.5 text-emerald-600 mt-0.5 flex-shrink-0" />
                    <span>Inspect immutable compliance audit trails</span>
                  </div>
                </CardContent>
              </Card>
            </div>
          </Container>
        </section>

        {/* SECURITY PILLARS */}
        <section className="py-16 sm:py-20">
          <Container>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 text-center">
              <div className="p-4 rounded-xl border border-border bg-card">
                <FileText className="h-8 w-8 text-navy-800 mx-auto mb-3" />
                <h4 className="font-semibold text-foreground text-sm">SHA-256 Hashing</h4>
                <p className="mt-1 text-xs text-muted-foreground">
                  Every document stamped with cryptographic digest upon submission.
                </p>
              </div>

              <div className="p-4 rounded-xl border border-border bg-card">
                <Lock className="h-8 w-8 text-emerald-600 mx-auto mb-3" />
                <h4 className="font-semibold text-foreground text-sm">Consent-Gated</h4>
                <p className="mt-1 text-xs text-muted-foreground">
                  Employers cannot view competing offers without active candidate consent.
                </p>
              </div>

              <div className="p-4 rounded-xl border border-border bg-card">
                <BarChart2 className="h-8 w-8 text-accent mx-auto mb-3" />
                <h4 className="font-semibold text-foreground text-sm">K-Anonymity (k &ge; 3)</h4>
                <p className="mt-1 text-xs text-muted-foreground">
                  Aggregated salary benchmarks protect individual identity.
                </p>
              </div>

              <div className="p-4 rounded-xl border border-border bg-card">
                <Users className="h-8 w-8 text-navy-900 mx-auto mb-3" />
                <h4 className="font-semibold text-foreground text-sm">Due Process</h4>
                <p className="mt-1 text-xs text-muted-foreground">
                  No instant blacklisting. Sanctions require evidence and admin review.
                </p>
              </div>
            </div>
          </Container>
        </section>
      </main>

      <Footer />
    </div>
  );
}
