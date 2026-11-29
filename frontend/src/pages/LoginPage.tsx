import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { LogIn, ArrowRight, ShieldCheck, User, Building2, Shield, Layers } from 'lucide-react';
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

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { showToast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;

    setIsLoading(true);
    setErrorMessage(null);

    try {
      const userRole = await login(email, password);
      showToast('success', 'Authentication Successful', `Welcome back to TrustHire (${userRole} portal).`);

      const destination = location.state?.from?.pathname || getDashboardPath(userRole);
      navigate(destination, { replace: true });
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Invalid credentials. Please verify your email and password.');
    } finally {
      setIsLoading(false);
    }
  };

  // Helper for 1-click test login for evaluators
  const handleQuickDemoLogin = async (demoEmail: string, roleName: UserRole) => {
    setEmail(demoEmail);
    setPassword('Password123!');
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const role = await login(demoEmail, 'Password123!');
      showToast('success', `${roleName} Session Active`, `Signed in as verified ${roleName}.`);
      navigate(getDashboardPath(role), { replace: true });
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Demo login failed.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <PublicNavbar />

      <main className="flex-1 flex items-center justify-center py-12 px-4 sm:px-6">
        <Container size="sm">
          <div className="max-w-md mx-auto">
            <Card className="shadow-elevated border-border">
              <CardHeader className="text-center pb-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-navy-900 text-white mx-auto mb-3 shadow-subtle">
                  <ShieldCheck className="h-6 w-6 text-accent" />
                </div>
                <CardTitle className="text-2xl">Access TrustHire Portal</CardTitle>
                <CardDescription>
                  Enter your credentials to securely access your role-scoped dashboard.
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-6">
                {errorMessage && (
                  <ErrorBanner
                    title="Authentication Failed"
                    message={errorMessage}
                    onDismiss={() => setErrorMessage(null)}
                  />
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <Label htmlFor="login-email" required>
                      Email Address
                    </Label>
                    <Input
                      id="login-email"
                      type="email"
                      required
                      placeholder="name@company.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between">
                      <Label htmlFor="login-password" required>
                        Password
                      </Label>
                    </div>
                    <PasswordInput
                      id="login-password"
                      required
                      placeholder="Enter account password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </div>

                  <Button
                    type="submit"
                    variant="primary"
                    className="w-full"
                    isLoading={isLoading}
                    leftIcon={<LogIn className="h-4 w-4" />}
                  >
                    Sign In to Portal
                  </Button>
                </form>

                {/* 1-Click Role Logins for Hackathon Evaluators */}
                <div className="border-t border-border/60 pt-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground text-center mb-3">
                    Hackathon Quick Role Access
                  </p>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={() => handleQuickDemoLogin('candidate@trusthire.io', 'CANDIDATE')}
                      className="flex items-center justify-center gap-1.5 p-2 rounded border border-border bg-card hover:bg-secondary transition-colors font-medium text-foreground text-left"
                    >
                      <User className="h-3.5 w-3.5 text-accent" />
                      <span>Candidate</span>
                    </button>

                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={() => handleQuickDemoLogin('hr@acme.com', 'HR')}
                      className="flex items-center justify-center gap-1.5 p-2 rounded border border-border bg-card hover:bg-secondary transition-colors font-medium text-foreground text-left"
                    >
                      <Shield className="h-3.5 w-3.5 text-navy-800" />
                      <span>HR Recruiter</span>
                    </button>

                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={() => handleQuickDemoLogin('company@acme.com', 'COMPANY')}
                      className="flex items-center justify-center gap-1.5 p-2 rounded border border-border bg-card hover:bg-secondary transition-colors font-medium text-foreground text-left"
                    >
                      <Building2 className="h-3.5 w-3.5 text-blue-700" />
                      <span>Company</span>
                    </button>

                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={() => handleQuickDemoLogin('admin@trusthire.io', 'ADMIN')}
                      className="flex items-center justify-center gap-1.5 p-2 rounded border border-border bg-card hover:bg-secondary transition-colors font-medium text-foreground text-left"
                    >
                      <Layers className="h-3.5 w-3.5 text-destructive" />
                      <span>Platform Admin</span>
                    </button>
                  </div>
                </div>

                <div className="text-center text-xs text-muted-foreground">
                  Don&apos;t have an account yet?{' '}
                  <Link to="/register" className="font-semibold text-accent hover:underline inline-flex items-center gap-0.5">
                    Register here <ArrowRight className="h-3 w-3" />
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
