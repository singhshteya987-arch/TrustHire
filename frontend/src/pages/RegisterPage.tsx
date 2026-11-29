import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserCheck, ArrowRight, Building2, User, Shield } from 'lucide-react';
import { Container } from '@/components/layout/Container';
import { PublicNavbar } from '@/components/layout/PublicNavbar';
import { Footer } from '@/components/layout/Footer';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { ErrorBanner } from '@/components/ui/error-banner';
import { useAuth, getDashboardPath } from '@/context/AuthContext';
import { useToast } from '@/components/ui/toast';
import { UserRole } from '@/types';
import { cn } from '@/lib/utils';

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [role, setRole] = useState<'CANDIDATE' | 'HR' | 'COMPANY'>('CANDIDATE');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Role-specific fields
  const [companyName, setCompanyName] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [jobTitle, setJobTitle] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!fullName || !email || !password) {
      setErrorMessage('Please fill in all mandatory fields.');
      return;
    }

    if (password.length < 8) {
      setErrorMessage('Password must be at least 8 characters long.');
      return;
    }

    if (role === 'COMPANY' && !companyName) {
      setErrorMessage('Company legal entity name is required.');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    try {
      const payload: Record<string, unknown> = {
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        role,
        companyName: companyName.trim() || undefined,
        registrationNumber: registrationNumber.trim() || undefined,
        jobTitle: jobTitle.trim() || undefined,
      };

      const userRole: UserRole = await register(payload);
      showToast('success', 'Account Created', `Registered as ${userRole}. Redirecting to your workspace.`);
      navigate(getDashboardPath(userRole), { replace: true });
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Registration failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <PublicNavbar />

      <main className="flex-1 flex items-center justify-center py-12 px-4 sm:px-6">
        <Container size="sm">
          <div className="max-w-lg mx-auto">
            <Card className="shadow-elevated border-border">
              <CardHeader className="text-center pb-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-navy-900 text-white mx-auto mb-3 shadow-subtle">
                  <UserCheck className="h-6 w-6 text-accent" />
                </div>
                <CardTitle className="text-2xl">Create TrustHire Account</CardTitle>
                <CardDescription>
                  Select your stakeholder role to start issuing or verifying recruitment offers.
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-6">
                {errorMessage && (
                  <ErrorBanner
                    title="Registration Problem"
                    message={errorMessage}
                    onDismiss={() => setErrorMessage(null)}
                  />
                )}

                {/* Role Selector Tabs (CANDIDATE, HR, COMPANY - ADMIN strictly excluded) */}
                <div>
                  <Label required>Select Account Role</Label>
                  <div className="grid grid-cols-3 gap-2 mt-1.5">
                    <button
                      type="button"
                      onClick={() => setRole('CANDIDATE')}
                      className={cn(
                        'flex flex-col items-center justify-center p-3 rounded-lg border text-center transition-all',
                        role === 'CANDIDATE'
                          ? 'border-accent bg-accent/10 text-accent font-semibold shadow-subtle'
                          : 'border-border bg-card text-muted-foreground hover:bg-secondary'
                      )}
                    >
                      <User className="h-4 w-4 mb-1" />
                      <span className="text-xs">Candidate</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setRole('HR')}
                      className={cn(
                        'flex flex-col items-center justify-center p-3 rounded-lg border text-center transition-all',
                        role === 'HR'
                          ? 'border-accent bg-accent/10 text-accent font-semibold shadow-subtle'
                          : 'border-border bg-card text-muted-foreground hover:bg-secondary'
                      )}
                    >
                      <Shield className="h-4 w-4 mb-1" />
                      <span className="text-xs">HR Recruiter</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setRole('COMPANY')}
                      className={cn(
                        'flex flex-col items-center justify-center p-3 rounded-lg border text-center transition-all',
                        role === 'COMPANY'
                          ? 'border-accent bg-accent/10 text-accent font-semibold shadow-subtle'
                          : 'border-border bg-card text-muted-foreground hover:bg-secondary'
                      )}
                    >
                      <Building2 className="h-4 w-4 mb-1" />
                      <span className="text-xs">Company</span>
                    </button>
                  </div>
                  <p className="mt-1.5 text-[11px] text-muted-foreground">
                    {role === 'CANDIDATE' && 'Upload and track personal offer letters, grant selective consent, and compare market pay.'}
                    {role === 'HR' && 'Issue official letters, verify candidate submissions, and check competing offers under consent.'}
                    {role === 'COMPANY' && 'Register enterprise profile, submit CIN verification, and authorize recruiter accounts.'}
                  </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <Label htmlFor="reg-name" required>
                      Full Legal Name / Representative Name
                    </Label>
                    <Input
                      id="reg-name"
                      required
                      placeholder="e.g. Alex Morgan"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                    />
                  </div>

                  <div>
                    <Label htmlFor="reg-email" required>
                      {role === 'CANDIDATE' ? 'Email Address' : 'Corporate / Official Email Address'}
                    </Label>
                    <Input
                      id="reg-email"
                      type="email"
                      required
                      placeholder={role === 'CANDIDATE' ? 'alex@university.edu' : 'recruiter@company.com'}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>

                  <div>
                    <Label htmlFor="reg-password" required>
                      Account Password
                    </Label>
                    <PasswordInput
                      id="reg-password"
                      required
                      placeholder="Create secure password (8+ characters)"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      helperText="Must be at least 8 characters"
                    />
                  </div>

                  {/* Company specific inputs */}
                  {role === 'COMPANY' && (
                    <>
                      <div>
                        <Label htmlFor="comp-name" required>
                          Registered Company Name
                        </Label>
                        <Input
                          id="comp-name"
                          required
                          placeholder="Acme Technologies Private Limited"
                          value={companyName}
                          onChange={(e) => setCompanyName(e.target.value)}
                        />
                      </div>

                      <div>
                        <Label htmlFor="comp-cin">
                          Corporate Registration ID (CIN / EIN / LLPIN)
                        </Label>
                        <Input
                          id="comp-cin"
                          placeholder="e.g. U72200MH2020PTC123456"
                          value={registrationNumber}
                          onChange={(e) => setRegistrationNumber(e.target.value)}
                          helperText="Subject to administrative verification before issuance rights are unlocked"
                        />
                      </div>
                    </>
                  )}

                  {/* HR specific inputs */}
                  {role === 'HR' && (
                    <div>
                      <Label htmlFor="hr-title">Job Title</Label>
                      <Input
                        id="hr-title"
                        placeholder="e.g. Lead Talent Acquisition Specialist"
                        value={jobTitle}
                        onChange={(e) => setJobTitle(e.target.value)}
                      />
                    </div>
                  )}

                  <Button
                    type="submit"
                    variant="primary"
                    className="w-full"
                    isLoading={isLoading}
                    rightIcon={<ArrowRight className="h-4 w-4" />}
                  >
                    Complete Registration
                  </Button>
                </form>

                <div className="text-center text-xs text-muted-foreground border-t border-border/60 pt-4">
                  Already registered?{' '}
                  <Link to="/login" className="font-semibold text-accent hover:underline">
                    Sign in to your portal
                  </Link>
                </div>
              </CardContent>
            </Card>
          </div>
        </Container>
      </main>

      <Footer />
    </div>
  );
}
