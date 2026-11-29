import { Shield, Lock } from 'lucide-react';
import { Container } from './Container';
import { Logo } from '@/components/common/Logo';

export function Footer() {
  return (
    <footer className="border-t border-border/60 bg-card/60 backdrop-blur-sm mt-auto">
      <Container>
        <div className="py-8 md:py-12 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex flex-col items-center md:items-start gap-2">
            <Logo size="sm" showSubtitle />
            <p className="text-xs text-muted-foreground text-center md:text-left mt-1">
              Secure &amp; transparent recruitment offer verification for PromptWars 2026.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-6 text-xs text-muted-foreground">
            <div className="flex items-center gap-1.5 text-navy-700 font-medium">
              <Shield className="h-4 w-4 text-accent" />
              <span>Cryptographically Verified</span>
            </div>
            <div className="flex items-center gap-1.5 text-navy-700 font-medium">
              <Lock className="h-4 w-4 text-emerald-600" />
              <span>Candidate Consent Gated</span>
            </div>
          </div>

          <div className="text-xs text-muted-foreground text-center md:text-right">
            <p>&copy; {new Date().getFullYear()} TrustHire Platform. All rights reserved.</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground/80">
              PromptWars 2026 Hackathon Edition
            </p>
          </div>
        </div>
      </Container>
    </footer>
  );
}
