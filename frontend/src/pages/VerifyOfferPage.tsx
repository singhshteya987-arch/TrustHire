import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search,
  ShieldCheck,
  Building2,
  Calendar,
  Lock,
  FileCheck2,
  AlertCircle,
  Upload,
  FileText,
  Image as ImageIcon,
  X,
  Clock,
  ArrowRight,
  Mail,
  KeyRound,
  CheckCircle2,
} from 'lucide-react';
import { Container } from '@/components/layout/Container';
import { PublicNavbar } from '@/components/layout/PublicNavbar';
import { Footer } from '@/components/layout/Footer';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Spinner } from '@/components/ui/spinner';
import { OfferStatusBadge, VerificationStatusBadge } from '@/components/common/StatusBadge';
import { apiRequest, ApiError } from '@/lib/api';
import { formatDate } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';
import { OfferStatus, VerificationStatus } from '@/types';

interface VerificationResult {
  verified: boolean;
  isExistingRecord?: boolean;
  offerCode: string;
  companyName: string;
  roleTitle: string;
  employmentType?: string;
  location?: string;
  issuedAt: string;
  offerStatus: OfferStatus;
  verificationStatus: VerificationStatus;
  documentHash: string;
  documentFilename?: string;
  documentSize?: number;
  sourceType: string;
  verifiedBy?: string;
  verifiedAt?: string;
  message?: string;
}

export function VerifyOfferPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCode = searchParams.get('code') || '';
  const initialMode = searchParams.get('mode') === 'upload' ? 'upload' : 'code';

  const [activeMode, setActiveMode] = useState<'code' | 'upload'>(initialMode);
  const [inputCode, setInputCode] = useState(initialCode);
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<VerificationResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // File Upload State
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [candidateName, setCandidateName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Guest Email & OTP Verification State
  const [guestEmail, setGuestEmail] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpInput, setOtpInput] = useState('');
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [emailVerified, setEmailVerified] = useState(false);
  const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null);
  const [emailVerificationToken, setEmailVerificationToken] = useState<string | null>(null);
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [otpMessage, setOtpMessage] = useState<string | null>(null);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (otpCooldown > 0) {
      timer = setTimeout(() => setOtpCooldown((prev) => prev - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [otpCooldown]);

  const handleSendOtp = async () => {
    const trimmed = guestEmail.trim().toLowerCase();
    if (!trimmed || !trimmed.includes('@')) {
      setOtpError('Please enter a valid email address.');
      return;
    }

    setIsSendingOtp(true);
    setOtpError(null);
    setOtpMessage(null);

    try {
      const res = await apiRequest<{ message: string; cooldownSeconds: number }>('/offers/guest-otp/send', {
        method: 'POST',
        body: JSON.stringify({ email: trimmed }),
      });
      setOtpSent(true);
      setOtpCooldown(res.cooldownSeconds || 60);
      setOtpMessage(res.message);
    } catch (err: unknown) {
      setOtpError(err instanceof Error ? err.message : 'Failed to dispatch verification code.');
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleVerifyOtp = async () => {
    const trimmedOtp = otpInput.trim();
    if (trimmedOtp.length !== 6) {
      setOtpError('Verification code must be exactly 6 digits.');
      return;
    }

    setIsVerifyingOtp(true);
    setOtpError(null);

    try {
      const res = await apiRequest<{
        message: string;
        emailVerificationToken: string;
        verifiedEmail: string;
      }>('/offers/guest-otp/verify', {
        method: 'POST',
        body: JSON.stringify({ email: guestEmail.trim().toLowerCase(), otp: trimmedOtp }),
      });

      setEmailVerified(true);
      setVerifiedEmail(res.verifiedEmail);
      setEmailVerificationToken(res.emailVerificationToken);
      setOtpError(null);
      setOtpMessage('Email address verified successfully. You may now submit your offer letter.');
    } catch (err: unknown) {
      setOtpError(err instanceof Error ? err.message : 'Failed to verify OTP code.');
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  const handleResetEmail = () => {
    setEmailVerified(false);
    setVerifiedEmail(null);
    setEmailVerificationToken(null);
    setOtpSent(false);
    setOtpInput('');
    setOtpError(null);
    setOtpMessage(null);
  };

  const fetchVerificationByCode = async (code: string) => {
    if (!code.trim()) return;

    setIsLoading(true);
    setError(null);
    setResult(null);

    try {
      const data = await apiRequest<VerificationResult>(
        `/offers/verify/${encodeURIComponent(code.trim().toUpperCase())}`
      );
      setResult(data);
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Verification query failed. Could not find offer record in registry.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (initialCode) {
      setActiveMode('code');
      fetchVerificationByCode(initialCode);
    }
  }, [initialCode]);

  const handleCodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputCode.trim()) return;
    setSearchParams({ code: inputCode.trim().toUpperCase() });
    fetchVerificationByCode(inputCode.trim().toUpperCase());
  };

  // Validate File
  const validateAndSetFile = (file: File) => {
    setFileError(null);
    const allowedTypes = ['application/pdf', 'image/png', 'image/jpeg', 'image/jpg'];
    if (!allowedTypes.includes(file.type)) {
      setFileError('Invalid file format. Please upload a PDF, PNG, or JPG document.');
      return;
    }

    const maxSize = 10 * 1024 * 1024; // 10 MB
    if (file.size > maxSize) {
      setFileError('File size exceeds the 10 MB limit. Please select a smaller document.');
      return;
    }

    setSelectedFile(file);

    // Generate preview for images
    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (e) => {
        setFilePreview(e.target?.result as string);
      };
      reader.readAsDataURL(file);
    } else {
      setFilePreview(null);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      validateAndSetFile(e.target.files[0]);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndSetFile(e.dataTransfer.files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleRemoveFile = () => {
    setSelectedFile(null);
    setFilePreview(null);
    setFileError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setFileError('Please select an offer letter document before submitting.');
      return;
    }

    if (!user && !emailVerificationToken) {
      setFileError('Email verification is mandatory for guest uploads. Please verify your email with an OTP first.');
      return;
    }

    setIsLoading(true);
    setError(null);
    setResult(null);

    try {
      const formData = new FormData();
      formData.append('document', selectedFile);
      if (candidateName.trim()) formData.append('candidateName', candidateName.trim());

      const emailToUse = user ? user.email : (verifiedEmail || guestEmail.trim());
      formData.append('candidateEmail', emailToUse);

      if (!user && emailVerificationToken) {
        formData.append('emailVerificationToken', emailVerificationToken);
      }
      if (companyName.trim()) formData.append('companyName', companyName.trim());
      if (roleTitle.trim()) formData.append('roleTitle', roleTitle.trim());

      const data = await apiRequest<VerificationResult>('/offers/verify-document', {
        method: 'POST',
        body: formData,
      });

      setResult(data);
      handleRemoveFile();
      handleResetEmail();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Upload failed. Please check backend connection.';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`;
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <PublicNavbar />

      <main className="flex-1 py-10 sm:py-16">
        <Container size="sm">
          <PageHeader
            title="Recruitment Offer Verification"
            description="Verify authentic recruitment offers using a unique cryptographic Offer ID, or upload an offer document to request verification review."
          />

          {/* Mode Selector Tabs */}
          <div className="flex border-b border-border/80 mb-6 gap-2">
            <button
              type="button"
              onClick={() => {
                setActiveMode('code');
                setError(null);
              }}
              className={`pb-3 px-4 text-sm font-semibold border-b-2 transition-colors cursor-pointer flex items-center gap-2 ${
                activeMode === 'code'
                  ? 'border-accent text-accent'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              <Search className="h-4 w-4" />
              Verify with Offer ID
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveMode('upload');
                setError(null);
              }}
              className={`pb-3 px-4 text-sm font-semibold border-b-2 transition-colors cursor-pointer flex items-center gap-2 ${
                activeMode === 'upload'
                  ? 'border-accent text-accent'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              <Upload className="h-4 w-4" />
              Upload Offer Letter
            </button>
          </div>

          {/* MODE 1: VERIFY BY OFFER CODE */}
          {activeMode === 'code' && (
            <Card className="mb-8 shadow-card border-border/80">
              <CardContent className="pt-6">
                <form onSubmit={handleCodeSubmit} className="flex flex-col sm:flex-row gap-3">
                  <div className="flex-1">
                    <Input
                      placeholder="Enter Unique Offer ID (e.g. TH-2026-8F4A2C)"
                      value={inputCode}
                      onChange={(e) => setInputCode(e.target.value)}
                      leftIcon={<Search className="h-4 w-4" />}
                    />
                  </div>
                  <Button
                    type="submit"
                    variant="primary"
                    isLoading={isLoading}
                    leftIcon={<ShieldCheck className="h-4 w-4" />}
                  >
                    Verify Now
                  </Button>
                </form>

                {/* Sample codes for evaluators */}
                <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground flex-wrap">
                  <span>Try verified demo code:</span>
                  <button
                    type="button"
                    onClick={() => {
                      setInputCode('TH-2026-8F4A2C');
                      setSearchParams({ code: 'TH-2026-8F4A2C' });
                      fetchVerificationByCode('TH-2026-8F4A2C');
                    }}
                    className="font-mono text-accent hover:underline font-semibold"
                  >
                    TH-2026-8F4A2C
                  </button>
                  <span>or pending review:</span>
                  <button
                    type="button"
                    onClick={() => {
                      setInputCode('TH-2026-3B8F20');
                      setSearchParams({ code: 'TH-2026-3B8F20' });
                      fetchVerificationByCode('TH-2026-3B8F20');
                    }}
                    className="font-mono text-amber-700 hover:underline font-semibold"
                  >
                    TH-2026-3B8F20
                  </button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* MODE 2: UPLOAD OFFER LETTER */}
          {activeMode === 'upload' && (
            <Card className="mb-8 shadow-card border-border/80">
              <CardContent className="pt-6">
                <form onSubmit={handleUploadSubmit} className="space-y-4">
                  {/* Drag-and-drop Area */}
                  {!selectedFile ? (
                    <div
                      onDrop={handleDrop}
                      onDragOver={handleDragOver}
                      onDragLeave={handleDragLeave}
                      onClick={() => fileInputRef.current?.click()}
                      className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all ${
                        isDragging
                          ? 'border-accent bg-accent/5'
                          : 'border-border/80 hover:border-accent/60 hover:bg-secondary/40'
                      }`}
                    >
                      <input
                        type="file"
                        ref={fileInputRef}
                        onChange={handleFileChange}
                        accept=".pdf,.png,.jpg,.jpeg"
                        className="hidden"
                      />
                      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-navy-50 text-accent mb-3">
                        <Upload className="h-6 w-6" />
                      </div>
                      <p className="text-sm font-semibold text-foreground">
                        Drag and drop your offer letter, or <span className="text-accent underline">browse</span>
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Supports PDF, PNG, and JPG formats (Max 10 MB)
                      </p>
                      <p className="text-[11px] text-muted-foreground mt-2">
                        Your document is hashed with SHA-256 for cryptographic authenticity.
                      </p>
                    </div>
                  ) : (
                    /* Selected File Information */
                    <div className="rounded-xl border border-border bg-secondary/30 p-4">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-navy-900 text-white">
                            {selectedFile.type.startsWith('image/') ? (
                              <ImageIcon className="h-5 w-5" />
                            ) : (
                              <FileText className="h-5 w-5" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-foreground truncate">
                              {selectedFile.name}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {formatFileSize(selectedFile.size)} &bull; {selectedFile.type || 'Document'}
                            </p>
                          </div>
                        </div>

                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={handleRemoveFile}
                          className="text-muted-foreground hover:text-destructive"
                          title="Remove file"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>

                      {/* Image Thumbnail Preview */}
                      {filePreview && (
                        <div className="mt-3 rounded-lg overflow-hidden border border-border/80 max-h-48 bg-card flex items-center justify-center">
                          <img
                            src={filePreview}
                            alt="Offer preview"
                            className="object-contain max-h-48 w-full"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {fileError && (
                    <div className="flex items-center gap-2 text-xs text-destructive bg-destructive/10 p-2.5 rounded-md">
                      <AlertCircle className="h-4 w-4 flex-shrink-0" />
                      <span>{fileError}</span>
                    </div>
                  )}

                  {/* Email Verification Section */}
                  {user ? (
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-900 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="h-4 w-4 text-emerald-700 flex-shrink-0" />
                        <span>Signed in as <strong>{user.fullName}</strong> ({user.email})</span>
                      </div>
                      <Badge variant="success">Authenticated Candidate</Badge>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-navy-100 bg-navy-50/40 p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Mail className="h-4 w-4 text-accent" />
                          <h4 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                            Candidate Email Verification (Mandatory for Guests)
                          </h4>
                        </div>
                        {emailVerified && (
                          <Badge variant="success" className="gap-1">
                            <CheckCircle2 className="h-3 w-3" /> Verified
                          </Badge>
                        )}
                      </div>

                      {emailVerified ? (
                        <div className="flex items-center justify-between p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                          <div className="flex items-center gap-2">
                            <CheckCircle2 className="h-4 w-4 text-emerald-600 flex-shrink-0" />
                            <span>Verified Email: <strong>{verifiedEmail}</strong></span>
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={handleResetEmail}
                            className="text-xs h-7 px-2"
                          >
                            Change Email
                          </Button>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <p className="text-xs text-muted-foreground">
                            Enter your email to receive a 6-digit verification code. This binds your verification record to your identity without creating an unrequested account.
                          </p>

                          <div className="flex gap-2">
                            <Input
                              type="email"
                              placeholder="candidate@example.com"
                              value={guestEmail}
                              onChange={(e) => {
                                setGuestEmail(e.target.value);
                                setOtpError(null);
                              }}
                              disabled={isSendingOtp || isVerifyingOtp}
                              className="flex-1 text-sm bg-background"
                            />
                            <Button
                              type="button"
                              variant="outline"
                              onClick={handleSendOtp}
                              isLoading={isSendingOtp}
                              disabled={!guestEmail.trim() || otpCooldown > 0}
                              leftIcon={otpCooldown > 0 ? <Clock className="h-3.5 w-3.5" /> : <Mail className="h-3.5 w-3.5" />}
                            >
                              {otpCooldown > 0 ? `Resend (${otpCooldown}s)` : otpSent ? 'Resend Code' : 'Send Code'}
                            </Button>
                          </div>

                          {otpSent && (
                            <div className="p-3 rounded-lg bg-card border border-border space-y-2">
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-medium text-foreground flex items-center gap-1.5">
                                  <KeyRound className="h-3.5 w-3.5 text-accent" /> Enter 6-digit Code:
                                </span>
                                <span className="text-muted-foreground">Expires in 10 mins</span>
                              </div>
                              <div className="flex gap-2">
                                <Input
                                  type="text"
                                  placeholder="123456"
                                  maxLength={6}
                                  value={otpInput}
                                  onChange={(e) => {
                                    setOtpInput(e.target.value.replace(/\D/g, ''));
                                    setOtpError(null);
                                  }}
                                  disabled={isVerifyingOtp}
                                  className="w-36 tracking-widest font-mono text-center text-sm font-semibold"
                                />
                                <Button
                                  type="button"
                                  variant="primary"
                                  onClick={handleVerifyOtp}
                                  isLoading={isVerifyingOtp}
                                  disabled={otpInput.trim().length !== 6}
                                  leftIcon={<ShieldCheck className="h-3.5 w-3.5" />}
                                >
                                  Verify Code
                                </Button>
                              </div>
                            </div>
                          )}

                          {otpError && (
                            <div className="flex items-center gap-2 text-xs text-destructive bg-destructive/10 p-2.5 rounded-md">
                              <AlertCircle className="h-4 w-4 flex-shrink-0" />
                              <span>{otpError}</span>
                            </div>
                          )}

                          {otpMessage && (
                            <div className="flex items-center gap-2 text-xs text-emerald-800 bg-emerald-50 p-2.5 rounded-md border border-emerald-200/60">
                              <CheckCircle2 className="h-4 w-4 text-emerald-600 flex-shrink-0" />
                              <span>{otpMessage}</span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Optional Metadata Fields */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-sm">
                    <div>
                      <label className="text-xs font-medium text-muted-foreground block mb-1">
                        Candidate Full Name (Optional)
                      </label>
                      <Input
                        placeholder="e.g. Rahul Verma"
                        value={candidateName}
                        onChange={(e) => setCandidateName(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-muted-foreground block mb-1">
                        Issuing Company (Optional)
                      </label>
                      <Input
                        placeholder="e.g. Acme Technologies"
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-muted-foreground block mb-1">
                        Offered Role Title (Optional)
                      </label>
                      <Input
                        placeholder="e.g. Senior Software Engineer"
                        value={roleTitle}
                        onChange={(e) => setRoleTitle(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="rounded-lg border border-amber-200/80 bg-amber-50/60 p-3 text-xs text-amber-900 flex items-start gap-2">
                    <Clock className="h-4 w-4 text-amber-700 mt-0.5 flex-shrink-0" />
                    <p>
                      <strong>Verification Governance:</strong> Uploaded offer letters are registered with status <strong>Pending Verification</strong>. Offers are never automatically marked as Verified; an authorized employer HR professional or TrustHire reviewer must inspect and validate official employment records.
                    </p>
                  </div>

                  <Button
                    type="submit"
                    variant="primary"
                    className="w-full"
                    isLoading={isLoading}
                    disabled={!selectedFile || (!user && !emailVerified)}
                    leftIcon={<Upload className="h-4 w-4" />}
                  >
                    {user || emailVerified
                      ? 'Submit for Verification Review'
                      : 'Verify Email to Enable Upload'}
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}

          {/* Loading Indicator */}
          {isLoading && (
            <div className="py-12 text-center">
              <Spinner size="lg" />
              <p className="mt-3 text-sm text-muted-foreground">
                Processing cryptographic verification pipeline...
              </p>
            </div>
          )}

          {/* Error State */}
          {!isLoading && error && (
            <Card className="border-destructive/30 bg-destructive/5 text-center p-8 mb-8">
              <AlertCircle className="h-10 w-10 text-destructive mx-auto mb-3" />
              <h3 className="text-base font-semibold text-destructive">Verification Request Could Not Be Processed</h3>
              <p className="text-sm text-muted-foreground mt-1 max-w-md mx-auto">
                {error}
              </p>
              <p className="text-xs text-muted-foreground mt-3">
                Please double-check the Offer ID or file format, or contact the issuing recruiter.
              </p>
            </Card>
          )}

          {/* Verification Result Display */}
          {!isLoading && result && (
            <Card className="border-border shadow-elevated animate-in fade-in">
              <div className="bg-secondary/20 p-5 sm:p-6 border-b border-border/60">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Offer Reference ID
                    </span>
                    <h2 className="font-mono text-xl sm:text-2xl font-bold text-navy-950">
                      {result.offerCode}
                    </h2>
                  </div>
                  <div className="flex items-center gap-2">
                    <VerificationStatusBadge status={result.verificationStatus} />
                    <OfferStatusBadge status={result.offerStatus} />
                  </div>
                </div>
              </div>

              <CardContent className="pt-6 space-y-6">
                {/* Status Notice Banner */}
                {result.verificationStatus === 'VERIFIED' ? (
                  <div className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 text-emerald-900">
                    <FileCheck2 className="h-5 w-5 text-emerald-600 mt-0.5 flex-shrink-0" />
                    <div className="text-sm">
                      <p className="font-semibold">Authentic &amp; Verified Offer Record</p>
                      <p className="text-xs text-emerald-800 mt-0.5">
                        {result.message || 'This offer was officially issued and verified by an authorized organization on the TrustHire platform.'}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50/70 p-4 text-amber-900">
                    <Clock className="h-5 w-5 text-amber-600 mt-0.5 flex-shrink-0" />
                    <div className="text-sm">
                      <p className="font-semibold">Status: Pending Verification</p>
                      <p className="text-xs text-amber-800 mt-0.5">
                        {result.message || 'Offer document has been securely registered in the TrustHire ledger. It has been routed to the issuing organization for authenticity review.'}
                      </p>
                    </div>
                  </div>
                )}

                {/* Offer Details Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div className="rounded-lg border border-border p-3.5 bg-card">
                    <span className="text-xs text-muted-foreground flex items-center gap-1.5 mb-1">
                      <Building2 className="h-3.5 w-3.5 text-navy-700" /> Issuing Organization
                    </span>
                    <p className="font-semibold text-foreground text-base">{result.companyName}</p>
                  </div>

                  <div className="rounded-lg border border-border p-3.5 bg-card">
                    <span className="text-xs text-muted-foreground flex items-center gap-1.5 mb-1">
                      <ShieldCheck className="h-3.5 w-3.5 text-accent" /> Role &amp; Engagement
                    </span>
                    <p className="font-semibold text-foreground text-base">{result.roleTitle}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {result.employmentType || 'FULL_TIME'} &bull; {result.location || 'Location Specified on Record'}
                    </p>
                  </div>

                  <div className="rounded-lg border border-border p-3.5 bg-card">
                    <span className="text-xs text-muted-foreground flex items-center gap-1.5 mb-1">
                      <Calendar className="h-3.5 w-3.5 text-navy-700" /> Registration Timestamp
                    </span>
                    <p className="font-medium text-foreground">{formatDate(result.issuedAt)}</p>
                  </div>

                  <div className="rounded-lg border border-border p-3.5 bg-card">
                    <span className="text-xs text-muted-foreground flex items-center gap-1.5 mb-1">
                      <FileCheck2 className="h-3.5 w-3.5 text-emerald-600" /> Verification Authority
                    </span>
                    <p className="font-medium text-foreground">
                      {result.verifiedBy ? `${result.verifiedBy} (${formatDate(result.verifiedAt)})` : 'Awaiting Reviewer Approval'}
                    </p>
                  </div>
                </div>

                {/* Cryptographic Digest Card */}
                <div className="rounded-lg border border-border bg-secondary/30 p-4">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <Lock className="h-3.5 w-3.5 text-navy-800" /> SHA-256 Document Fingerprint
                  </span>
                  <p className="mt-1.5 font-mono text-xs text-foreground break-all bg-card p-2.5 rounded border border-border select-all">
                    {result.documentHash}
                  </p>
                  {result.documentFilename && (
                    <p className="mt-1.5 text-[11px] text-muted-foreground">
                      File: {result.documentFilename} {result.documentSize ? `(${formatFileSize(result.documentSize)})` : ''}
                    </p>
                  )}
                </div>

                {/* Candidate Confidentiality Guarantee */}
                <div className="text-center text-xs text-muted-foreground border-t border-border/40 pt-4 flex flex-col sm:flex-row items-center justify-between gap-2">
                  <p>
                    Privacy Notice: Confidential salary compensation details are shielded from public verification without explicit candidate consent.
                  </p>
                  <a
                    href={`/verify?code=${result.offerCode}`}
                    className="text-accent hover:underline font-semibold flex items-center gap-1 flex-shrink-0"
                  >
                    Shareable Link <ArrowRight className="h-3.5 w-3.5" />
                  </a>
                </div>
              </CardContent>
            </Card>
          )}
        </Container>
      </main>

      <Footer />
    </div>
  );
}

export default VerifyOfferPage;
