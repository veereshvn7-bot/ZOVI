import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BellRing,
  Bike,
  CheckCircle2,
  Clock,
  IndianRupee,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  MapPin,
  MessageCircle,
  Navigation,
  PackageCheck,
  Phone,
  RefreshCw,
  ShieldCheck,
  Store,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { OrderRecord, OrderStage, PortalKey, RiderProfile } from '../../types';
import {
  playZoviOrderChime,
  startZoviRingLoop,
  stopZoviRingLoop,
  unlockZoviAudio,
} from '../../utils/zoviSound';
import {
  buildWhatsAppDeepLink,
  formatLocationMapUrl,
  formatOrderWhatsAppMessage,
} from '../../utils/whatsapp';
import { PortalFooterLinks } from '../PortalFooterLinks';

interface PartnerPortalProps {
  onNavigatePortal: (portal: PortalKey) => void;
}

type AuthMode = 'login' | 'register';

export const PartnerPortal: React.FC<PartnerPortalProps> = ({ onNavigatePortal }) => {
  const [authChecked, setAuthChecked] = useState(false);
  const [rider, setRider] = useState<RiderProfile | null>(null);
  const [partnerToken, setPartnerToken] = useState('');

  // Gmail + Password auth state
  const [authMode, setAuthMode] = useState<AuthMode>('register');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [vehicleType, setVehicleType] = useState<'Bike' | 'Scooter' | 'EV'>('Bike');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  // Duty PIN activation state
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinBusy, setPinBusy] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);

  // Orders & Tabs
  const [tab, setTab] = useState<'orders' | 'earnings' | 'profile'>('orders');
  const [availableOrders, setAvailableOrders] = useState<OrderRecord[]>([]);
  const [activeOrders, setActiveOrders] = useState<OrderRecord[]>([]);
  const [completedOrders, setCompletedOrders] = useState<OrderRecord[]>([]);
  const [riderBasePayout, setRiderBasePayout] = useState<number>(30);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [ringingOrderId, setRingingOrderId] = useState<string | null>(null);
  const soundEnabledRef = useRef(true);
  const seenAvailableIdsRef = useRef<Set<string> | null>(null);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    return () => {
      stopZoviRingLoop();
    };
  }, []);

  const handleStopRing = useCallback(() => {
    stopZoviRingLoop();
    setRingingOrderId(null);
  }, []);

  const handleToggleSound = () => {
    if (soundEnabled) {
      setSoundEnabled(false);
      soundEnabledRef.current = false;
      stopZoviRingLoop();
      showMsg('Order ring muted');
    } else {
      setSoundEnabled(true);
      soundEnabledRef.current = true;
      unlockZoviAudio();
      if (ringingOrderId) {
        startZoviRingLoop();
      } else {
        playZoviOrderChime(true);
      }
      showMsg('ZOvi Tune enabled');
    }
  };

  const showMsg = (msg: string) => {
    setActionMsg(msg);
    window.setTimeout(() => setActionMsg(null), 2800);
  };

  const authHeaders = useCallback((): HeadersInit => {
    return {
      'Content-Type': 'application/json',
      'X-Requested-With': 'ZOvi-App',
      ...(partnerToken ? { Authorization: `Bearer ${partnerToken}` } : {}),
    };
  }, [partnerToken]);

  const refreshProfile = useCallback(async (showSpinner = false) => {
    if (showSpinner) setCheckingStatus(true);
    try {
      const res = await fetch('/api/partner/me', {
        credentials: 'include',
        headers: partnerToken ? { Authorization: `Bearer ${partnerToken}` } : undefined,
      });
      if (res.status === 401) {
        setRider(null);
        return;
      }
      const data = await res.json();
      if (data?.authenticated && data.rider) {
        setRider(data.rider);
      } else {
        setRider(null);
      }
    } catch {
      // Transient error
    } finally {
      if (showSpinner) setCheckingStatus(false);
    }
  }, [partnerToken]);

  const fetchOrders = useCallback(async () => {
    setLoadingOrders(true);
    try {
      const res = await fetch('/api/partner/orders', {
        credentials: 'include',
        headers: partnerToken ? { Authorization: `Bearer ${partnerToken}` } : undefined,
      });
      if (res.status === 401) {
        handleStopRing();
        seenAvailableIdsRef.current = null;
        setRider(null);
        return;
      }
      const data = await res.json();
      if (res.ok && data.ok) {
        const nextAvailable: OrderRecord[] = data.available || [];
        setRider(data.rider);
        if (typeof data.riderBasePayout === 'number' && Number.isFinite(data.riderBasePayout)) {
          setRiderBasePayout(data.riderBasePayout);
        }
        setAvailableOrders(nextAvailable);
        setActiveOrders(data.active || []);
        setCompletedOrders(data.completed || []);

        const canRing =
          data.rider?.approvalStatus === 'approved' &&
          data.rider?.pinVerified &&
          data.rider?.isOnline;

        if (seenAvailableIdsRef.current === null) {
          seenAvailableIdsRef.current = new Set(nextAvailable.map((o) => o.id));
        } else {
          const newOrders = nextAvailable.filter(
            (o) => !seenAvailableIdsRef.current!.has(o.id)
          );
          nextAvailable.forEach((o) => seenAvailableIdsRef.current!.add(o.id));

          if (newOrders.length > 0 && canRing) {
            setRingingOrderId(newOrders[0].id);
            if (soundEnabledRef.current) {
              startZoviRingLoop();
            }
          } else if (nextAvailable.length === 0 || !canRing) {
            handleStopRing();
          }
        }
      }
    } catch {
      // Transient network error
    } finally {
      setLoadingOrders(false);
    }
  }, [partnerToken, handleStopRing]);

  useEffect(() => {
    let active = true;
    fetch('/api/partner/me', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.authenticated && data.rider) {
          setRider(data.rider);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setAuthChecked(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Poll status while waiting for Admin approval or PIN
  useEffect(() => {
    if (!rider) return;
    if (rider.approvalStatus === 'pending' || (rider.approvalStatus === 'approved' && !rider.pinVerified)) {
      const timer = window.setInterval(() => {
        void refreshProfile(false);
      }, 5000);
      return () => window.clearInterval(timer);
    }
    if (rider.approvalStatus === 'approved' && rider.pinVerified) {
      void fetchOrders();
      const timer = window.setInterval(() => {
        void fetchOrders();
      }, 5000);
      return () => window.clearInterval(timer);
    }
  }, [rider?.id, rider?.approvalStatus, rider?.pinVerified, refreshProfile, fetchOrders]);

  const cleanPhone = phoneInput.replace(/\D/g, '').slice(0, 10);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim().toLowerCase();
    if (!/^[a-z0-9._%+-]+@gmail\.com$/i.test(trimmedEmail)) {
      setAuthError('Please enter a valid @gmail.com address.');
      return;
    }
    if (password.length < 6) {
      setAuthError('Password must be at least 6 characters.');
      return;
    }
    if (nameInput.trim().length < 2) {
      setAuthError('Enter your full name.');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      setAuthError('Enter a valid 10-digit mobile number.');
      return;
    }
    if (vehicleNumber.trim().length < 4) {
      setAuthError('Enter your vehicle registration number.');
      return;
    }

    setAuthBusy(true);
    setAuthError(null);
    try {
      const res = await fetch('/api/partner/auth/register', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'ZOvi-App' },
        body: JSON.stringify({
          email: trimmedEmail,
          password,
          name: nameInput.trim(),
          phone: cleanPhone,
          vehicleNumber: vehicleNumber.trim().toUpperCase(),
          vehicleType,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setAuthError(data.error || 'Registration failed.');
        return;
      }
      setPartnerToken(data.token || '');
      setRider(data.rider);
      setPassword('');
    } catch {
      setAuthError('Network error while creating account.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim().toLowerCase();
    if (!/^[a-z0-9._%+-]+@gmail\.com$/i.test(trimmedEmail)) {
      setAuthError('Please enter your registered @gmail.com address.');
      return;
    }
    if (!password) {
      setAuthError('Enter your password.');
      return;
    }

    setAuthBusy(true);
    setAuthError(null);
    try {
      const res = await fetch('/api/partner/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'ZOvi-App' },
        body: JSON.stringify({ email: trimmedEmail, password }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setAuthError(data.error || 'Invalid Gmail or password.');
        return;
      }
      setPartnerToken(data.token || '');
      setRider(data.rider);
      setPassword('');
    } catch {
      setAuthError('Network error while signing in.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleVerifyPin = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = pinInput.replace(/\D/g, '').slice(0, 6);
    if (code.length !== 6) {
      setPinError('Enter the 6-digit Duty PIN sent by ZOvi Admin.');
      return;
    }
    setPinBusy(true);
    setPinError(null);
    try {
      const res = await fetch('/api/partner/verify-pin', {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(),
        body: JSON.stringify({ pin: code }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setPinError(data.error || 'Incorrect Duty PIN.');
        return;
      }
      setRider(data.rider);
      setPinInput('');
      showMsg('PIN verified! You are now On Duty.');
    } catch {
      setPinError('Network error while verifying PIN.');
    } finally {
      setPinBusy(false);
    }
  };

  const handleLogout = async () => {
    handleStopRing();
    seenAvailableIdsRef.current = null;
    try {
      await fetch('/api/partner/auth/logout', {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(),
      });
    } catch {
      // Ignore error
    }
    setRider(null);
    setPartnerToken('');
    setPinInput('');
    setPinError(null);
    setAuthError(null);
  };

  const handleToggleDuty = async () => {
    if (!rider) return;
    unlockZoviAudio();
    try {
      const res = await fetch('/api/partner/toggle-duty', {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(),
        body: JSON.stringify({ isOnline: !rider.isOnline }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setRider(data.rider);
        if (!data.rider.isOnline) {
          handleStopRing();
        }
        showMsg(data.rider.isOnline ? 'You are now On Duty for orders' : 'You are now Off Duty');
      } else {
        showMsg(data.error || 'Could not toggle duty');
      }
    } catch {
      showMsg('Network error');
    }
  };

  const handleAcceptOrder = async (orderId: string) => {
    unlockZoviAudio();
    try {
      const res = await fetch(`/api/partner/orders/${orderId}/accept`, {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        handleStopRing();
        showMsg(`Accepted Order #${orderId}`);
        void fetchOrders();
      } else {
        showMsg(data.error || 'Could not accept order');
      }
    } catch {
      showMsg('Network error');
    }
  };

  const handleUpdateStage = async (orderId: string, stage: OrderStage) => {
    try {
      const res = await fetch(`/api/partner/orders/${orderId}/stage`, {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(),
        body: JSON.stringify({ stage }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        if (data.rider) setRider(data.rider);
        showMsg(
          stage === 'on_the_way'
            ? 'Order picked up — out for delivery!'
            : 'Order marked Delivered! Earnings updated.'
        );
        void fetchOrders();
      } else {
        showMsg(data.error || 'Could not update stage');
      }
    } catch {
      showMsg('Network error');
    }
  };

  const authShellFooter = (
    <footer className="max-w-md mx-auto w-full pt-6 text-center space-y-2 text-xs text-slate-400">
      <div className="bg-white/95 rounded-xl py-2.5 px-4">
        <PortalFooterLinks activePortal="partner" onNavigatePortal={onNavigatePortal} />
      </div>
      <p>
        Partner Support:{' '}
        <a href="mailto:zovifooddelivery99@gmail.com" className="text-rose-400 font-semibold hover:underline">
          zovifooddelivery99@gmail.com
        </a>
      </p>
      <p className="text-[11px] text-slate-500">Made exclusively for Android APK</p>
    </footer>
  );

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#111827] text-white flex flex-col items-center justify-center p-6">
        <span className="font-display font-extrabold italic text-4xl text-[#E23744]">ZOvi</span>
        <p className="text-xs text-slate-400 mt-2">Loading Delivery Partner App...</p>
      </div>
    );
  }

  // 1. Unauthenticated: Gmail + Password Register / Login
  if (!rider) {
    return (
      <div className="min-h-screen bg-[#111827] text-white flex flex-col justify-between p-4 sm:p-6">
        <div className="max-w-md w-full mx-auto my-auto bg-white text-[#1C1C1C] rounded-3xl overflow-hidden shadow-2xl">
          <div className="bg-[#1C1C1C] text-white px-6 pt-6 pb-6">
            <div className="flex items-center justify-between">
              <span className="font-display font-extrabold italic text-2xl text-[#E23744]">
                ZOvi
              </span>
              <span className="text-xs font-bold text-emerald-400 flex items-center gap-1">
                <Bike className="w-4 h-4" /> Partner
              </span>
            </div>
            <h1 className="text-xl font-extrabold mt-4">
              {authMode === 'register' ? 'Join as Delivery Partner' : 'Delivery Partner Sign In'}
            </h1>
            <p className="text-xs text-slate-300 mt-1">
              {authMode === 'register'
                ? 'Register with Gmail & set your password. Admin will approve you and send a Duty PIN.'
                : 'Sign in with your registered Gmail and password.'}
            </p>
          </div>

          <div className="p-6 space-y-4">
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('register');
                  setAuthError(null);
                }}
                className={`min-h-[40px] rounded-lg text-xs font-bold transition-colors ${
                  authMode === 'register' ? 'bg-white text-[#1C1C1C] shadow-xs' : 'text-slate-600'
                }`}
              >
                New Rider Signup
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setAuthError(null);
                }}
                className={`min-h-[40px] rounded-lg text-xs font-bold transition-colors ${
                  authMode === 'login' ? 'bg-white text-[#1C1C1C] shadow-xs' : 'text-slate-600'
                }`}
              >
                Rider Login
              </button>
            </div>

            {authMode === 'register' ? (
              <form onSubmit={handleRegister} className="space-y-3">
                <div>
                  <label htmlFor="partner-reg-name" className="block text-xs font-bold text-slate-700 mb-1">
                    Full Name
                  </label>
                  <input
                    id="partner-reg-name"
                    required
                    value={nameInput}
                    onChange={(e) => {
                      setNameInput(e.target.value);
                      setAuthError(null);
                    }}
                    placeholder="e.g. Rohan Verma"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#E23744]"
                  />
                </div>

                <div>
                  <label htmlFor="partner-reg-email" className="block text-xs font-bold text-slate-700 mb-1">
                    Gmail Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="partner-reg-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setAuthError(null);
                      }}
                      placeholder="yourname@gmail.com"
                      className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#E23744]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="partner-reg-phone" className="block text-xs font-bold text-slate-700 mb-1">
                    Mobile Number
                  </label>
                  <div className="flex gap-2">
                    <div className="h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 flex items-center text-sm font-bold shrink-0">
                      +91
                    </div>
                    <input
                      id="partner-reg-phone"
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      required
                      value={cleanPhone}
                      onChange={(e) => {
                        setPhoneInput(e.target.value.replace(/\D/g, '').slice(0, 10));
                        setAuthError(null);
                      }}
                      placeholder="10-digit mobile number"
                      className="flex-1 h-11 px-3.5 rounded-xl border border-slate-200 text-sm tabular-nums focus:outline-none focus:border-[#E23744]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {(['Bike', 'Scooter', 'EV'] as const).map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setVehicleType(v)}
                      className={`min-h-[40px] rounded-xl border text-xs font-bold transition-colors ${
                        vehicleType === v
                          ? 'bg-[#1C1C1C] border-[#1C1C1C] text-white'
                          : 'bg-white border-slate-200 text-slate-600'
                      }`}
                    >
                      {v}
                    </button>
                  ))}
                </div>

                <input
                  required
                  aria-label="Vehicle Number"
                  value={vehicleNumber}
                  onChange={(e) => {
                    setVehicleNumber(e.target.value.toUpperCase());
                    setAuthError(null);
                  }}
                  placeholder="Vehicle Number (e.g. KA 04 ZV 5521)"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm uppercase focus:outline-none focus:border-[#E23744]"
                />

                <div>
                  <label htmlFor="partner-reg-pass" className="block text-xs font-bold text-slate-700 mb-1">
                    Set Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="partner-reg-pass"
                      type="password"
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setAuthError(null);
                      }}
                      placeholder="Minimum 6 characters"
                      className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#E23744]"
                    />
                  </div>
                </div>

                {authError && (
                  <p className="text-xs font-semibold text-[#DC2626]" role="alert">
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full min-h-[48px] rounded-xl bg-[#16A34A] hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold text-sm transition-colors"
                >
                  {authBusy ? 'Submitting...' : 'Create Account & Request Approval'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label htmlFor="partner-login-email" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Gmail Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="partner-login-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setAuthError(null);
                      }}
                      placeholder="yourname@gmail.com"
                      className="w-full h-12 pl-10 pr-4 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#E23744]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="partner-login-pass" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="partner-login-pass"
                      type="password"
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setAuthError(null);
                      }}
                      placeholder="Enter your password"
                      className="w-full h-12 pl-10 pr-4 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#E23744]"
                    />
                  </div>
                </div>

                {authError && (
                  <p className="text-xs font-semibold text-[#DC2626]" role="alert">
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full min-h-[48px] rounded-xl bg-[#16A34A] hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold text-sm transition-colors"
                >
                  {authBusy ? 'Signing in...' : 'Sign In to Partner App'}
                </button>
              </form>
            )}
          </div>
        </div>

        {authShellFooter}
      </div>
    );
  }

  // 2. Suspended account
  if (rider.approvalStatus === 'suspended') {
    return (
      <div className="min-h-screen bg-[#111827] text-white flex flex-col justify-between p-4 sm:p-6">
        <div className="max-w-md w-full mx-auto my-auto bg-white text-[#1C1C1C] rounded-3xl p-6 sm:p-8 shadow-2xl space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-[#DC2626] flex items-center justify-center">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-[#1C1C1C]">Account Suspended</h1>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
              Your ZOvi Delivery Partner account (<strong>{rider.email}</strong>) is currently suspended by Admin. Please contact{' '}
              <a href="mailto:zovifooddelivery99@gmail.com" className="text-[#E23744] font-semibold hover:underline">
                zovifooddelivery99@gmail.com
              </a>{' '}
              for assistance.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="w-full min-h-[46px] rounded-xl border border-slate-200 hover:bg-slate-50 text-sm font-bold text-[#1C1C1C] inline-flex items-center justify-center gap-2"
          >
            <LogOut className="w-4 h-4" />
            Log out
          </button>
        </div>
        {authShellFooter}
      </div>
    );
  }

  // 3. Pending Admin Approval
  if (rider.approvalStatus === 'pending') {
    return (
      <div className="min-h-screen bg-[#111827] text-white flex flex-col justify-between p-4 sm:p-6">
        <div className="max-w-md w-full mx-auto my-auto bg-white text-[#1C1C1C] rounded-3xl overflow-hidden shadow-2xl">
          <div className="bg-[#1C1C1C] text-white px-6 py-6">
            <span className="font-display font-extrabold italic text-2xl text-[#E23744]">ZOvi</span>
            <h1 className="text-xl font-extrabold mt-3">Waiting for Admin Approval</h1>
            <p className="text-xs text-slate-300 mt-1">
              Once Admin approves your profile, a 6-digit Duty PIN will be sent to your Gmail.
            </p>
          </div>
          <div className="p-6 space-y-4">
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 space-y-1.5 text-xs">
              <p className="font-bold text-amber-800 flex items-center gap-1.5">
                <Clock className="w-4 h-4" /> Approval Pending
              </p>
              <p className="text-[#1C1C1C] font-semibold">{rider.name}</p>
              <p className="text-slate-600 break-all">{rider.email}</p>
              <p className="text-slate-600 tabular-nums">
                +91 {rider.phone} · {rider.vehicleType} {rider.vehicleNumber}
              </p>
            </div>

            <button
              type="button"
              onClick={() => void refreshProfile(true)}
              disabled={checkingStatus}
              className="w-full min-h-[46px] rounded-xl bg-[#1C1C1C] hover:bg-slate-800 text-white text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${checkingStatus ? 'animate-spin' : ''}`} />
              {checkingStatus ? 'Checking...' : 'Check Approval Status'}
            </button>

            <button
              type="button"
              onClick={() => void handleLogout()}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center justify-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out / Use another Gmail
            </button>
          </div>
        </div>
        {authShellFooter}
      </div>
    );
  }

  // 4. Approved by Admin, awaiting 6-digit Duty Activation PIN
  if (!rider.pinVerified) {
    return (
      <div className="min-h-screen bg-[#111827] text-white flex flex-col justify-between p-4 sm:p-6">
        <div className="max-w-md w-full mx-auto my-auto bg-white text-[#1C1C1C] rounded-3xl overflow-hidden shadow-2xl">
          <div className="bg-[#1C1C1C] text-white px-6 py-6">
            <div className="flex items-center justify-between">
              <span className="font-display font-extrabold italic text-2xl text-[#E23744]">ZOvi</span>
              <span className="text-xs font-bold text-emerald-400">Approved</span>
            </div>
            <h1 className="text-xl font-extrabold mt-3">Enter 6-Digit Duty PIN</h1>
            <p className="text-xs text-slate-300 mt-1">
              ZOvi Admin has approved your account and sent a 6-digit Duty Activation PIN to{' '}
              <strong className="text-white">{rider.email}</strong>. Enter it below to go On Duty.
            </p>
          </div>

          <form onSubmit={handleVerifyPin} className="p-6 space-y-4">
            <div>
              <label htmlFor="rider-duty-pin" className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-[#E23744]" />
                Admin Duty Activation PIN
              </label>
              <input
                id="rider-duty-pin"
                type="text"
                inputMode="numeric"
                maxLength={6}
                autoFocus
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                  setPinError(null);
                }}
                placeholder="• • • • • •"
                className="w-full h-14 px-4 rounded-xl border-2 border-slate-200 text-center text-2xl font-extrabold tracking-[0.35em] tabular-nums focus:outline-none focus:border-[#16A34A]"
              />
            </div>

            {pinError && (
              <p className="text-xs font-semibold text-[#DC2626]" role="alert">
                {pinError}
              </p>
            )}

            <button
              type="submit"
              disabled={pinBusy || pinInput.length !== 6}
              className="w-full min-h-[48px] rounded-xl bg-[#16A34A] hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold text-sm transition-colors"
            >
              {pinBusy ? 'Verifying PIN...' : 'Verify PIN & Go On Duty'}
            </button>

            <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
              <button
                type="button"
                onClick={() => void refreshProfile(true)}
                className="hover:underline font-medium"
              >
                {checkingStatus ? 'Refreshing...' : 'Refresh status'}
              </button>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="text-[#DC2626] font-semibold hover:underline"
              >
                Log out
              </button>
            </div>
          </form>
        </div>
        {authShellFooter}
      </div>
    );
  }

  // 5. Approved & PIN-verified Delivery Partner Workspace
  return (
    <div className="min-h-screen bg-[#F3F4F6] text-[#1C1C1C] flex flex-col">
      {/* Rider Header */}
      <header className="sticky top-0 z-30 bg-[#1C1C1C] text-white border-b border-slate-800">
        <div className="max-w-5xl mx-auto h-14 px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="font-display font-extrabold italic text-2xl text-[#E23744] shrink-0">
              ZOvi
            </span>
            <span className="text-xs font-semibold text-slate-300 hidden sm:inline">Partner</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleSound}
              aria-label={soundEnabled ? 'Mute ZOvi Tune' : 'Enable ZOvi Tune'}
              title={soundEnabled ? 'ZOvi Tune ON (tap to mute)' : 'ZOvi Tune Muted (tap to enable)'}
              className={`min-h-[38px] px-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors ${
                soundEnabled
                  ? 'bg-white/10 text-emerald-300 hover:bg-white/20'
                  : 'bg-rose-500/20 text-rose-200 hover:bg-rose-500/30'
              }`}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              <span className="hidden sm:inline">{soundEnabled ? 'Sound ON' : 'Muted'}</span>
            </button>
            <button
              type="button"
              role="switch"
              aria-checked={rider.isOnline}
              onClick={() => void handleToggleDuty()}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors ${
                rider.isOnline
                  ? 'bg-[#16A34A] text-white hover:bg-emerald-700'
                  : 'bg-slate-700 text-slate-200 hover:bg-slate-600'
              }`}
            >
              <span>{rider.isOnline ? 'On Duty' : 'Off Duty'}</span>
            </button>
            <button
              type="button"
              onClick={() => void fetchOrders()}
              aria-label="Refresh orders"
              className="min-w-[38px] min-h-[38px] rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center"
            >
              <RefreshCw className={`w-4 h-4 ${loadingOrders ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </header>

      {/* Incoming Order Ringing Banner */}
      {ringingOrderId && (
        <div className="sticky top-14 z-20 bg-[#E23744] text-white border-b border-rose-700">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <BellRing className="w-5 h-5 shrink-0 animate-bounce" />
              <div className="min-w-0">
                <p className="text-sm font-extrabold truncate">
                  New Order Request #{ringingOrderId}
                </p>
                <p className="text-[11px] font-medium text-rose-100">
                  {soundEnabled ? 'ZOvi Tune ringing continuously' : 'Sound muted — new order waiting'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setTab('orders');
                  handleStopRing();
                }}
                className="min-h-[38px] px-3.5 rounded-xl bg-white text-[#E23744] text-xs font-extrabold hover:bg-rose-50"
              >
                View Orders
              </button>
              <button
                type="button"
                onClick={handleStopRing}
                className="min-h-[38px] px-3.5 rounded-xl bg-black/25 text-white text-xs font-bold hover:bg-black/35"
              >
                Stop Ring
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-5 space-y-5 pb-24">
        {/* Quick Earnings Bar */}
        <section className="grid grid-cols-3 gap-3">
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-[11px] font-medium text-slate-500">Total Earnings</p>
            <p className="text-xl font-extrabold text-[#16A34A] tabular-nums mt-0.5">
              ₹{rider.totalEarnings}
            </p>
            <p className="text-[10px] font-semibold text-slate-500 mt-0.5 tabular-nums">
              ₹{riderBasePayout} / trip base
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-[11px] font-medium text-slate-500">Trips Done</p>
            <p className="text-xl font-extrabold text-[#1C1C1C] tabular-nums mt-0.5">
              {rider.completedDeliveries}
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-[11px] font-medium text-slate-500">Active Queue</p>
            <p className="text-xl font-extrabold text-[#E23744] tabular-nums mt-0.5">
              {activeOrders.length + availableOrders.length}
            </p>
          </div>
        </section>

        {/* Tabs */}
        <div className="flex items-center gap-1 p-1 bg-slate-200/80 rounded-xl max-w-sm">
          {([
            { id: 'orders', label: 'Deliveries' },
            { id: 'earnings', label: 'History & Pay' },
            { id: 'profile', label: 'Rider Info' },
          ] as const).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex-1 min-h-[38px] rounded-lg text-xs font-bold transition-colors ${
                tab === t.id ? 'bg-white text-[#1C1C1C] shadow-xs' : 'text-slate-600'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* DELIVERIES TAB */}
        {tab === 'orders' && (
          <div className="space-y-6">
            {/* Active Deliveries */}
            {activeOrders.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-base font-extrabold text-[#1C1C1C] flex items-center gap-2">
                  <Navigation className="w-4 h-4 text-[#E23744]" />
                  Active Deliveries ({activeOrders.length})
                </h2>

                {activeOrders.map((o) => {
                  const payout = o.riderPayout ?? riderBasePayout + o.tip;
                  return (
                    <div
                      key={o.id}
                      className="bg-white rounded-2xl border-2 border-[#16A34A]/60 p-5 space-y-4 shadow-xs"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-mono font-bold text-slate-500">#{o.id}</p>
                          <h3 className="text-lg font-extrabold text-[#1C1C1C] mt-0.5">
                            {o.stage === 'on_the_way' ? 'Drop to Customer' : 'Pick up at Kitchen'}
                          </h3>
                        </div>
                        <div className="text-right">
                          <p className="text-xs text-slate-500">Your Payout</p>
                          <p className="text-lg font-extrabold text-[#16A34A] tabular-nums">
                            ₹{payout}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-3 text-xs bg-slate-50 rounded-xl p-4 border border-slate-200/70">
                        <div className="flex items-start gap-2.5">
                          <Store className="w-4 h-4 text-[#E23744] shrink-0 mt-0.5" />
                          <div>
                            <p className="font-bold text-[#1C1C1C]">{o.restaurantName}</p>
                            <p className="text-slate-600">{o.restaurantArea || 'Bengaluru'}</p>
                          </div>
                        </div>
                        <div className="flex items-start gap-2.5 pt-2 border-t border-slate-200/70">
                          <MapPin className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                          <div>
                            <p className="font-bold text-[#1C1C1C]">
                              {o.customerName || 'Customer'} ({o.address.label})
                            </p>
                            <p className="text-slate-600">{o.address.line1}</p>
                            {o.instructions && (
                              <p className="text-amber-700 font-medium mt-1">
                                Note: {o.instructions}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="text-xs text-slate-600">
                        <p className="font-bold text-[#1C1C1C] mb-1">Order Items:</p>
                        {o.items.map((item) => (
                          <p key={item.cartKey} className="tabular-nums">
                            {item.quantity} × {item.menuItem.name}
                          </p>
                        ))}
                      </div>

                      <div className="flex flex-col sm:flex-row gap-2.5">
                        {o.customerPhone && (
                          <a
                            href={`tel:+91${o.customerPhone}`}
                            className="min-h-[48px] px-4 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-[#1C1C1C] flex items-center justify-center gap-2 shrink-0"
                          >
                            <Phone className="w-4 h-4 text-[#16A34A]" />
                            Call Customer
                          </a>
                        )}
                        {o.customerPhone && (
                          <a
                            href={buildWhatsAppDeepLink(
                              o.customerPhone,
                              formatOrderWhatsAppMessage(o)
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[48px] px-4 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-xs font-bold text-[#16A34A] flex items-center justify-center gap-2 shrink-0"
                          >
                            <MessageCircle className="w-4 h-4" />
                            WhatsApp Customer
                          </a>
                        )}
                        <a
                          href={formatLocationMapUrl(o.address)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[48px] px-4 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-[#1C1C1C] flex items-center justify-center gap-2 shrink-0"
                        >
                          <Navigation className="w-4 h-4 text-[#E23744]" />
                          Map
                        </a>

                        {o.stage !== 'on_the_way' ? (
                          <button
                            type="button"
                            onClick={() => void handleUpdateStage(o.id, 'on_the_way')}
                            className="flex-1 min-h-[48px] rounded-xl bg-[#E23744] hover:bg-[#CB202D] text-white text-sm font-bold flex items-center justify-center gap-2"
                          >
                            <PackageCheck className="w-4 h-4" />
                            Picked Up · Start Delivery
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void handleUpdateStage(o.id, 'delivered')}
                            className="flex-1 min-h-[48px] rounded-xl bg-[#16A34A] hover:bg-emerald-700 text-white text-sm font-bold flex items-center justify-center gap-2"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            Mark Delivered (+₹{payout})
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </section>
            )}

            {/* Available Orders Queue */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-extrabold text-[#1C1C1C]">
                  New Order Requests ({availableOrders.length})
                </h2>
                {!rider.isOnline && (
                  <span className="text-xs font-semibold text-amber-700">
                    Go On Duty to accept orders
                  </span>
                )}
              </div>

              {availableOrders.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
                  <Clock className="w-7 h-7 text-slate-400 mx-auto mb-2" />
                  <p className="text-sm font-bold text-[#1C1C1C]">No pending requests right now</p>
                  <p className="text-xs text-slate-500 mt-1">
                    New customer orders placed on ZOvi will appear here automatically.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {availableOrders.map((o) => {
                    const payout = o.riderPayout ?? riderBasePayout + o.tip;
                    return (
                      <div key={o.id} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-[11px] font-mono text-slate-500">#{o.id}</p>
                            <h3 className="text-base font-bold text-[#1C1C1C]">{o.restaurantName}</h3>
                            <p className="text-xs text-slate-500">
                              Pickup: {o.restaurantArea || 'Bengaluru'} → Drop: {o.address.label}
                            </p>
                          </div>
                          <span className="text-base font-extrabold text-[#16A34A] tabular-nums shrink-0">
                            ₹{payout}
                          </span>
                        </div>

                        <p className="text-xs text-slate-600 line-clamp-2">{o.address.line1}</p>

                        <button
                          type="button"
                          disabled={!rider.isOnline || !rider.isApproved}
                          onClick={() => void handleAcceptOrder(o.id)}
                          className="w-full min-h-[44px] rounded-xl bg-[#1C1C1C] hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-bold transition-colors"
                        >
                          {!rider.isOnline ? 'Go On Duty to Accept' : `Accept Order · Earn ₹${payout}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {/* EARNINGS TAB */}
        {tab === 'earnings' && (
          <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#1C1C1C] flex items-center gap-1.5">
                <IndianRupee className="w-4 h-4 text-[#16A34A]" /> Completed Deliveries
              </h2>
              <span className="text-xs text-slate-500 tabular-nums">
                {completedOrders.length} recent trips
              </span>
            </div>

            {completedOrders.length === 0 ? (
              <p className="p-8 text-center text-xs text-slate-500">
                Complete your first order to see trip earnings here.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {completedOrders.map((o) => {
                  const payout = o.riderPayout ?? riderBasePayout + o.tip;
                  return (
                    <div key={o.id} className="p-4 flex items-center justify-between gap-3 text-xs">
                      <div>
                        <p className="font-bold text-[#1C1C1C]">{o.restaurantName}</p>
                        <p className="text-slate-500 mt-0.5">
                          #{o.id} · {o.address.label} · Tip ₹{o.tip}
                        </p>
                      </div>
                      <span className="text-sm font-extrabold text-[#16A34A] tabular-nums">
                        +₹{payout}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* PROFILE TAB */}
        {tab === 'profile' && (
          <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-[#1C1C1C] text-white font-display font-extrabold text-xl flex items-center justify-center">
                {(rider.name || 'P').charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <h2 className="text-lg font-extrabold text-[#1C1C1C]">{rider.name}</h2>
                <p className="text-xs text-slate-600 break-all">{rider.email}</p>
                <p className="text-xs text-slate-500 tabular-nums">+91 {rider.phone}</p>
                <p className="text-xs font-semibold text-[#16A34A] mt-0.5">
                  {rider.vehicleType} · {rider.vehicleNumber} · PIN Verified
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleLogout()}
              className="min-h-[44px] px-4 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-[#DC2626] inline-flex items-center gap-2"
            >
              <LogOut className="w-4 h-4" />
              Log out from Partner App
            </button>
          </section>
        )}
      </main>

      <footer className="bg-white border-t border-slate-200 px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
        <PortalFooterLinks activePortal="partner" onNavigatePortal={onNavigatePortal} />
        <p>
          Support Team:{' '}
          <a href="mailto:zovifooddelivery99@gmail.com" className="font-semibold text-[#E23744] hover:underline">
            zovifooddelivery99@gmail.com
          </a>
        </p>
      </footer>

      {actionMsg && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 bg-[#1C1C1C] text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-lg whitespace-nowrap">
          {actionMsg}
        </div>
      )}
    </div>
  );
};
