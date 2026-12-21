import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, MessageSquare, ShieldCheck, Smartphone, X } from 'lucide-react';
import { AuthUser, PortalKey } from '../types';
import { PortalFooterLinks } from './PortalFooterLinks';

interface OTPLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (user: AuthUser, token: string) => void;
  reason?: string;
  mandatory?: boolean;
  onNavigatePortal?: (portal: PortalKey) => void;
}

type LoginStep = 'phone' | 'otp' | 'profile';

export const OTPLoginModal: React.FC<OTPLoginModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  reason,
  mandatory = false,
  onNavigatePortal,
}) => {
  const [step, setStep] = useState<LoginStep>('phone');
  const [phone, setPhone] = useState('');
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [previewOtp, setPreviewOtp] = useState<string | null>(null);
  const [deliveryMode, setDeliveryMode] = useState<'sms' | 'preview'>('preview');
  const [cooldown, setCooldown] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [pendingToken, setPendingToken] = useState<string>('');
  const [pendingUser, setPendingUser] = useState<AuthUser | null>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');

  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (!isOpen) {
      setError(null);
      return;
    }
    if (step === 'otp') {
      window.setTimeout(() => {
        inputRefs.current[0]?.focus();
      }, 80);
    }
  }, [isOpen, step]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((c) => (c > 0 ? c - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  if (!isOpen) return null;

  const cleanPhone = phone.replace(/\D/g, '').slice(0, 10);
  const isPhoneValid = /^[6-9]\d{9}$/.test(cleanPhone);

  const handleRequestOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!isPhoneValid) {
      setError('Enter a valid 10-digit Indian mobile number.');
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/request-otp', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'ZOvi-App',
        },
        body: JSON.stringify({ phone: cleanPhone }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || 'Could not send OTP. Please try again.');
        if (data.retryAfterSec) setCooldown(data.retryAfterSec);
        return;
      }

      setDeliveryMode(data.deliveryMode === 'sms' ? 'sms' : 'preview');
      setPreviewOtp(data.previewOtp || null);
      setOtpDigits(['', '', '', '', '', '']);
      setCooldown(data.resendCooldownSec || 30);
      setStep('otp');
    } catch {
      setError('Network error while sending OTP. Please check your connection.');
    } finally {
      setIsLoading(false);
    }
  };

  const submitOtpCode = async (code: string) => {
    if (!/^\d{6}$/.test(code)) {
      setError('Please enter the 6-digit OTP.');
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'ZOvi-App',
        },
        body: JSON.stringify({ phone: cleanPhone, otp: code }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || 'Verification failed. Please try again.');
        return;
      }

      if (data.isNewUser || !data.user?.name) {
        setPendingUser(data.user);
        setPendingToken(data.token || '');
        setStep('profile');
      } else {
        onSuccess(data.user, data.token || '');
        resetState();
      }
    } catch {
      setError('Network error while verifying OTP.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleOtpChange = (index: number, value: string) => {
    const digitsOnly = value.replace(/\D/g, '');
    if (!digitsOnly) {
      const next = [...otpDigits];
      next[index] = '';
      setOtpDigits(next);
      return;
    }

    if (digitsOnly.length > 1) {
      const pasted = digitsOnly.slice(0, 6).split('');
      const next = ['', '', '', '', '', ''];
      pasted.forEach((d, idx) => {
        next[idx] = d;
      });
      setOtpDigits(next);
      const focusIdx = Math.min(pasted.length, 5);
      inputRefs.current[focusIdx]?.focus();
      if (pasted.length === 6) {
        void submitOtpCode(next.join(''));
      }
      return;
    }

    const next = [...otpDigits];
    next[index] = digitsOnly;
    setOtpDigits(next);
    setError(null);

    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    } else if (next.every((d) => d !== '')) {
      void submitOtpCode(next.join(''));
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleAutofillPreview = () => {
    if (!previewOtp) return;
    const digits = previewOtp.slice(0, 6).split('');
    setOtpDigits(digits);
    setError(null);
    void submitOtpCode(previewOtp);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = fullName.trim();
    if (trimmedName.length < 2) {
      setError('Please enter your name (at least 2 characters).');
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/profile', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'ZOvi-App',
          ...(pendingToken ? { Authorization: `Bearer ${pendingToken}` } : {}),
        },
        body: JSON.stringify({
          name: trimmedName,
          email: email.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || 'Could not save your profile.');
        return;
      }

      onSuccess(data.user, pendingToken);
      resetState();
    } catch {
      setError('Network error while saving profile.');
    } finally {
      setIsLoading(false);
    }
  };

  const resetState = () => {
    setStep('phone');
    setOtpDigits(['', '', '', '', '', '']);
    setPreviewOtp(null);
    setError(null);
    setFullName('');
    setEmail('');
    setPendingUser(null);
    setPendingToken('');
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="otp-login-title"
    >
      <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl">
        {/* Zomato-style Crimson Hero Header */}
        <div className="bg-[#E23744] text-white px-6 pt-6 pb-7 relative">
          <div className="flex items-center justify-between">
            {step === 'otp' ? (
              <button
                type="button"
                onClick={() => {
                  setStep('phone');
                  setError(null);
                }}
                aria-label="Change phone number"
                className="min-w-[40px] min-h-[40px] -ml-2 rounded-full flex items-center justify-center bg-black/15 hover:bg-black/25 transition-colors"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            ) : (
              <span className="font-display font-extrabold italic text-2xl tracking-tight">
                ZOvi
              </span>
            )}

            {!mandatory && (
              <button
                type="button"
                onClick={handleClose}
                aria-label="Skip login"
                className="min-h-[36px] px-3 rounded-full bg-black/20 hover:bg-black/30 text-xs font-semibold flex items-center gap-1 transition-colors"
              >
                <span>Skip</span>
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <h2 id="otp-login-title" className="text-xl font-extrabold mt-4 leading-snug">
            {step === 'phone' && 'Log in or sign up'}
            {step === 'otp' && 'OTP Verification'}
            {step === 'profile' && 'Welcome to ZOvi'}
          </h2>
          <p className="text-xs text-rose-100 mt-1">
            {reason || "India's fast food & fresh grocery delivery"}
          </p>
        </div>

        {/* Form Body */}
        <div className="p-6 pb-safe">
          {step === 'phone' && (
            <form onSubmit={handleRequestOtp} className="space-y-4">
              <div>
                <label htmlFor="zovi-phone-input" className="block text-xs font-bold text-[#494949] mb-2">
                  Mobile Number
                </label>
                <div className="flex items-center gap-2.5">
                  <div className="h-12 px-3.5 rounded-xl border border-slate-200 bg-slate-50 flex items-center gap-1.5 text-sm font-bold text-[#1C1C1C] shrink-0">
                    <span aria-hidden="true">🇮🇳</span>
                    <span>+91</span>
                  </div>
                  <input
                    id="zovi-phone-input"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    maxLength={10}
                    value={cleanPhone}
                    onChange={(e) => {
                      setPhone(e.target.value.replace(/\D/g, '').slice(0, 10));
                      setError(null);
                    }}
                    placeholder="Enter 10-digit mobile number"
                    className="flex-1 h-12 px-4 rounded-xl border border-slate-200 text-base font-semibold text-[#1C1C1C] placeholder:text-[#888888] placeholder:font-normal tabular-nums focus:outline-none focus:border-[#E23744] focus:ring-2 focus:ring-[#E23744]/15"
                  />
                </div>
              </div>

              {error && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-semibold text-[#C9212E]" role="alert">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading || cleanPhone.length < 10}
                className="w-full min-h-[48px] rounded-xl bg-[#E23744] hover:bg-[#CB202D] disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold text-sm transition-colors active:scale-[0.99]"
              >
                {isLoading ? 'Sending OTP...' : 'Continue with OTP'}
              </button>

              <p className="text-[11px] text-center text-[#696969] leading-relaxed">
                By continuing, you agree to ZOvi Terms of Service and Privacy Policy.
              </p>
            </form>
          )}

          {step === 'otp' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-[#494949]">
                <span>
                  Verification code sent to{' '}
                  <strong className="text-[#1C1C1C] tabular-nums">+91 {cleanPhone}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setStep('phone')}
                  className="font-bold text-[#E23744] hover:underline"
                >
                  Change
                </button>
              </div>

              {/* Instant In-App Preview OTP Banner */}
              {previewOtp ? (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <MessageSquare className="w-4 h-4 text-[#24963F] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-[#24963F]">
                        {deliveryMode === 'preview' ? 'ZOvi Instant OTP (SMS setup pending)' : 'ZOvi Verification OTP'}
                      </p>
                      <p className="text-sm font-extrabold text-[#1C1C1C] tracking-widest tabular-nums">
                        {previewOtp}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleAutofillPreview}
                    className="min-h-[36px] px-3 rounded-lg bg-[#24963F] hover:bg-emerald-700 text-white text-xs font-bold shrink-0 transition-colors"
                  >
                    Tap to Autofill
                  </button>
                </div>
              ) : (
                <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 flex items-start gap-2.5">
                  <MessageSquare className="w-4 h-4 text-[#24963F] shrink-0 mt-0.5" />
                  <p className="text-[11px] text-[#494949] leading-relaxed">
                    SMS OTP bheja gaya hai. 15–30 seconds wait karein aur SMS / Spam folder check karein.
                  </p>
                </div>
              )}

              {/* 6-Digit OTP Boxes */}
              <div className="flex items-center justify-between gap-2 pt-1">
                {otpDigits.map((digit, idx) => (
                  <input
                    key={idx}
                    ref={(el) => {
                      inputRefs.current[idx] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                    maxLength={6}
                    value={digit}
                    onChange={(e) => handleOtpChange(idx, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                    aria-label={`OTP digit ${idx + 1}`}
                    className="w-11 h-12 sm:w-12 sm:h-13 rounded-xl border-2 border-slate-200 text-center text-lg font-extrabold text-[#1C1C1C] tabular-nums focus:outline-none focus:border-[#E23744] focus:bg-[#FFF5F6]"
                  />
                ))}
              </div>

              {error && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-semibold text-[#C9212E]" role="alert">
                  {error}
                </div>
              )}

              <button
                type="button"
                disabled={isLoading || otpDigits.some((d) => !d)}
                onClick={() => void submitOtpCode(otpDigits.join(''))}
                className="w-full min-h-[48px] rounded-xl bg-[#E23744] hover:bg-[#CB202D] disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold text-sm transition-colors"
              >
                {isLoading ? 'Verifying...' : 'Verify OTP'}
              </button>

              <div className="flex items-center justify-between text-xs pt-1">
                <span className="text-[#696969] flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#24963F]" />
                  Encrypted OTP check
                </span>
                {cooldown > 0 ? (
                  <span className="text-[#696969] tabular-nums">Resend in {cooldown}s</span>
                ) : (
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => void handleRequestOtp()}
                    className="font-bold text-[#E23744] hover:underline"
                  >
                    Resend OTP
                  </button>
                )}
              </div>
            </div>
          )}

          {step === 'profile' && (
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#24963F]">
                <CheckCircle2 className="w-4 h-4" />
                <span>+91 {pendingUser?.phone || cleanPhone} verified</span>
              </div>

              <div>
                <label htmlFor="zovi-name-input" className="block text-xs font-bold text-[#494949] mb-1.5">
                  Full Name
                </label>
                <input
                  id="zovi-name-input"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    setError(null);
                  }}
                  placeholder="Enter your full name"
                  className="w-full h-12 px-4 rounded-xl border border-slate-200 text-sm font-medium text-[#1C1C1C] focus:outline-none focus:border-[#E23744]"
                />
              </div>

              <div>
                <label htmlFor="zovi-email-input" className="block text-xs font-bold text-[#494949] mb-1.5">
                  Email (Optional for order receipts)
                </label>
                <input
                  id="zovi-email-input"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full h-12 px-4 rounded-xl border border-slate-200 text-sm font-medium text-[#1C1C1C] focus:outline-none focus:border-[#E23744]"
                />
              </div>

              {error && (
                <p className="text-xs font-semibold text-[#E23744]" role="alert">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={isLoading || fullName.trim().length < 2}
                className="w-full min-h-[48px] rounded-xl bg-[#E23744] hover:bg-[#CB202D] disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <Smartphone className="w-4 h-4" />
                {isLoading ? 'Saving...' : 'Start Ordering on ZOvi'}
              </button>
            </form>
          )}
          <div className="mt-5 pt-4 border-t border-slate-100 text-center space-y-2">
            {onNavigatePortal && (
              <PortalFooterLinks activePortal="customer" onNavigatePortal={onNavigatePortal} />
            )}
            <p className="text-[11px] font-medium text-[#696969]">
              This app is made exclusively for Android mobile phones
            </p>
            <p className="text-[11px] text-[#696969]">
              Support Team:{' '}
              <a
                href="mailto:zovifooddelivery99@gmail.com"
                className="font-semibold text-[#E23744] hover:underline"
              >
                zovifooddelivery99@gmail.com
              </a>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
