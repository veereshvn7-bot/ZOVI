import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BellRing,
  Bike,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ImagePlus,
  KeyRound,
  LayoutDashboard,
  LocateFixed,
  Lock,
  LogOut,
  Mail,
  MapPin,
  MessageCircle,
  Pencil,
  Plus,
  ReceiptText,
  RefreshCw,
  Search,
  ShieldCheck,
  Store,
  Trash2,
  Upload,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  AdminOverview,
  DeliveryZone,
  MenuItem,
  OrderStage,
  PaymentStatus,
  PortalKey,
  Restaurant,
  VegType,
} from '../../types';
import {
  DEFAULT_DELIVERY_RADIUS_KM,
  PRESET_AREAS,
  checkDeliveryServiceability,
} from '../../utils/location';
import {
  playZoviOrderChime,
  startZoviRingLoop,
  stopZoviRingLoop,
  unlockZoviAudio,
} from '../../utils/zoviSound';
import {
  buildWhatsAppDeepLink,
  formatOrderWhatsAppMessage,
} from '../../utils/whatsapp';
import { FoodImage } from '../FoodImage';
import { PortalFooterLinks } from '../PortalFooterLinks';
import { VegBadge } from '../VegBadge';

interface AdminPortalProps {
  onNavigatePortal: (portal: PortalKey) => void;
}

type AdminSection = 'overview' | 'orders' | 'restaurants' | 'partners' | 'locations' | 'bookings';

const STAGE_LABEL: Record<OrderStage, string> = {
  confirmed: 'Confirmed',
  preparing: 'Preparing',
  on_the_way: 'On the way',
  delivered: 'Delivered',
};

const STAGE_TEXT_COLOR: Record<OrderStage, string> = {
  confirmed: 'text-amber-700',
  preparing: 'text-blue-700',
  on_the_way: 'text-[#E23744]',
  delivered: 'text-[#16A34A]',
};

export const AdminPortal: React.FC<AdminPortalProps> = ({ onNavigatePortal }) => {
  const [authLoading, setAuthLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [adminToken, setAdminToken] = useState('');
  const [passcodeInput, setPasscodeInput] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Forgot PIN / Passcode recovery state
  const [forgotMode, setForgotMode] = useState(false);
  const [resetContact, setResetContact] = useState('');
  const [resetOtpSent, setResetOtpSent] = useState(false);
  const [resetOtp, setResetOtp] = useState('');
  const [resetPreviewOtp, setResetPreviewOtp] = useState<string | null>(null);
  const [resetNewPin, setResetNewPin] = useState('');
  const [resetConfirmPin, setResetConfirmPin] = useState('');
  const [resetCooldown, setResetCooldown] = useState(0);
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetBusy, setResetBusy] = useState(false);
  const [newAdminPin, setNewAdminPin] = useState('');
  const [savingAdminPin, setSavingAdminPin] = useState(false);

  const [section, setSection] = useState<AdminSection>('overview');
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [orderSearch, setOrderSearch] = useState('');
  const [orderFilter, setOrderFilter] = useState<'all' | 'active' | 'delivered'>('all');

  const [showAddRestaurant, setShowAddRestaurant] = useState(false);
  const [newRestStoreType, setNewRestStoreType] = useState<'restaurant' | 'grocery'>('restaurant');
  const [newRestName, setNewRestName] = useState('');
  const [newRestArea, setNewRestArea] = useState('Jewargi');
  const [newRestCategory, setNewRestCategory] = useState('North Indian');
  const [newRestMins, setNewRestMins] = useState('25');
  const [newRestPrice, setNewRestPrice] = useState('250');
  const [newRestOffer, setNewRestOffer] = useState('20% OFF');
  const [newRestImage, setNewRestImage] = useState('');
  const [newRestVeg, setNewRestVeg] = useState(false);
  const [confirmDeleteStoreId, setConfirmDeleteStoreId] = useState<string | null>(null);
  const [deletingStoreId, setDeletingStoreId] = useState<string | null>(null);

  const [expandedRestId, setExpandedRestId] = useState<string | null>(null);
  const [newDishName, setNewDishName] = useState('');
  const [newDishPrice, setNewDishPrice] = useState('249');
  const [newDishMrp, setNewDishMrp] = useState('');
  const [newDishUnit, setNewDishUnit] = useState('');
  const [newDishCat, setNewDishCat] = useState('Recommended');
  const [newDishDesc, setNewDishDesc] = useState('');
  const [newDishImage, setNewDishImage] = useState('');
  const [newDishVeg, setNewDishVeg] = useState<VegType>('veg');

  // Edit store photo & item price/image state
  const [editingStoreId, setEditingStoreId] = useState<string | null>(null);
  const [editStoreImage, setEditStoreImage] = useState('');
  const [editStoreName, setEditStoreName] = useState('');
  const [editStoreArea, setEditStoreArea] = useState('');
  const [editStorePrice, setEditStorePrice] = useState('');
  const [editStoreMins, setEditStoreMins] = useState('');
  const [editStoreOffer, setEditStoreOffer] = useState('');
  const [savingStoreId, setSavingStoreId] = useState<string | null>(null);

  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editItemName, setEditItemName] = useState('');
  const [editItemPrice, setEditItemPrice] = useState('');
  const [editItemMrp, setEditItemMrp] = useState('');
  const [editItemUnit, setEditItemUnit] = useState('');
  const [editItemCategory, setEditItemCategory] = useState('');
  const [editItemImage, setEditItemImage] = useState('');
  const [editItemVeg, setEditItemVeg] = useState<VegType>('veg');
  const [savingItemId, setSavingItemId] = useState<string | null>(null);
  const [uploadingImageKey, setUploadingImageKey] = useState<string | null>(null);

  const [copiedPinId, setCopiedPinId] = useState<string | null>(null);
  const [busyRiderId, setBusyRiderId] = useState<string | null>(null);

  // Location Control state (default 8 km radius)
  const [zoneName, setZoneName] = useState('');
  const [zoneLat, setZoneLat] = useState('12.9784');
  const [zoneLng, setZoneLng] = useState('77.6408');
  const [zoneRadiusKm, setZoneRadiusKm] = useState(String(DEFAULT_DELIVERY_RADIUS_KM));
  const [zoneSaving, setZoneSaving] = useState(false);
  const [zoneError, setZoneError] = useState<string | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [editingRadiusById, setEditingRadiusById] = useState<Record<string, string>>({});
  const [testPresetName, setTestPresetName] = useState(PRESET_AREAS[6]?.name || 'Whitefield (12 km)');

  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('zovi_admin_sound_enabled');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [bankUpiInput, setBankUpiInput] = useState('');
  const [savingBankUpi, setSavingBankUpi] = useState(false);
  const [deliveryFeeInput, setDeliveryFeeInput] = useState('35');
  const [freeThresholdInput, setFreeThresholdInput] = useState('499');
  const [platformFeeInput, setPlatformFeeInput] = useState('6');
  const [otherFeeInput, setOtherFeeInput] = useState('0');
  const [otherFeeLabelInput, setOtherFeeLabelInput] = useState('Packaging & Handling');
  const [riderBaseInput, setRiderBaseInput] = useState('30');
  const [savingPricing, setSavingPricing] = useState(false);
  const pricingLoadedRef = useRef(false);
  const [sound24x7, setSound24x7] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('zovi_admin_24x7_sound');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [ringingOrderId, setRingingOrderId] = useState<string | null>(null);
  const [isTestRinging, setIsTestRinging] = useState(false);
  const soundEnabledRef = useRef(soundEnabled);
  const sound24x7Ref = useRef(sound24x7);
  const isTestRingingRef = useRef(false);
  const seenOrderIdsRef = useRef<Set<string> | null>(null);
  const silencedOrderIdsRef = useRef<Set<string>>(new Set());
  const dataRef = useRef<AdminOverview | null>(null);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
    try {
      localStorage.setItem('zovi_admin_sound_enabled', String(soundEnabled));
    } catch {}
  }, [soundEnabled]);

  useEffect(() => {
    sound24x7Ref.current = sound24x7;
    try {
      localStorage.setItem('zovi_admin_24x7_sound', String(sound24x7));
    } catch {}
  }, [sound24x7]);

  useEffect(() => {
    isTestRingingRef.current = isTestRinging;
  }, [isTestRinging]);

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  // Auto-unlock browser audio on first pointer/key gesture inside Admin Portal
  useEffect(() => {
    const unlock = () => {
      unlockZoviAudio();
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      stopZoviRingLoop();
    };
  }, []);

  // Keep screen awake when 24x7 Continuous Order Sound is enabled on Android
  useEffect(() => {
    if (!authenticated || !soundEnabled || !sound24x7) return;
    let wakeLock: { release: () => Promise<void> } | null = null;
    const requestWake = async () => {
      try {
        const nav = navigator as Navigator & {
          wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
        };
        if (nav.wakeLock && document.visibilityState === 'visible') {
          wakeLock = await nav.wakeLock.request('screen');
        }
      } catch {
        // Wake lock unsupported or blocked by battery saver
      }
    };
    void requestWake();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void requestWake();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      if (wakeLock) {
        void wakeLock.release().catch(() => {});
      }
    };
  }, [authenticated, soundEnabled, sound24x7]);

  const handleStopRing = useCallback((silencePending = true) => {
    if (silencePending) {
      if (ringingOrderId) {
        silencedOrderIdsRef.current.add(ringingOrderId);
      }
      dataRef.current?.orders.forEach((o) => {
        if (o.paymentStatus === 'pending_verification') {
          silencedOrderIdsRef.current.add(o.id);
        }
      });
    }
    stopZoviRingLoop();
    setRingingOrderId(null);
    setIsTestRinging(false);
    isTestRingingRef.current = false;
  }, [ringingOrderId]);

  const handleToggleSound = () => {
    unlockZoviAudio();
    if (soundEnabled) {
      setSoundEnabled(false);
      soundEnabledRef.current = false;
      stopZoviRingLoop();
      setIsTestRinging(false);
      isTestRingingRef.current = false;
      showNotice('Order alert sound muted');
    } else {
      setSoundEnabled(true);
      soundEnabledRef.current = true;
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
        void Notification.requestPermission().catch(() => {});
      }
      if (ringingOrderId) {
        startZoviRingLoop(2200);
      } else {
        playZoviOrderChime(true);
      }
      showNotice('24×7 ZOvi Order Sound ON');
    }
  };

  const handleToggle24x7 = () => {
    unlockZoviAudio();
    const next = !sound24x7;
    setSound24x7(next);
    sound24x7Ref.current = next;
    if (next) {
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
        void Notification.requestPermission().catch(() => {});
      }
      silencedOrderIdsRef.current.clear();
      const pending = dataRef.current?.orders.find((o) => o.paymentStatus === 'pending_verification');
      if (pending) {
        setRingingOrderId(pending.id);
        if (soundEnabledRef.current) {
          startZoviRingLoop(2200);
        }
      }
      showNotice('24×7 Continuous Ring ON — rings until order is verified or stopped');
    } else {
      showNotice('Alert set to New Orders Only');
    }
  };

  const handleToggleTestRing = () => {
    unlockZoviAudio();
    if (isTestRinging) {
      stopZoviRingLoop();
      setIsTestRinging(false);
      isTestRingingRef.current = false;
      if (ringingOrderId && soundEnabledRef.current) {
        startZoviRingLoop(2200);
      }
      showNotice('Test ring stopped');
    } else {
      if (!soundEnabled) {
        setSoundEnabled(true);
        soundEnabledRef.current = true;
      }
      setIsTestRinging(true);
      isTestRingingRef.current = true;
      startZoviRingLoop(2200);
      showNotice('Testing 24×7 continuous ZOvi Tune — tap Stop Test to silence');
    }
  };

  const showNotice = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  };

  const authHeaders = useCallback((): HeadersInit => {
    return {
      'Content-Type': 'application/json',
      'X-Requested-With': 'ZOvi-App',
      ...(adminToken ? { Authorization: `Bearer ${adminToken}` } : {}),
    };
  }, [adminToken]);

  const fetchOverview = useCallback(async () => {
    setLoadingData(true);
    setDataError(null);
    try {
      const res = await fetch('/api/admin/overview', {
        credentials: 'include',
        headers: adminToken ? { Authorization: `Bearer ${adminToken}` } : undefined,
      });
      if (res.status === 401) {
        handleStopRing();
        seenOrderIdsRef.current = null;
        setAuthenticated(false);
        return;
      }
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setDataError(json.error || 'Could not load admin dashboard.');
        return;
      }
      const overview = json as AdminOverview;
      setData(overview);
      if (overview.integrations?.merchantUpiId) {
        setBankUpiInput((prev) => prev || overview.integrations!.merchantUpiId);
      }
      if (overview.pricingSettings && !pricingLoadedRef.current) {
        pricingLoadedRef.current = true;
        setDeliveryFeeInput(String(overview.pricingSettings.deliveryFee));
        setFreeThresholdInput(String(overview.pricingSettings.freeDeliveryThreshold));
        setPlatformFeeInput(String(overview.pricingSettings.platformFee));
        setOtherFeeInput(String(overview.pricingSettings.otherFee));
        setOtherFeeLabelInput(overview.pricingSettings.otherFeeLabel || 'Packaging & Handling');
        setRiderBaseInput(String(overview.pricingSettings.riderBasePayout));
      }

      if (Array.isArray(overview.orders)) {
        let triggerOrderId: string | null = null;
        let isFreshArrival = false;
        if (seenOrderIdsRef.current === null) {
          seenOrderIdsRef.current = new Set(overview.orders.map((o) => o.id));
          if (sound24x7Ref.current) {
            const unverified = overview.orders.find(
              (o) => o.paymentStatus === 'pending_verification' && !silencedOrderIdsRef.current.has(o.id)
            );
            if (unverified) triggerOrderId = unverified.id;
          }
        } else {
          const newOrders = overview.orders.filter(
            (o) => !seenOrderIdsRef.current!.has(o.id)
          );
          overview.orders.forEach((o) => seenOrderIdsRef.current!.add(o.id));
          if (newOrders.length > 0) {
            triggerOrderId = newOrders[0].id;
            isFreshArrival = true;
            silencedOrderIdsRef.current.delete(triggerOrderId);
          } else if (sound24x7Ref.current) {
            const unverified = overview.orders.find(
              (o) => o.paymentStatus === 'pending_verification' && !silencedOrderIdsRef.current.has(o.id)
            );
            if (unverified) triggerOrderId = unverified.id;
          }
        }

        if (triggerOrderId) {
          setRingingOrderId(triggerOrderId);
          if (soundEnabledRef.current) {
            startZoviRingLoop(2200);
          }
          if (
            isFreshArrival &&
            typeof window !== 'undefined' &&
            'Notification' in window &&
            Notification.permission === 'granted'
          ) {
            const freshOrder = overview.orders.find((o) => o.id === triggerOrderId);
            try {
              new Notification(`New ZOvi Order #${triggerOrderId}`, {
                body: freshOrder
                  ? `₹${freshOrder.total} · ${freshOrder.restaurantName} · Tap to verify payment`
                  : 'New customer order received — tap to verify payment',
                icon: '/pwa-192x192.png',
              });
            } catch {
              // Ignore restricted notification environments
            }
          }
        } else if (!isTestRingingRef.current) {
          const hasAnyPending = overview.orders.some(
            (o) => o.paymentStatus === 'pending_verification' && !silencedOrderIdsRef.current.has(o.id)
          );
          if (!hasAnyPending) {
            setRingingOrderId(null);
            stopZoviRingLoop();
          }
        }
      }
    } catch {
      setDataError('Unable to reach ZOvi server.');
    } finally {
      setLoadingData(false);
    }
  }, [adminToken, handleStopRing]);

  useEffect(() => {
    let active = true;
    fetch('/api/admin/status', { credentials: 'include' })
      .then((res) => res.json())
      .then((json) => {
        if (!active) return;
        setNeedsSetup(!!json.needsSetup);
        setAuthenticated(!!json.authenticated);
      })
      .catch(() => {
        if (active) setAuthError('Unable to check admin status.');
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!authenticated) return;
    void fetchOverview();
    const timer = window.setInterval(() => {
      void fetchOverview();
    }, 2500);
    return () => window.clearInterval(timer);
  }, [authenticated, fetchOverview]);

  const handleSaveBankUpi = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = bankUpiInput.trim().toLowerCase();
    if (!/^[a-z0-9._-]{2,64}@[a-z0-9]{2,32}$/.test(cleaned)) {
      showNotice('Enter a valid Bank UPI ID (e.g. 8050006069@upi)');
      return;
    }
    setSavingBankUpi(true);
    try {
      const res = await fetch('/api/admin/payment-settings', {
        method: 'PATCH',
        credentials: 'include',
        headers: authHeaders(),
        body: JSON.stringify({ merchantUpiId: cleaned }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        showNotice(json.error || 'Could not update Bank UPI ID');
        return;
      }
      setBankUpiInput(json.merchantUpiId);
      showNotice(`Bank UPI ID updated to ${json.merchantUpiId} — live on all QR codes`);
      void fetchOverview();
    } catch {
      showNotice('Network error while updating Bank UPI ID');
    } finally {
      setSavingBankUpi(false);
    }
  };

  useEffect(() => {
    if (resetCooldown <= 0) return;
    const t = window.setTimeout(() => setResetCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [resetCooldown]);

  const handleRequestPinResetOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    unlockZoviAudio();
    setResetError(null);
    if (!resetContact.trim()) {
      setResetError('Enter owner mobile number or owner email.');
      return;
    }
    setResetBusy(true);
    try {
      const res = await fetch('/api/admin/forgot-pin/request', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'ZOvi-App',
        },
        body: JSON.stringify({ contact: resetContact.trim() }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setResetError(json.error || 'Could not send reset OTP.');
        if (json.retryAfterSec) setResetCooldown(Number(json.retryAfterSec));
        return;
      }
      setResetOtpSent(true);
      setResetCooldown(30);
      setResetPreviewOtp(json.previewOtp || null);
    } catch {
      setResetError('Network error while requesting OTP.');
    } finally {
      setResetBusy(false);
    }
  };

  const handleConfirmPinReset = async (e: React.FormEvent) => {
    e.preventDefault();
    unlockZoviAudio();
    setResetError(null);
    if (!/^\d{6}$/.test(resetOtp.trim())) {
      setResetError('Enter the 6-digit recovery OTP.');
      return;
    }
    if (resetNewPin.trim().length < 6) {
      setResetError('New PIN / Passcode must be at least 6 characters.');
      return;
    }
    if (resetNewPin !== resetConfirmPin) {
      setResetError('New PINs do not match.');
      return;
    }
    setResetBusy(true);
    try {
      const res = await fetch('/api/admin/forgot-pin/reset', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'ZOvi-App',
        },
        body: JSON.stringify({
          contact: resetContact.trim(),
          otp: resetOtp.trim(),
          newPasscode: resetNewPin.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setResetError(json.error || 'Could not reset Admin PIN.');
        return;
      }
      setAdminToken(json.token || '');
      setNeedsSetup(false);
      setAuthenticated(true);
      setForgotMode(false);
      setResetOtpSent(false);
      setResetOtp('');
      setResetPreviewOtp(null);
      setResetNewPin('');
      setResetConfirmPin('');
      setPasscodeInput('');
      showNotice('Admin PIN updated — welcome back');
    } catch {
      setResetError('Network error while resetting PIN.');
    } finally {
      setResetBusy(false);
    }
  };

  const handleChangeAdminPin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newAdminPin.trim();
    if (cleaned.length < 6 || cleaned.length > 64) {
      showNotice('Admin PIN / Passcode must be at least 6 characters');
      return;
    }
    setSavingAdminPin(true);
    try {
      const res = await fetch('/api/admin/change-passcode', {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(),
        body: JSON.stringify({ newPasscode: cleaned }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        showNotice(json.error || 'Could not update Admin PIN');
        return;
      }
      setNewAdminPin('');
      showNotice('Admin PIN / Passcode updated successfully');
    } catch {
      showNotice('Network error while updating Admin PIN');
    } finally {
      setSavingAdminPin(false);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    unlockZoviAudio();
    setAuthError(null);

    if (needsSetup) {
      if (passcodeInput.trim().length < 6) {
        setAuthError('Passcode must be at least 6 characters.');
        return;
      }
      if (passcodeInput !== confirmPasscode) {
        setAuthError('Passcodes do not match.');
        return;
      }
    }

    setAuthSubmitting(true);
    try {
      const endpoint = needsSetup ? '/api/admin/setup' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'ZOvi-App',
        },
        body: JSON.stringify({ passcode: passcodeInput.trim() }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setAuthError(json.error || 'Authentication failed.');
        return;
      }
      setAdminToken(json.token || '');
      setNeedsSetup(false);
      setAuthenticated(true);
      setPasscodeInput('');
      setConfirmPasscode('');
    } catch {
      setAuthError('Network error. Please try again.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    handleStopRing();
    seenOrderIdsRef.current = null;
    try {
      await fetch('/api/admin/logout', {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(),
      });
    } catch {
      // Ignore error
    }
    setAuthenticated(false);
    setAdminToken('');
    setData(null);
  };

  const handleUpdateOrder = async (
    orderId: string,
    payload: { stage?: OrderStage; riderId?: string; paymentStatus?: PaymentStatus }
  ) => {
    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: authHeaders(),
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (res.ok) {
        silencedOrderIdsRef.current.add(orderId);
        if (ringingOrderId === orderId) {
          handleStopRing(true);
        }
        showNotice(
          payload.paymentStatus === 'verified'
            ? `Payment verified for #${orderId} — ready for dispatch`
            : payload.paymentStatus === 'rejected'
              ? `Payment rejected for #${orderId}`
              : `Order #${orderId} updated`
        );
        void fetchOverview();
      } else {
        showNotice(json.error || 'Could not update order');
      }
    } catch {
      showNotice('Failed to update order');
    }
  };

  const handleToggleRestaurantOpen = async (rest: Restaurant) => {
    try {
      const res = await fetch(`/api/admin/restaurants/${rest.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: authHeaders(),
        body: JSON.stringify({ isOpen: rest.isOpen === false }),
      });
      if (res.ok) {
        showNotice(`${rest.name} is now ${rest.isOpen === false ? 'Open' : 'Paused'}`);
        void fetchOverview();
      }
    } catch {
      showNotice('Failed to update restaurant status');
    }
  };

  const handleAddRestaurant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRestName.trim()) return;
    try {
      const res = await fetch('/api/admin/restaurants', {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(),
        body: JSON.stringify({
          storeType: newRestStoreType,
          name: newRestName.trim(),
          area: newRestArea.trim(),
          primaryCategory: newRestStoreType === 'grocery' ? 'Groceries' : newRestCategory,
          deliveryMins: Number(newRestMins),
          priceForOne: Number(newRestPrice),
          offerHeadline: newRestOffer.trim(),
          image: newRestImage.trim() || undefined,
          pureVeg: newRestStoreType === 'grocery' ? true : newRestVeg,
        }),
      });
      if (res.ok) {
        showNotice(`${newRestName.trim()} added — live in Customer App`);
        setNewRestName('');
        setNewRestImage('');
        setNewRestStoreType('restaurant');
        setShowAddRestaurant(false);
        void fetchOverview();
      }
    } catch {
      showNotice('Could not create store');
    }
  };

  const handleDeleteRestaurant = async (restId: string, restName: string) => {
    setDeletingStoreId(restId);
    try {
      const res = await fetch(`/api/admin/restaurants/${restId}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: authHeaders(),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showNotice(json.error || 'Could not delete store');
        return;
      }
      if (expandedRestId === restId) setExpandedRestId(null);
      if (editingStoreId === restId) setEditingStoreId(null);
      setConfirmDeleteStoreId(null);
      showNotice(`${restName} deleted from Admin & Customer App`);
      void fetchOverview();
    } catch {
      showNotice('Network error while deleting store');
    } finally {
      setDeletingStoreId(null);
    }
  };

  const compressImageToDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read file'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Invalid image file'));
        img.onload = () => {
          const maxDim = 1000;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width >= height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Canvas not supported'));
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', 0.82));
        };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });

  const handleUploadPhotoFile = async (
    file: File | undefined,
    key: string,
    onUploaded: (url: string) => void
  ) => {
    if (!file) return;
    setUploadingImageKey(key);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      const res = await fetch('/api/admin/upload-image', {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(),
        body: JSON.stringify({ dataUrl }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok || !json.url) {
        showNotice(json.error || 'Could not upload photo');
        return;
      }
      onUploaded(json.url);
      showNotice('Photo uploaded — click Save to apply');
    } catch {
      showNotice('Could not process image file');
    } finally {
      setUploadingImageKey(null);
    }
  };

  const startEditStore = (rest: Restaurant) => {
    if (editingStoreId === rest.id) {
      setEditingStoreId(null);
      return;
    }
    setEditingStoreId(rest.id);
    setEditStoreName(rest.name);
    setEditStoreArea(rest.area);
    setEditStorePrice(String(rest.priceForOne));
    setEditStoreMins(String(rest.deliveryMins));
    setEditStoreOffer(rest.offerHeadline || '');
    setEditStoreImage(rest.image || '');
  };

  const handleSaveStoreEdit = async (restId: string) => {
    setSavingStoreId(restId);
    try {
      const res = await fetch(`/api/admin/restaurants/${restId}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: authHeaders(),
        body: JSON.stringify({
          name: editStoreName.trim(),
          area: editStoreArea.trim(),
          priceForOne: Number(editStorePrice) || undefined,
          deliveryMins: Number(editStoreMins) || undefined,
          offerHeadline: editStoreOffer.trim() || undefined,
          image: editStoreImage.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        showNotice(json.error || 'Could not update store details');
        return;
      }
      showNotice('Store & pricing rate updated live');
      setEditingStoreId(null);
      void fetchOverview();
    } catch {
      showNotice('Network error while saving store');
    } finally {
      setSavingStoreId(null);
    }
  };

  const handleSavePricingSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPricing(true);
    try {
      const res = await fetch('/api/admin/pricing-settings', {
        method: 'PATCH',
        credentials: 'include',
        headers: authHeaders(),
        body: JSON.stringify({
          deliveryFee: Number(deliveryFeeInput || 0),
          freeDeliveryThreshold: Number(freeThresholdInput || 0),
          platformFee: Number(platformFeeInput || 0),
          otherFee: Number(otherFeeInput || 0),
          otherFeeLabel: otherFeeLabelInput.trim() || 'Packaging & Handling',
          riderBasePayout: Number(riderBaseInput || 0),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        showNotice(json.error || 'Could not save billing rates');
        return;
      }
      showNotice('Delivery Charges, Platform Fee & Rider Payout updated live');
      void fetchOverview();
    } catch {
      showNotice('Network error while saving pricing settings');
    } finally {
      setSavingPricing(false);
    }
  };

  const startEditItem = (item: MenuItem) => {
    if (editingItemId === item.id) {
      setEditingItemId(null);
      return;
    }
    setEditingItemId(item.id);
    setEditItemName(item.name);
    setEditItemPrice(String(item.price));
    setEditItemMrp(item.mrp ? String(item.mrp) : '');
    setEditItemUnit(item.unitLabel || '');
    setEditItemCategory(item.category || '');
    setEditItemImage(item.image || '');
    setEditItemVeg(item.vegType);
  };

  const handleSaveItemEdit = async (restaurantId: string, itemId: string) => {
    const parsedPrice = Math.floor(Number(editItemPrice));
    if (!Number.isFinite(parsedPrice) || parsedPrice < 1) {
      showNotice('Enter a valid price (₹1 or more)');
      return;
    }
    setSavingItemId(itemId);
    try {
      const res = await fetch(`/api/admin/restaurants/${restaurantId}/menu/${itemId}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: authHeaders(),
        body: JSON.stringify({
          name: editItemName.trim(),
          price: parsedPrice,
          mrp: editItemMrp.trim() ? Number(editItemMrp) : 0,
          unitLabel: editItemUnit.trim(),
          category: editItemCategory.trim(),
          vegType: editItemVeg,
          image: editItemImage.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        showNotice(json.error || 'Could not save changes');
        return;
      }
      showNotice('Price & image updated live');
      setEditingItemId(null);
      void fetchOverview();
    } catch {
      showNotice('Network error while saving item');
    } finally {
      setSavingItemId(null);
    }
  };

  const handleAddMenuItem = async (restaurantId: string, e: React.FormEvent) => {
    e.preventDefault();
    if (!newDishName.trim()) return;
    try {
      const res = await fetch(`/api/admin/restaurants/${restaurantId}/menu`, {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(),
        body: JSON.stringify({
          name: newDishName.trim(),
          price: Number(newDishPrice),
          mrp: newDishMrp.trim() ? Number(newDishMrp) : undefined,
          unitLabel: newDishUnit.trim() || undefined,
          category: newDishCat.trim() || 'Recommended',
          description: newDishDesc.trim(),
          image: newDishImage.trim() || undefined,
          vegType: newDishVeg,
          isBestseller: true,
        }),
      });
      if (res.ok) {
        showNotice(`Item "${newDishName.trim()}" added`);
        setNewDishName('');
        setNewDishMrp('');
        setNewDishUnit('');
        setNewDishDesc('');
        setNewDishImage('');
        void fetchOverview();
      }
    } catch {
      showNotice('Could not add menu item');
    }
  };

  const handleDeleteMenuItem = async (restaurantId: string, itemId: string) => {
    try {
      const res = await fetch(`/api/admin/restaurants/${restaurantId}/menu/${itemId}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: authHeaders(),
      });
      if (res.ok) {
        showNotice('Item removed');
        if (editingItemId === itemId) setEditingItemId(null);
        void fetchOverview();
      }
    } catch {
      showNotice('Could not delete menu item');
    }
  };

  const handleApproveRider = async (riderId: string, name: string) => {
    setBusyRiderId(riderId);
    try {
      const res = await fetch(`/api/admin/riders/${riderId}/approve`, {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        showNotice(
          json.emailSent
            ? `Approved ${name || 'rider'} · PIN ${json.issuedPin} emailed via SMTP`
            : `Approved ${name || 'rider'} · PIN ${json.issuedPin} ready (use Send PIN)`
        );
        void fetchOverview();
      } else {
        showNotice(json.error || 'Could not approve rider');
      }
    } catch {
      showNotice('Could not approve rider');
    } finally {
      setBusyRiderId(null);
    }
  };

  const handleRegeneratePin = async (riderId: string, name: string) => {
    setBusyRiderId(riderId);
    try {
      const res = await fetch(`/api/admin/riders/${riderId}/regenerate-pin`, {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        showNotice(
          json.emailSent
            ? `New PIN ${json.issuedPin} emailed to ${name || 'rider'}`
            : `New PIN ${json.issuedPin} generated (use Send PIN)`
        );
        void fetchOverview();
      } else {
        showNotice(json.error || 'Could not regenerate PIN');
      }
    } catch {
      showNotice('Could not regenerate PIN');
    } finally {
      setBusyRiderId(null);
    }
  };

  const handleSendPinEmail = async (riderId: string, email: string, mailtoHref: string) => {
    setBusyRiderId(riderId);
    try {
      const res = await fetch(`/api/admin/riders/${riderId}/send-pin-email`, {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(),
      });
      const json = await res.json();
      if (res.ok && json.emailSent) {
        showNotice(`Duty PIN emailed directly to ${email}`);
      } else {
        showNotice(json.emailNote || 'Opening pre-filled Gmail composer');
        window.location.href = mailtoHref;
      }
    } catch {
      window.location.href = mailtoHref;
    } finally {
      setBusyRiderId(null);
    }
  };

  const handleSuspendRider = async (riderId: string) => {
    setBusyRiderId(riderId);
    try {
      const res = await fetch(`/api/admin/riders/${riderId}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: authHeaders(),
        body: JSON.stringify({ approvalStatus: 'suspended' }),
      });
      if (res.ok) {
        showNotice('Rider suspended');
        void fetchOverview();
      } else {
        showNotice('Could not suspend rider');
      }
    } catch {
      showNotice('Could not suspend rider');
    } finally {
      setBusyRiderId(null);
    }
  };

  const handleCopyPin = (riderId: string, pin: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(pin).catch(() => {});
    }
    setCopiedPinId(riderId);
    showNotice(`Copied Duty PIN ${pin}`);
    window.setTimeout(() => setCopiedPinId(null), 2000);
  };

  const handleUseAdminGps = () => {
    if (!navigator.geolocation) {
      setZoneError('GPS is not supported in this browser.');
      return;
    }
    setGpsLoading(true);
    setZoneError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setZoneLat(pos.coords.latitude.toFixed(6));
        setZoneLng(pos.coords.longitude.toFixed(6));
        if (!zoneName.trim()) setZoneName('Main Store Location');
        setGpsLoading(false);
        showNotice('GPS coordinates captured');
      },
      () => {
        setZoneError('Could not read GPS location. Allow location access or enter coordinates.');
        setGpsLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleToggleZoneEnforcement = async (nextEnforced: boolean) => {
    try {
      const res = await fetch('/api/admin/locations/settings', {
        method: 'PATCH',
        credentials: 'include',
        headers: authHeaders(),
        body: JSON.stringify({ enforced: nextEnforced }),
      });
      if (res.ok) {
        showNotice(
          nextEnforced
            ? 'Delivery radius restriction turned ON'
            : 'Delivery radius restriction turned OFF'
        );
        void fetchOverview();
      }
    } catch {
      showNotice('Could not update location setting');
    }
  };

  const handleAddDeliveryZone = async (e: React.FormEvent) => {
    e.preventDefault();
    setZoneError(null);
    const latNum = Number(zoneLat);
    const lngNum = Number(zoneLng);
    const radiusNum = Number(zoneRadiusKm);
    if (zoneName.trim().length < 2) {
      setZoneError('Enter a location name (at least 2 characters).');
      return;
    }
    if (!Number.isFinite(latNum) || !Number.isFinite(lngNum)) {
      setZoneError('Enter valid latitude and longitude.');
      return;
    }
    if (!Number.isFinite(radiusNum) || radiusNum < 1 || radiusNum > 100) {
      setZoneError('Delivery radius must be between 1 and 100 km.');
      return;
    }
    setZoneSaving(true);
    try {
      const res = await fetch('/api/admin/locations', {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(),
        body: JSON.stringify({
          name: zoneName.trim(),
          lat: latNum,
          lng: lngNum,
          radiusKm: radiusNum,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setZoneError(json.error || 'Could not add delivery location.');
        return;
      }
      setZoneName('');
      setZoneRadiusKm(String(DEFAULT_DELIVERY_RADIUS_KM));
      showNotice(`Added ${json.zone.name} (${json.zone.radiusKm} km radius)`);
      void fetchOverview();
    } catch {
      setZoneError('Network error while saving location.');
    } finally {
      setZoneSaving(false);
    }
  };

  const handleUpdateZone = async (
    zone: DeliveryZone,
    patch: { radiusKm?: number; active?: boolean }
  ) => {
    try {
      const res = await fetch(`/api/admin/locations/${zone.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: authHeaders(),
        body: JSON.stringify(patch),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        showNotice(
          patch.radiusKm !== undefined
            ? `${zone.name} updated to ${patch.radiusKm} km`
            : `${zone.name} ${patch.active ? 'activated' : 'paused'}`
        );
        void fetchOverview();
      } else {
        showNotice(json.error || 'Could not update delivery zone');
      }
    } catch {
      showNotice('Could not update delivery zone');
    }
  };

  const handleDeleteZone = async (zone: DeliveryZone) => {
    try {
      const res = await fetch(`/api/admin/locations/${zone.id}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: authHeaders(),
      });
      if (res.ok) {
        showNotice(`Removed ${zone.name}`);
        void fetchOverview();
      } else {
        showNotice('Could not remove zone');
      }
    } catch {
      showNotice('Could not remove zone');
    }
  };

  const filteredOrders = useMemo(() => {
    if (!data) return [];
    const q = orderSearch.trim().toLowerCase();
    return data.orders.filter((o) => {
      if (orderFilter === 'active' && o.stage === 'delivered') return false;
      if (orderFilter === 'delivered' && o.stage !== 'delivered') return false;
      if (!q) return true;
      return (
        o.id.toLowerCase().includes(q) ||
        o.restaurantName.toLowerCase().includes(q) ||
        (o.customerName || '').toLowerCase().includes(q) ||
        (o.customerPhone || '').includes(q) ||
        o.riderName.toLowerCase().includes(q)
      );
    });
  }, [data, orderSearch, orderFilter]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#0F172A] text-white flex flex-col items-center justify-center p-6">
        <span className="font-display font-extrabold italic text-4xl tracking-tight text-[#E23744]">
          ZOvi
        </span>
        <p className="text-xs text-slate-400 mt-2">Loading Admin Console...</p>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-between p-4 sm:p-6">
        <div className="max-w-md w-full mx-auto my-auto bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-11 h-11 rounded-xl bg-[#0F172A] text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-[#E23744]" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-[#0F172A]">ZOvi Admin Portal</h1>
              <p className="text-xs text-slate-500">
                {forgotMode
                  ? 'Owner OTP verification · Reset Admin PIN'
                  : needsSetup
                    ? 'First-time setup · Claim your admin passcode'
                    : 'Authorized operations access only'}
              </p>
            </div>
          </div>

          {forgotMode ? (
            !resetOtpSent ? (
              <form onSubmit={(e) => void handleRequestPinResetOtp(e)} className="space-y-4">
                <div>
                  <label htmlFor="admin-reset-contact" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Registered Owner Mobile or Email
                  </label>
                  <input
                    id="admin-reset-contact"
                    type="text"
                    required
                    value={resetContact}
                    onChange={(e) => {
                      setResetContact(e.target.value);
                      setResetError(null);
                    }}
                    placeholder="e.g. 8050006069 or owner email"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-[#0F172A] focus:outline-none focus:border-[#E23744]"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Enter the business owner mobile number or support email to receive a 6-digit reset OTP.
                  </p>
                </div>

                {resetError && (
                  <p className="text-xs font-semibold text-[#DC2626]" role="alert">
                    {resetError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={resetBusy}
                  className="w-full min-h-[44px] rounded-xl bg-[#E23744] hover:bg-[#CB202D] text-white font-bold text-sm transition-colors disabled:opacity-60"
                >
                  {resetBusy ? 'Sending OTP...' : 'Send Reset OTP'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setForgotMode(false);
                    setResetError(null);
                  }}
                  className="w-full min-h-[40px] text-xs font-bold text-slate-600 hover:text-[#0F172A]"
                >
                  ← Back to Passcode Sign In
                </button>
              </form>
            ) : (
              <form onSubmit={(e) => void handleConfirmPinReset(e)} className="space-y-3.5">
                {resetPreviewOtp && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-bold text-[#16A34A]">ZOvi Instant OTP</p>
                      <p className="text-base font-extrabold font-mono tracking-widest text-[#0F172A]">
                        {resetPreviewOtp}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setResetOtp(resetPreviewOtp)}
                      className="min-h-[34px] px-3 rounded-lg bg-[#16A34A] text-white text-xs font-bold"
                    >
                      Tap to Autofill
                    </button>
                  </div>
                )}

                <div>
                  <label htmlFor="admin-reset-otp" className="block text-xs font-bold text-slate-700 mb-1">
                    6-Digit Recovery OTP
                  </label>
                  <input
                    id="admin-reset-otp"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={resetOtp}
                    onChange={(e) => {
                      setResetOtp(e.target.value.replace(/\D/g, ''));
                      setResetError(null);
                    }}
                    placeholder="Enter 6-digit OTP"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm font-mono font-bold tracking-widest text-[#0F172A] focus:outline-none focus:border-[#E23744]"
                  />
                </div>

                <div>
                  <label htmlFor="admin-reset-new-pin" className="block text-xs font-bold text-slate-700 mb-1">
                    New Admin PIN / Passcode (min 6 chars)
                  </label>
                  <input
                    id="admin-reset-new-pin"
                    type="password"
                    required
                    minLength={6}
                    value={resetNewPin}
                    onChange={(e) => {
                      setResetNewPin(e.target.value);
                      setResetError(null);
                    }}
                    placeholder="Enter new PIN / passcode"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-[#0F172A] focus:outline-none focus:border-[#E23744]"
                  />
                </div>

                <div>
                  <label htmlFor="admin-reset-confirm-pin" className="block text-xs font-bold text-slate-700 mb-1">
                    Confirm New PIN / Passcode
                  </label>
                  <input
                    id="admin-reset-confirm-pin"
                    type="password"
                    required
                    minLength={6}
                    value={resetConfirmPin}
                    onChange={(e) => {
                      setResetConfirmPin(e.target.value);
                      setResetError(null);
                    }}
                    placeholder="Re-enter new PIN / passcode"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-[#0F172A] focus:outline-none focus:border-[#E23744]"
                  />
                </div>

                {resetError && (
                  <p className="text-xs font-semibold text-[#DC2626]" role="alert">
                    {resetError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={resetBusy}
                  className="w-full min-h-[44px] rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white font-bold text-sm transition-colors disabled:opacity-60"
                >
                  {resetBusy ? 'Resetting PIN...' : 'Reset PIN & Open Admin'}
                </button>

                <div className="flex items-center justify-between gap-2 pt-1 text-xs">
                  <button
                    type="button"
                    disabled={resetCooldown > 0 || resetBusy}
                    onClick={() => void handleRequestPinResetOtp()}
                    className="font-bold text-[#E23744] disabled:text-slate-400"
                  >
                    {resetCooldown > 0 ? `Resend OTP in ${resetCooldown}s` : 'Resend OTP'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setResetOtpSent(false);
                      setForgotMode(false);
                      setResetError(null);
                    }}
                    className="font-semibold text-slate-600 hover:text-[#0F172A]"
                  >
                    Back to Sign In
                  </button>
                </div>
              </form>
            )
          ) : (
            <form onSubmit={handleAuthSubmit} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="admin-passcode" className="block text-xs font-bold text-slate-700">
                    {needsSetup ? 'Create Admin Passcode' : 'Admin Passcode'}
                  </label>
                  {!needsSetup && (
                    <button
                      type="button"
                      onClick={() => {
                        setForgotMode(true);
                        setResetOtpSent(false);
                        setResetError(null);
                        setAuthError(null);
                      }}
                      className="text-xs font-bold text-[#E23744] hover:underline"
                    >
                      Forgot PIN?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="admin-passcode"
                    type="password"
                    required
                    minLength={needsSetup ? 6 : 1}
                    value={passcodeInput}
                    onChange={(e) => {
                      setPasscodeInput(e.target.value);
                      setAuthError(null);
                    }}
                    placeholder={needsSetup ? 'Minimum 6 characters' : 'Enter admin passcode'}
                    className="w-full h-11 pl-10 pr-4 rounded-xl border border-slate-200 text-sm text-[#0F172A] focus:outline-none focus:border-[#E23744]"
                  />
                </div>
              </div>

              {needsSetup && (
                <div>
                  <label htmlFor="admin-passcode-confirm" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Confirm Passcode
                  </label>
                  <input
                    id="admin-passcode-confirm"
                    type="password"
                    required
                    value={confirmPasscode}
                    onChange={(e) => {
                      setConfirmPasscode(e.target.value);
                      setAuthError(null);
                    }}
                    placeholder="Re-enter passcode"
                    className="w-full h-11 px-4 rounded-xl border border-slate-200 text-sm text-[#0F172A] focus:outline-none focus:border-[#E23744]"
                  />
                </div>
              )}

              {authError && (
                <p className="text-xs font-semibold text-[#DC2626]" role="alert">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full min-h-[44px] rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white font-bold text-sm transition-colors disabled:opacity-60"
              >
                {authSubmitting
                  ? 'Please wait...'
                  : needsSetup
                    ? 'Set Passcode & Open Admin'
                    : 'Sign In to Admin'}
              </button>
            </form>
          )}

          {needsSetup && !forgotMode && (
            <p className="mt-4 text-[11px] text-slate-500 leading-relaxed">
              This one-time setup stores your passcode securely as a salted hash on the server and locks setup immediately. You can also configure <code className="font-mono text-slate-700">ADMIN_PASSCODE</code> in environment secrets.
            </p>
          )}
        </div>

        <footer className="max-w-4xl mx-auto w-full pt-6 text-center space-y-2 text-xs text-slate-500">
          <PortalFooterLinks activePortal="admin" onNavigatePortal={onNavigatePortal} />
          <p>
            Support:{' '}
            <a href="mailto:zovifooddelivery99@gmail.com" className="text-[#E23744] font-semibold hover:underline">
              zovifooddelivery99@gmail.com
            </a>
          </p>
        </footer>
      </div>
    );
  }

  const pendingRiderCount = data?.metrics.pendingRiders ?? 0;
  const pendingPaymentCount = data?.metrics.pendingPayments ?? 0;

  const navItems: { id: AdminSection; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    {
      id: 'orders',
      label: pendingPaymentCount > 0 ? `Orders (${pendingPaymentCount} pay)` : 'Orders',
      icon: ReceiptText,
    },
    { id: 'restaurants', label: 'Food & Grocery', icon: Store },
    {
      id: 'partners',
      label: pendingRiderCount > 0 ? `Partners (${pendingRiderCount} new)` : 'Partners',
      icon: Bike,
    },
    { id: 'locations', label: 'Location Control', icon: MapPin },
    { id: 'bookings', label: 'Bookings & Users', icon: CalendarDays },
  ];

  const sectionTitle = navItems.find((n) => n.id === section)?.label || 'Overview';

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-white border-r border-slate-200 shrink-0 sticky top-0 h-screen">
        <div className="h-14 px-5 border-b border-slate-200 flex items-center justify-between">
          <span className="font-display font-extrabold italic text-2xl tracking-tight text-[#E23744]">
            ZOvi
          </span>
          <span className="text-xs font-bold text-slate-500">Admin</span>
        </div>

        <nav className="flex-1 p-3 space-y-1" aria-label="Admin sections">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`w-full min-h-[42px] px-3.5 rounded-lg text-sm font-semibold flex items-center gap-3 transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#0F172A] text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-[#0F172A]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="space-y-1.5 text-xs">
            <p className="font-bold text-slate-500">Switch Website</p>
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigatePortal('customer');
              }}
              className="block py-1 text-slate-700 hover:text-[#E23744] font-medium"
            >
              Open Customer App →
            </a>
            <a
              href="/partner"
              onClick={(e) => {
                e.preventDefault();
                onNavigatePortal('partner');
              }}
              className="block py-1 text-slate-700 hover:text-[#E23744] font-medium"
            >
              Open Delivery Partner →
            </a>
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="w-full min-h-[40px] px-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center justify-center gap-2"
          >
            <LogOut className="w-3.5 h-3.5 text-[#E23744]" />
            Log out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract */}
        <header className="sticky top-0 z-20 h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm min-w-0">
            <span className="font-display font-extrabold italic text-xl text-[#E23744] lg:hidden">
              ZOvi
            </span>
            <span className="text-slate-400 hidden sm:inline">ZOvi Admin</span>
            <span className="text-slate-300 hidden sm:inline">/</span>
            <span className="font-bold text-[#0F172A] truncate">{sectionTitle}</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleSound}
              aria-label={soundEnabled ? 'Mute 24x7 Order Sound' : 'Enable 24x7 Order Sound'}
              title={soundEnabled ? '24×7 Order Sound ON (tap to mute)' : 'Order Sound Muted (tap to enable)'}
              className={`min-h-[38px] px-3 rounded-lg border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap ${
                soundEnabled
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                  : 'border-rose-200 bg-rose-50 text-[#DC2626] hover:bg-rose-100'
              }`}
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">
                {soundEnabled ? (sound24x7 ? '24×7 Sound ON' : 'Sound ON') : 'Muted'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => void fetchOverview()}
              className="min-h-[38px] px-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1.5 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="lg:hidden min-h-[38px] px-3 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700"
            >
              Exit
            </button>
          </div>
        </header>

        {/* Mobile Section Switcher */}
        <div className="lg:hidden flex items-center gap-1 overflow-x-auto no-scrollbar bg-white border-b border-slate-200 px-3 py-2">
          {navItems.map((item) => {
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${
                  active ? 'bg-[#0F172A] text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Incoming Order Alert Banner */}
        {ringingOrderId && (
          <div className="sticky top-14 z-10 bg-[#E23744] text-white border-b border-rose-700">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <BellRing className="w-5 h-5 shrink-0 animate-bounce" />
                <div className="min-w-0">
                  <p className="text-sm font-extrabold truncate">
                    New Customer Order #{ringingOrderId} — Verify Payment
                  </p>
                  <p className="text-[11px] font-medium text-rose-100">
                    {soundEnabled
                      ? '24×7 ZOvi Tune ringing continuously until handled'
                      : 'Sound muted — tap 24×7 Sound ON to hear ring'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setSection('orders');
                    handleStopRing(true);
                  }}
                  className="min-h-[38px] px-3.5 rounded-lg bg-white text-[#E23744] text-xs font-extrabold hover:bg-rose-50"
                >
                  Open Orders
                </button>
                <button
                  type="button"
                  onClick={() => handleStopRing(true)}
                  className="min-h-[38px] px-3.5 rounded-lg bg-black/25 text-white text-xs font-bold hover:bg-black/35"
                >
                  Stop Ring
                </button>
              </div>
            </div>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 max-w-6xl w-full mx-auto space-y-6">
          {dataError && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-[#DC2626]">
              {dataError}
            </div>
          )}

          {/* 24x7 ORDER SOUND CONTROL BAR (Overview & Orders) */}
          {(section === 'overview' || section === 'orders') && (
            <section className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-3 min-w-0">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    soundEnabled ? 'bg-emerald-50 text-[#16A34A]' : 'bg-rose-50 text-[#DC2626]'
                  }`}
                >
                  {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-[#0F172A]">
                    24×7 Continuous Order Sound {soundEnabled ? (sound24x7 ? 'Active' : 'New-Order Only') : 'Muted'}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {sound24x7
                      ? 'Continuously rings on every incoming or unverified order until verified or stopped.'
                      : 'Rings only when a brand-new order arrives while this tab is open.'}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleToggleSound}
                  className={`min-h-[38px] px-3.5 rounded-lg border text-xs font-bold transition-colors ${
                    soundEnabled
                      ? 'border-emerald-200 bg-emerald-50 text-[#16A34A] hover:bg-emerald-100'
                      : 'border-rose-200 bg-rose-50 text-[#DC2626] hover:bg-rose-100'
                  }`}
                >
                  {soundEnabled ? 'Sound: ON' : 'Sound: Muted'}
                </button>
                <button
                  type="button"
                  onClick={handleToggle24x7}
                  className={`min-h-[38px] px-3.5 rounded-lg border text-xs font-bold transition-colors ${
                    sound24x7
                      ? 'border-[#0F172A] bg-[#0F172A] text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {sound24x7 ? '24×7 Loop: ON' : '24×7 Loop: OFF'}
                </button>
                <button
                  type="button"
                  onClick={handleToggleTestRing}
                  className={`min-h-[38px] px-3.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                    isTestRinging
                      ? 'bg-[#E23744] hover:bg-[#CB202D] text-white'
                      : 'border border-slate-200 bg-white text-[#0F172A] hover:bg-slate-50'
                  }`}
                >
                  <BellRing className="w-3.5 h-3.5" />
                  {isTestRinging ? 'Stop Test' : 'Test 24×7 Ring'}
                </button>
              </div>
            </section>
          )}

          {/* OVERVIEW */}
          {section === 'overview' && data && (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Total Revenue', value: `₹${data.metrics.totalRevenue.toLocaleString('en-IN')}`, sub: `${data.metrics.deliveredOrders} delivered` },
                  { label: 'Active Orders', value: String(data.metrics.activeOrders), sub: 'Live kitchen & transit' },
                  {
                    label: 'Online Riders',
                    value: `${data.metrics.onlineRiders} / ${data.riders.length}`,
                    sub:
                      (data.metrics.pendingRiders ?? 0) > 0
                        ? `${data.metrics.pendingRiders} awaiting approval`
                        : 'Available fleet',
                  },
                  { label: 'Restaurants', value: String(data.metrics.totalRestaurants), sub: `${data.metrics.totalCustomers} customers` },
                ].map((kpi) => (
                  <div key={kpi.label} className="bg-white rounded-xl border border-slate-200 p-4">
                    <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
                    <p className="text-2xl font-extrabold text-[#0F172A] mt-1 tabular-nums">
                      {kpi.value}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1">{kpi.sub}</p>
                  </div>
                ))}
              </div>

              {data.integrations && (
                <section className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-[#0F172A]">Launch Readiness</h2>
                    <span className="text-[11px] text-slate-500">
                      Configure optional keys in Environment Secrets (never in frontend code)
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
                    {[
                      {
                        label: 'Admin Passcode',
                        ok: data.integrations.adminPasscodeConfigured,
                        note: data.integrations.adminPasscodeConfigured ? 'Protected' : 'Set ADMIN_PASSCODE',
                      },
                      {
                        label: 'Customer SMS OTP',
                        ok: data.integrations.smsProvider !== 'preview',
                        note:
                          data.integrations.smsProvider === 'preview'
                            ? 'Preview mode · Add MSG91/Twilio'
                            : `Live (${data.integrations.smsProvider.toUpperCase()})`,
                      },
                      {
                        label: 'Rider Gmail SMTP',
                        ok: data.integrations.smtpConfigured,
                        note: data.integrations.smtpConfigured ? 'Auto-email live' : 'Fallback: mailto link',
                      },
                      {
                        label: 'Delivery Zone',
                        ok: data.integrations.deliveryZoneActive,
                        note: data.integrations.deliveryZoneActive ? 'Enforced' : 'No active zone',
                      },
                      {
                        label: 'UPI Payment Gate',
                        ok: true,
                        note: `${data.integrations.merchantUpiId} · UTR verify`,
                      },
                    ].map((item) => (
                      <div key={item.label} className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-3">
                        <p className="font-bold text-[#0F172A]">{item.label}</p>
                        <p className={`text-[11px] font-semibold mt-0.5 ${item.ok ? 'text-[#16A34A]' : 'text-amber-700'}`}>
                          {item.note}
                        </p>
                      </div>
                    ))}
                  </div>
                  <form
                    onSubmit={(e) => void handleSaveBankUpi(e)}
                    className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center gap-2.5"
                  >
                    <div className="flex-1 min-w-0">
                      <label htmlFor="admin-bank-upi" className="block text-[11px] font-bold text-[#0F172A] mb-1">
                        Bank-Linked Merchant UPI ID (for Customer QR &amp; Direct Bank Credit)
                      </label>
                      <input
                        id="admin-bank-upi"
                        type="text"
                        value={bankUpiInput}
                        onChange={(e) => setBankUpiInput(e.target.value.toLowerCase())}
                        placeholder="e.g. 8050006069@upi"
                        className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs font-mono font-bold text-[#0F172A]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={savingBankUpi}
                      className="min-h-[36px] sm:mt-5 px-4 rounded-lg bg-[#16A34A] hover:bg-emerald-700 text-white text-xs font-bold shrink-0 disabled:opacity-60"
                    >
                      {savingBankUpi ? 'Saving...' : 'Save Bank UPI'}
                    </button>
                  </form>

                  <form
                    onSubmit={(e) => void handleChangeAdminPin(e)}
                    className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center gap-2.5"
                  >
                    <div className="flex-1 min-w-0">
                      <label htmlFor="admin-change-pin" className="block text-[11px] font-bold text-[#0F172A] mb-1">
                        Change Admin PIN / Passcode (min 6 characters)
                      </label>
                      <input
                        id="admin-change-pin"
                        type="password"
                        minLength={6}
                        value={newAdminPin}
                        onChange={(e) => setNewAdminPin(e.target.value)}
                        placeholder="Enter new Admin PIN / Passcode"
                        className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs text-[#0F172A]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={savingAdminPin}
                      className="min-h-[36px] sm:mt-5 px-4 rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-bold shrink-0 disabled:opacity-60"
                    >
                      {savingAdminPin ? 'Updating...' : 'Update Admin PIN'}
                    </button>
                  </form>
                </section>
              )}

              <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                  <h2 className="text-sm font-bold text-[#0F172A]">Recent Orders Queue</h2>
                  <button
                    type="button"
                    onClick={() => setSection('orders')}
                    className="text-xs font-semibold text-[#E23744] hover:underline"
                  >
                    Manage all ({data.orders.length})
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-4 font-semibold">Order</th>
                        <th className="py-2.5 px-4 font-semibold">Customer</th>
                        <th className="py-2.5 px-4 font-semibold">Restaurant</th>
                        <th className="py-2.5 px-4 font-semibold">Rider</th>
                        <th className="py-2.5 px-4 font-semibold">Status</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.orders.slice(0, 6).map((o) => (
                        <tr key={o.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-mono font-semibold text-[#0F172A] whitespace-nowrap">
                            #{o.id}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            {o.customerName || 'Guest'}
                          </td>
                          <td className="py-3 px-4 truncate max-w-[180px]">{o.restaurantName}</td>
                          <td className="py-3 px-4 whitespace-nowrap text-slate-600">
                            {o.riderName || 'Unassigned'}
                          </td>
                          <td className={`py-3 px-4 font-bold whitespace-nowrap ${STAGE_TEXT_COLOR[o.stage]}`}>
                            {STAGE_LABEL[o.stage]}
                          </td>
                          <td className="py-3 px-4 text-right font-bold tabular-nums whitespace-nowrap">
                            ₹{o.total}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}

          {/* ORDERS MANAGEMENT */}
          {section === 'orders' && data && (
            <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-sm">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="Search order ID, restaurant, customer..."
                    className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-200 text-xs focus:outline-none focus:border-[#E23744]"
                  />
                </div>
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
                  {([
                    { id: 'all', label: 'All' },
                    { id: 'active', label: 'Active' },
                    { id: 'delivered', label: 'Delivered' },
                  ] as const).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setOrderFilter(tab.id)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                        orderFilter === tab.id ? 'bg-white text-[#0F172A] shadow-xs' : 'text-slate-600'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredOrders.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500">
                  No orders match your filter.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-4 font-semibold">Order / Items</th>
                        <th className="py-2.5 px-4 font-semibold">Customer & Address</th>
                        <th className="py-2.5 px-4 font-semibold">Assign Rider</th>
                        <th className="py-2.5 px-4 font-semibold">Order Stage</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredOrders.map((o) => (
                        <tr key={o.id} className="hover:bg-slate-50/70 align-top">
                          <td className="py-3.5 px-4">
                            <p className="font-mono font-bold text-[#0F172A]">#{o.id}</p>
                            <p className="text-slate-600 font-medium mt-0.5">{o.restaurantName}</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              {o.items.map((i) => `${i.quantity}× ${i.menuItem.name}`).join(', ')}
                            </p>
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="font-semibold text-[#0F172A]">
                              {o.customerName || 'Guest'} · +91 {o.customerPhone}
                            </p>
                            <p className="text-[11px] text-slate-500 mt-0.5 max-w-xs">
                              {o.address.label}: {o.address.line1}
                            </p>
                          </td>
                          <td className="py-3.5 px-4">
                            <select
                              value={o.riderId || ''}
                              disabled={o.stage === 'delivered'}
                              onChange={(e) => void handleUpdateOrder(o.id, { riderId: e.target.value })}
                              aria-label={`Assign rider for order ${o.id}`}
                              className="h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-[#0F172A] disabled:opacity-60"
                            >
                              <option value="">Unassigned</option>
                              {data.riders.map((r) => (
                                <option key={r.id} value={r.id}>
                                  {r.name || r.phone} {r.isOnline ? '(Online)' : '(Offline)'}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-3.5 px-4">
                            <select
                              value={o.stage}
                              onChange={(e) =>
                                void handleUpdateOrder(o.id, { stage: e.target.value as OrderStage })
                              }
                              aria-label={`Update stage for order ${o.id}`}
                              className={`h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-bold ${STAGE_TEXT_COLOR[o.stage]}`}
                            >
                              <option value="confirmed">Confirmed</option>
                              <option value="preparing">Preparing</option>
                              <option value="on_the_way">On the way</option>
                              <option value="delivered">Delivered</option>
                            </select>
                          </td>
                          <td className="py-3.5 px-4 text-right font-bold tabular-nums whitespace-nowrap space-y-1">
                            <p>₹{o.total}</p>
                            <p className="text-[11px] font-normal text-slate-500">{o.paymentMethod}</p>
                            {o.customerUpiId && (
                              <p className="text-[10px] font-mono text-emerald-700">{o.customerUpiId}</p>
                            )}
                            {o.utrNumber && (
                              <p className="text-[10px] font-mono text-slate-600">{o.utrNumber}</p>
                            )}
                            <p
                              className={`text-[11px] font-bold ${
                                o.paymentStatus === 'rejected'
                                  ? 'text-[#DC2626]'
                                  : o.paymentStatus === 'pending_verification'
                                    ? 'text-amber-700'
                                    : 'text-[#16A34A]'
                              }`}
                            >
                              {o.paymentStatus === 'rejected'
                                ? 'Payment Rejected'
                                : o.paymentStatus === 'pending_verification'
                                  ? 'Verify Payment'
                                  : 'Verified'}
                            </p>
                            {o.paymentStatus === 'pending_verification' && (
                              <div className="flex items-center justify-end gap-1 pt-0.5">
                                <button
                                  type="button"
                                  onClick={() => void handleUpdateOrder(o.id, { paymentStatus: 'verified' })}
                                  className="min-h-[28px] px-2 rounded-md bg-[#16A34A] hover:bg-emerald-700 text-white text-[10px] font-bold"
                                >
                                  Verify
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleUpdateOrder(o.id, { paymentStatus: 'rejected' })}
                                  className="min-h-[28px] px-2 rounded-md border border-slate-200 text-[#DC2626] hover:bg-rose-50 text-[10px] font-bold"
                                >
                                  Reject
                                </button>
                              </div>
                            )}
                            {o.customerPhone && (
                              <div className="flex justify-end pt-1">
                                <a
                                  href={buildWhatsAppDeepLink(
                                    o.customerPhone,
                                    formatOrderWhatsAppMessage(o)
                                  )}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="min-h-[28px] px-2.5 rounded-md bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-[#16A34A] text-[10px] font-bold inline-flex items-center gap-1"
                                >
                                  <MessageCircle className="w-3 h-3" />
                                  WhatsApp
                                </a>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* RESTAURANTS & MENUS */}
          {section === 'restaurants' && data && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-[#0F172A]">
                    Food &amp; Grocery Stores ({data.restaurants.length})
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Edit dish pricing, delivery charges, platform fee, packaging charges, and store photos below.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddRestaurant((v) => !v)}
                  className="min-h-[40px] px-4 rounded-lg bg-[#E23744] hover:bg-[#CB202D] text-white text-xs font-bold flex items-center gap-1.5"
                >
                  {showAddRestaurant ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                  {showAddRestaurant ? 'Close' : 'Add Store'}
                </button>
              </div>

              {/* Global Delivery Charges, Platform Fee & Other Billing Charges Editor */}
              <form
                onSubmit={(e) => void handleSavePricingSettings(e)}
                className="bg-white rounded-xl border border-slate-200 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-extrabold text-[#0F172A]">
                      Delivery Charges, Platform Fee &amp; Order Billing Settings
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Changes apply live to Customer Cart, Checkout Bill, and Rider Earnings.
                    </p>
                  </div>
                  <button
                    type="submit"
                    disabled={savingPricing}
                    className="min-h-[36px] px-4 rounded-lg bg-[#0F172A] hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-bold"
                  >
                    {savingPricing ? 'Saving...' : 'Save Fee Rates'}
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-1">
                      Delivery Charge (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={500}
                      value={deliveryFeeInput}
                      onChange={(e) => setDeliveryFeeInput(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-xs font-bold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-1">
                      Free Delivery Above (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={5000}
                      value={freeThresholdInput}
                      onChange={(e) => setFreeThresholdInput(e.target.value)}
                      placeholder="0 = always charge"
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-xs font-bold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-1">
                      Platform Fee (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={200}
                      value={platformFeeInput}
                      onChange={(e) => setPlatformFeeInput(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-xs font-bold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-1">
                      Other Charge (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={500}
                      value={otherFeeInput}
                      onChange={(e) => setOtherFeeInput(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-xs font-bold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-1">
                      Other Charge Label
                    </label>
                    <input
                      type="text"
                      maxLength={40}
                      value={otherFeeLabelInput}
                      onChange={(e) => setOtherFeeLabelInput(e.target.value)}
                      placeholder="Packaging & Handling"
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-emerald-700 mb-1">
                      Rider Payout / Trip (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={1000}
                      value={riderBaseInput}
                      onChange={(e) => setRiderBaseInput(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-emerald-300 bg-emerald-50/40 text-xs font-bold text-[#16A34A] tabular-nums"
                    />
                  </div>
                </div>
              </form>

              {showAddRestaurant && (
                <form
                  onSubmit={handleAddRestaurant}
                  className="bg-white rounded-xl border border-slate-200 p-5 grid grid-cols-1 sm:grid-cols-3 gap-3"
                >
                  <select
                    value={newRestStoreType}
                    onChange={(e) => setNewRestStoreType(e.target.value as 'restaurant' | 'grocery')}
                    aria-label="Store type"
                    className="h-10 px-3 rounded-lg border border-slate-200 text-xs font-semibold bg-white"
                  >
                    <option value="restaurant">Food Restaurant (Home Tab)</option>
                    <option value="grocery">Grocery Store (Groceries Tab)</option>
                  </select>
                  <input
                    required
                    value={newRestName}
                    onChange={(e) => setNewRestName(e.target.value)}
                    placeholder={newRestStoreType === 'grocery' ? 'Grocery store name' : 'Restaurant name'}
                    className="h-10 px-3 rounded-lg border border-slate-200 text-xs"
                  />
                  <input
                    required
                    value={newRestArea}
                    onChange={(e) => setNewRestArea(e.target.value)}
                    placeholder="Area / locality"
                    className="h-10 px-3 rounded-lg border border-slate-200 text-xs"
                  />
                  {newRestStoreType === 'restaurant' && (
                    <select
                      value={newRestCategory}
                      onChange={(e) => setNewRestCategory(e.target.value)}
                      className="h-10 px-3 rounded-lg border border-slate-200 text-xs bg-white"
                    >
                      <option>Biryani</option>
                      <option>North Indian</option>
                      <option>Pizza</option>
                      <option>Burgers</option>
                      <option>South Indian</option>
                      <option>Desserts</option>
                    </select>
                  )}
                  <input
                    type="number"
                    min={10}
                    max={90}
                    value={newRestMins}
                    onChange={(e) => setNewRestMins(e.target.value)}
                    placeholder="Delivery mins"
                    className="h-10 px-3 rounded-lg border border-slate-200 text-xs tabular-nums"
                  />
                  <input
                    type="number"
                    min={50}
                    max={5000}
                    value={newRestPrice}
                    onChange={(e) => setNewRestPrice(e.target.value)}
                    placeholder={newRestStoreType === 'grocery' ? 'Avg basket (₹)' : 'Price for one (₹)'}
                    className="h-10 px-3 rounded-lg border border-slate-200 text-xs tabular-nums"
                  />
                  <input
                    value={newRestOffer}
                    onChange={(e) => setNewRestOffer(e.target.value)}
                    placeholder="Offer headline (e.g. 20% OFF)"
                    className="h-10 px-3 rounded-lg border border-slate-200 text-xs"
                  />
                  <div className="sm:col-span-2 flex items-center gap-2">
                    <input
                      value={newRestImage}
                      onChange={(e) => setNewRestImage(e.target.value)}
                      placeholder="Cover photo URL (optional or upload)"
                      className="flex-1 h-10 px-3 rounded-lg border border-slate-200 text-xs"
                    />
                    <label className="h-10 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer shrink-0">
                      <Upload className="w-3.5 h-3.5" />
                      {uploadingImageKey === 'new:store' ? 'Uploading...' : 'Photo'}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        disabled={uploadingImageKey === 'new:store'}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          void handleUploadPhotoFile(file, 'new:store', setNewRestImage);
                        }}
                      />
                    </label>
                  </div>
                  {newRestStoreType === 'restaurant' && (
                    <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={newRestVeg}
                        onChange={(e) => setNewRestVeg(e.target.checked)}
                      />
                      100% Pure Vegetarian
                    </label>
                  )}
                  <div className={`${newRestStoreType === 'grocery' ? 'sm:col-span-3' : 'sm:col-span-2'} flex justify-end`}>
                    <button
                      type="submit"
                      className="min-h-[40px] px-5 rounded-lg bg-[#0F172A] text-white text-xs font-bold"
                    >
                      {newRestStoreType === 'grocery' ? 'Save Grocery Store' : 'Save Restaurant'}
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-3">
                {data.restaurants.map((rest) => {
                  const isOpen = rest.isOpen !== false;
                  const expanded = expandedRestId === rest.id;
                  const isGrocery = rest.storeType === 'grocery';
                  const editingStore = editingStoreId === rest.id;
                  const confirmingDelete = confirmDeleteStoreId === rest.id;
                  return (
                    <div key={rest.id} className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                      <div className="p-4 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-12 h-12 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 shrink-0">
                            <FoodImage src={rest.image} alt={rest.name} className="w-full h-full object-cover" />
                          </div>
                          <div className="min-w-0">
                            <h3 className="text-sm font-bold text-[#0F172A] truncate">{rest.name}</h3>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {isGrocery ? 'Grocery Store' : rest.primaryCategory} · {rest.area} · {rest.menu.length} items ·{' '}
                              <span className={isOpen ? 'text-[#16A34A] font-semibold' : 'text-[#DC2626] font-semibold'}>
                                {isOpen ? 'Open' : 'Paused'}
                              </span>
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => startEditStore(rest)}
                            className="min-h-[36px] px-3 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
                          >
                            <ImagePlus className="w-3.5 h-3.5" />
                            Edit Store &amp; Rate
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleToggleRestaurantOpen(rest)}
                            className={`min-h-[36px] px-3 rounded-lg border text-xs font-semibold ${
                              isOpen
                                ? 'border-slate-200 text-slate-700 hover:bg-slate-50'
                                : 'border-[#16A34A] text-[#16A34A] bg-emerald-50'
                            }`}
                          >
                            {isOpen ? 'Pause Store' : 'Reopen'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const nextExpanded = expanded ? null : rest.id;
                              setExpandedRestId(nextExpanded);
                              if (nextExpanded) {
                                setNewDishCat(isGrocery ? 'Fresh Vegetables' : 'Recommended');
                              }
                            }}
                            className="min-h-[36px] px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-[#0F172A] inline-flex items-center gap-1"
                          >
                            {isGrocery ? 'Groceries' : 'Menu'}
                            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          </button>
                          {confirmingDelete ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={deletingStoreId === rest.id}
                                onClick={() => void handleDeleteRestaurant(rest.id, rest.name)}
                                className="min-h-[36px] px-3 rounded-lg bg-[#DC2626] hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-60"
                              >
                                {deletingStoreId === rest.id ? 'Deleting...' : 'Confirm Delete'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteStoreId(null)}
                                className="min-h-[36px] px-2.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteStoreId(rest.id)}
                              aria-label={`Delete ${rest.name}`}
                              className="min-h-[36px] px-3 rounded-lg border border-rose-200 text-[#DC2626] hover:bg-rose-50 text-xs font-semibold inline-flex items-center gap-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Delete
                            </button>
                          )}
                        </div>
                      </div>

                      {editingStore && (
                        <div className="border-t border-slate-200 bg-slate-50 p-4 space-y-3">
                          <div className="flex flex-col sm:flex-row sm:items-start gap-3">
                            <div className="w-20 h-16 rounded-xl overflow-hidden border border-slate-200 bg-white shrink-0">
                              <FoodImage src={editStoreImage} alt={editStoreName} className="w-full h-full object-cover" />
                            </div>
                            <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <input
                                value={editStoreName}
                                onChange={(e) => setEditStoreName(e.target.value)}
                                placeholder="Store name"
                                className="h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-medium"
                              />
                              <input
                                value={editStoreArea}
                                onChange={(e) => setEditStoreArea(e.target.value)}
                                placeholder="Area / locality"
                                className="h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs"
                              />
                              <input
                                type="number"
                                min={10}
                                max={10000}
                                value={editStorePrice}
                                onChange={(e) => setEditStorePrice(e.target.value)}
                                placeholder="Rate / Price for one ₹"
                                className="h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-bold tabular-nums"
                              />
                              <input
                                type="number"
                                min={10}
                                max={90}
                                value={editStoreMins}
                                onChange={(e) => setEditStoreMins(e.target.value)}
                                placeholder="Delivery mins"
                                className="h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs tabular-nums"
                              />
                              <input
                                value={editStoreOffer}
                                onChange={(e) => setEditStoreOffer(e.target.value)}
                                placeholder="Offer label (e.g. 20% OFF)"
                                className="h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs"
                              />
                              <input
                                value={editStoreImage}
                                onChange={(e) => setEditStoreImage(e.target.value)}
                                placeholder="Image URL or upload below"
                                className="sm:col-span-3 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs"
                              />
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="min-h-[38px] px-3.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer">
                              <Upload className="w-3.5 h-3.5" />
                              {uploadingImageKey === `store:${rest.id}` ? 'Uploading...' : 'Upload Photo'}
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                className="sr-only"
                                disabled={uploadingImageKey === `store:${rest.id}`}
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  e.target.value = '';
                                  void handleUploadPhotoFile(file, `store:${rest.id}`, setEditStoreImage);
                                }}
                              />
                            </label>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingStoreId(null)}
                                className="min-h-[38px] px-3 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-600"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={savingStoreId === rest.id}
                                onClick={() => void handleSaveStoreEdit(rest.id)}
                                className="min-h-[38px] px-4 rounded-lg bg-[#16A34A] hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-60"
                              >
                                {savingStoreId === rest.id ? 'Saving...' : 'Save Store'}
                              </button>
                            </div>
                          </div>
                        </div>
                      )}

                      {expanded && (
                        <div className="border-t border-slate-200 bg-slate-50/70 p-4 space-y-4">
                          <form
                            onSubmit={(e) => void handleAddMenuItem(rest.id, e)}
                            className="grid grid-cols-1 sm:grid-cols-6 gap-2"
                          >
                            <input
                              required
                              value={newDishName}
                              onChange={(e) => setNewDishName(e.target.value)}
                              placeholder={isGrocery ? 'New grocery item name' : 'New dish name'}
                              className="sm:col-span-2 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs"
                            />
                            <input
                              type="number"
                              required
                              min={1}
                              value={newDishPrice}
                              onChange={(e) => setNewDishPrice(e.target.value)}
                              placeholder="Price ₹"
                              className="h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs tabular-nums"
                            />
                            <input
                              type="number"
                              min={0}
                              value={newDishMrp}
                              onChange={(e) => setNewDishMrp(e.target.value)}
                              placeholder="MRP ₹ (opt)"
                              className="h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs tabular-nums"
                            />
                            <input
                              value={newDishUnit}
                              onChange={(e) => setNewDishUnit(e.target.value)}
                              placeholder="Unit (1 kg)"
                              className="h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs"
                            />
                            <select
                              value={newDishVeg}
                              onChange={(e) => setNewDishVeg(e.target.value as VegType)}
                              className="h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs"
                            >
                              <option value="veg">Veg</option>
                              <option value="non-veg">Non-Veg</option>
                            </select>
                            <input
                              value={newDishCat}
                              onChange={(e) => setNewDishCat(e.target.value)}
                              placeholder={isGrocery ? 'Category (Fresh Vegetables)' : 'Category (Recommended)'}
                              className="sm:col-span-2 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs"
                            />
                            <input
                              value={newDishImage}
                              onChange={(e) => setNewDishImage(e.target.value)}
                              placeholder="Photo URL or Upload"
                              className="sm:col-span-2 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs"
                            />
                            <label className="h-9 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center justify-center gap-1.5 cursor-pointer">
                              <Upload className="w-3.5 h-3.5" />
                              {uploadingImageKey === `new:${rest.id}` ? 'Uploading...' : 'Photo'}
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                className="sr-only"
                                disabled={uploadingImageKey === `new:${rest.id}`}
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  e.target.value = '';
                                  void handleUploadPhotoFile(file, `new:${rest.id}`, setNewDishImage);
                                }}
                              />
                            </label>
                            <button
                              type="submit"
                              className="h-9 rounded-lg bg-[#0F172A] text-white text-xs font-bold"
                            >
                              + Add Item
                            </button>
                          </form>

                          <div className="bg-white rounded-lg border border-slate-200 divide-y divide-slate-100">
                            {rest.menu.length === 0 ? (
                              <p className="p-4 text-xs text-slate-500">No items yet.</p>
                            ) : (
                              rest.menu.map((m) => {
                                const isEditingThis = editingItemId === m.id;
                                return (
                                  <div key={m.id} className="text-xs">
                                    <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                                      <div className="flex items-center gap-2.5 min-w-0">
                                        <div className="w-11 h-11 rounded-lg overflow-hidden border border-slate-200 bg-slate-50 shrink-0">
                                          <FoodImage src={m.image} alt={m.name} className="w-full h-full object-cover" />
                                        </div>
                                        <div className="min-w-0">
                                          <div className="flex items-center gap-1.5 min-w-0">
                                            <VegBadge type={m.vegType} size="sm" />
                                            <span className="font-semibold text-[#0F172A] truncate">{m.name}</span>
                                          </div>
                                          <p className="text-[11px] text-slate-500 truncate mt-0.5">
                                            {m.category}
                                            {m.unitLabel ? ` · ${m.unitLabel}` : ''}
                                          </p>
                                        </div>
                                      </div>

                                      <div className="flex items-center gap-2 shrink-0">
                                        <div className="text-right">
                                          <p className="font-bold text-[#0F172A] tabular-nums">₹{m.price}</p>
                                          {m.mrp && m.mrp > m.price && (
                                            <p className="text-[10px] text-slate-400 line-through tabular-nums">₹{m.mrp}</p>
                                          )}
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() => startEditItem(m)}
                                          className={`min-h-[34px] px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 ${
                                            isEditingThis
                                              ? 'border-[#0F172A] bg-[#0F172A] text-white'
                                              : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                                          }`}
                                        >
                                          <Pencil className="w-3 h-3" />
                                          Edit
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => void handleDeleteMenuItem(rest.id, m.id)}
                                          aria-label={`Delete ${m.name}`}
                                          className="p-2 text-slate-400 hover:text-[#DC2626]"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    </div>

                                    {isEditingThis && (
                                      <div className="px-3.5 pb-3.5 pt-2 bg-slate-50 border-t border-slate-100 space-y-3">
                                        <div className="flex flex-col sm:flex-row gap-3">
                                          <div className="w-16 h-16 rounded-xl overflow-hidden border border-slate-200 bg-white shrink-0">
                                            <FoodImage src={editItemImage} alt={editItemName} className="w-full h-full object-cover" />
                                          </div>
                                          <div className="flex-1 grid grid-cols-2 sm:grid-cols-4 gap-2">
                                            <div className="col-span-2">
                                              <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                                                Dish / Item Name
                                              </label>
                                              <input
                                                value={editItemName}
                                                onChange={(e) => setEditItemName(e.target.value)}
                                                placeholder="Item name"
                                                className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
                                              />
                                            </div>
                                            <div>
                                              <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                                                Dish Price (₹)
                                              </label>
                                              <input
                                                type="number"
                                                min={1}
                                                value={editItemPrice}
                                                onChange={(e) => setEditItemPrice(e.target.value)}
                                                placeholder="Price ₹"
                                                aria-label="Price in rupees"
                                                className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-bold tabular-nums"
                                              />
                                            </div>
                                            <div>
                                              <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                                                MRP (₹)
                                              </label>
                                              <input
                                                type="number"
                                                min={0}
                                                value={editItemMrp}
                                                onChange={(e) => setEditItemMrp(e.target.value)}
                                                placeholder="MRP ₹"
                                                aria-label="MRP in rupees"
                                                className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs tabular-nums"
                                              />
                                            </div>
                                            <div>
                                              <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                                                Unit / Weight
                                              </label>
                                              <input
                                                value={editItemUnit}
                                                onChange={(e) => setEditItemUnit(e.target.value)}
                                                placeholder="Unit (e.g. 1 kg)"
                                                className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs"
                                              />
                                            </div>
                                            <div>
                                              <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                                                Category
                                              </label>
                                              <input
                                                value={editItemCategory}
                                                onChange={(e) => setEditItemCategory(e.target.value)}
                                                placeholder="Category"
                                                className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs"
                                              />
                                            </div>
                                            <div>
                                              <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                                                Veg / Non-Veg
                                              </label>
                                              <select
                                                value={editItemVeg}
                                                onChange={(e) => setEditItemVeg(e.target.value as VegType)}
                                                className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
                                              >
                                                <option value="veg">Veg</option>
                                                <option value="non-veg">Non-Veg</option>
                                              </select>
                                            </div>
                                            <div className="col-span-2 sm:col-span-4">
                                              <input
                                                value={editItemImage}
                                                onChange={(e) => setEditItemImage(e.target.value)}
                                                placeholder="Image URL or upload"
                                                className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs"
                                              />
                                            </div>
                                          </div>
                                        </div>

                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                          <label className="min-h-[38px] px-3.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer">
                                            <Upload className="w-3.5 h-3.5" />
                                            {uploadingImageKey === `item:${m.id}` ? 'Uploading...' : 'Upload Photo'}
                                            <input
                                              type="file"
                                              accept="image/jpeg,image/png,image/webp"
                                              className="sr-only"
                                              disabled={uploadingImageKey === `item:${m.id}`}
                                              onChange={(e) => {
                                                const file = e.target.files?.[0];
                                                e.target.value = '';
                                                void handleUploadPhotoFile(file, `item:${m.id}`, setEditItemImage);
                                              }}
                                            />
                                          </label>
                                          <div className="flex items-center gap-2">
                                            <button
                                              type="button"
                                              onClick={() => setEditingItemId(null)}
                                              className="min-h-[38px] px-3 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-600"
                                            >
                                              Cancel
                                            </button>
                                            <button
                                              type="button"
                                              disabled={savingItemId === m.id}
                                              onClick={() => void handleSaveItemEdit(rest.id, m.id)}
                                              className="min-h-[38px] px-4 rounded-lg bg-[#16A34A] hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-60"
                                            >
                                              {savingItemId === m.id ? 'Saving...' : 'Save Changes'}
                                            </button>
                                          </div>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                );
                              })
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* DELIVERY PARTNERS */}
          {section === 'partners' && data && (
            <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-[#0F172A]">
                    Delivery Fleet ({data.riders.length} registered)
                  </h2>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Approve riders to generate a 6-digit Duty PIN, then send the PIN to their Gmail so they can go On Duty.
                  </p>
                </div>
                <span className="text-xs text-slate-600 font-semibold tabular-nums">
                  {data.metrics.onlineRiders} online · {data.metrics.pendingRiders ?? 0} pending
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-4 font-semibold">Partner & Gmail</th>
                      <th className="py-2.5 px-4 font-semibold">Approval & Duty</th>
                      <th className="py-2.5 px-4 font-semibold">6-Digit Duty PIN</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Trips / Pay</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.riders.map((r) => {
                      const status = r.approvalStatus ?? (r.isApproved ? 'approved' : 'pending');
                      const isBusy = busyRiderId === r.id;
                      const pinMailSubject = encodeURIComponent('ZOvi Delivery Partner Duty Activation PIN');
                      const pinMailBody = encodeURIComponent(
                        `Hello ${r.name || 'Partner'},\n\nYour ZOvi Delivery Partner account is approved!\n\nYour 6-digit Duty Activation PIN is: ${r.adminIssuedPin || ''}\n\nOpen the ZOvi Delivery Partner portal, log in with your Gmail (${r.email}), and enter this PIN to go On Duty.\n\nSupport: zovifooddelivery99@gmail.com`
                      );
                      return (
                        <tr key={r.id} className="hover:bg-slate-50/70 align-top">
                          <td className="py-3.5 px-4">
                            <p className="font-bold text-[#0F172A]">{r.name || 'New Partner'}</p>
                            <p className="text-[11px] text-slate-600 mt-0.5 break-all">{r.email}</p>
                            <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                              +91 {r.phone} · {r.vehicleType} {r.vehicleNumber || 'Pending'}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap space-y-1">
                            <p
                              className={`font-bold ${
                                status === 'approved'
                                  ? 'text-[#16A34A]'
                                  : status === 'pending'
                                    ? 'text-amber-700'
                                    : 'text-[#DC2626]'
                              }`}
                            >
                              {status === 'approved'
                                ? 'Approved'
                                : status === 'pending'
                                  ? 'Pending Approval'
                                  : 'Suspended'}
                            </p>
                            <p className="text-[11px] text-slate-600">
                              {status !== 'approved'
                                ? 'Offline'
                                : r.pinVerified
                                  ? r.isOnline
                                    ? 'PIN Verified · On Duty'
                                    : 'PIN Verified · Off Duty'
                                  : 'Waiting for Rider PIN'}
                            </p>
                          </td>
                          <td className="py-3.5 px-4">
                            {r.adminIssuedPin && status === 'approved' ? (
                              <div className="space-y-1.5">
                                <div className="inline-flex items-center gap-1.5 font-mono text-sm font-extrabold tracking-widest text-[#0F172A] tabular-nums">
                                  <KeyRound className="w-3.5 h-3.5 text-[#E23744]" />
                                  {r.adminIssuedPin}
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleCopyPin(r.id, r.adminIssuedPin!)}
                                    className="min-h-[30px] px-2 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 inline-flex items-center gap-1"
                                  >
                                    {copiedPinId === r.id ? (
                                      <>
                                        <Check className="w-3 h-3 text-[#16A34A]" /> Copied
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="w-3 h-3" /> Copy
                                      </>
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      void handleSendPinEmail(
                                        r.id,
                                        r.email,
                                        `mailto:${encodeURIComponent(r.email)}?subject=${pinMailSubject}&body=${pinMailBody}`
                                      )
                                    }
                                    className="min-h-[30px] px-2 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-semibold text-[#E23744] inline-flex items-center gap-1 disabled:opacity-60"
                                  >
                                    <Mail className="w-3 h-3" /> Send PIN
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-400">
                                {status === 'pending' ? 'Issued on approval' : 'No active PIN'}
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right tabular-nums whitespace-nowrap">
                            <p className="font-bold text-[#0F172A]">₹{r.totalEarnings}</p>
                            <p className="text-[11px] text-slate-500">{r.completedDeliveries} trips</p>
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex flex-col sm:flex-row items-end sm:items-center justify-end gap-1.5">
                              {status === 'pending' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleApproveRider(r.id, r.name)}
                                  className="min-h-[34px] px-3 rounded-lg bg-[#16A34A] hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-60"
                                >
                                  {isBusy ? 'Working...' : 'Approve & Issue PIN'}
                                </button>
                              )}
                              {status === 'approved' && (
                                <>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void handleRegeneratePin(r.id, r.name)}
                                    className="min-h-[32px] px-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#0F172A] disabled:opacity-60"
                                  >
                                    New PIN
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void handleSuspendRider(r.id)}
                                    className="min-h-[32px] px-2.5 rounded-lg border border-slate-200 hover:bg-rose-50 text-xs font-semibold text-[#DC2626] disabled:opacity-60"
                                  >
                                    Suspend
                                  </button>
                                </>
                              )}
                              {status === 'suspended' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleApproveRider(r.id, r.name)}
                                  className="min-h-[34px] px-3 rounded-lg border border-[#16A34A] text-[#16A34A] hover:bg-emerald-50 text-xs font-bold disabled:opacity-60"
                                >
                                  Re-approve & Issue PIN
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* LOCATION CONTROL (DELIVERY RADIUS) */}
          {section === 'locations' && data && (() => {
            const locSettings = data.locationSettings ?? { enforced: true, zones: [] };
            const activeZones = locSettings.zones.filter((z) => z.active);
            const testPreset =
              PRESET_AREAS.find((p) => p.name === testPresetName) || PRESET_AREAS[0];
            const testResult = checkDeliveryServiceability(
              testPreset.lat,
              testPreset.lng,
              locSettings
            );

            return (
              <div className="space-y-6">
                {/* Strict Enforcement Bar */}
                <section className="bg-white rounded-xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="min-w-0">
                    <h2 className="text-base font-bold text-[#0F172A]">
                      Delivery Radius Restriction
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Only accept customer orders inside your active delivery location radius (default 8 km). Orders outside are blocked automatically by the server.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={locSettings.enforced}
                    onClick={() => void handleToggleZoneEnforcement(!locSettings.enforced)}
                    className={`min-h-[42px] px-4 rounded-xl text-xs font-bold transition-colors shrink-0 ${
                      locSettings.enforced
                        ? 'bg-[#16A34A] hover:bg-emerald-700 text-white'
                        : 'bg-slate-200 hover:bg-slate-300 text-slate-700'
                    }`}
                  >
                    {locSettings.enforced
                      ? `Strict Limit ON (${activeZones.length} active)`
                      : 'Strict Limit OFF'}
                  </button>
                </section>

                {/* Add Delivery Location Form */}
                <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-[#0F172A]">Add Delivery Location</h3>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Pick your store/hub point and set how many km riders can deliver around it.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleUseAdminGps}
                      disabled={gpsLoading}
                      className="min-h-[38px] px-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#0F172A] inline-flex items-center gap-1.5"
                    >
                      <LocateFixed className={`w-3.5 h-3.5 text-[#E23744] ${gpsLoading ? 'animate-pulse' : ''}`} />
                      {gpsLoading ? 'Getting GPS...' : 'Use My Current GPS'}
                    </button>
                  </div>

                  {/* Quick area fill */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-slate-500 mr-1">Quick Fill:</span>
                    {PRESET_AREAS.slice(0, 6).map((area) => (
                      <button
                        key={area.name}
                        type="button"
                        onClick={() => {
                          setZoneName(`${area.name} Hub`);
                          setZoneLat(String(area.lat));
                          setZoneLng(String(area.lng));
                          setZoneError(null);
                        }}
                        className="px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-medium text-slate-700"
                      >
                        {area.name}
                      </button>
                    ))}
                  </div>

                  <form onSubmit={handleAddDeliveryZone} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
                    <div className="lg:col-span-2">
                      <label htmlFor="admin-zone-name" className="block text-[11px] font-bold text-slate-700 mb-1">
                        Location / Hub Name
                      </label>
                      <input
                        id="admin-zone-name"
                        required
                        value={zoneName}
                        onChange={(e) => {
                          setZoneName(e.target.value);
                          setZoneError(null);
                        }}
                        placeholder="e.g. Main Store, Indiranagar"
                        className="w-full h-10 px-3 rounded-lg border border-slate-200 text-xs focus:outline-none focus:border-[#E23744]"
                      />
                    </div>
                    <div>
                      <label htmlFor="admin-zone-lat" className="block text-[11px] font-bold text-slate-700 mb-1">
                        Latitude
                      </label>
                      <input
                        id="admin-zone-lat"
                        type="number"
                        step="any"
                        required
                        value={zoneLat}
                        onChange={(e) => setZoneLat(e.target.value)}
                        className="w-full h-10 px-3 rounded-lg border border-slate-200 text-xs tabular-nums focus:outline-none focus:border-[#E23744]"
                      />
                    </div>
                    <div>
                      <label htmlFor="admin-zone-lng" className="block text-[11px] font-bold text-slate-700 mb-1">
                        Longitude
                      </label>
                      <input
                        id="admin-zone-lng"
                        type="number"
                        step="any"
                        required
                        value={zoneLng}
                        onChange={(e) => setZoneLng(e.target.value)}
                        className="w-full h-10 px-3 rounded-lg border border-slate-200 text-xs tabular-nums focus:outline-none focus:border-[#E23744]"
                      />
                    </div>
                    <div>
                      <label htmlFor="admin-zone-radius" className="block text-[11px] font-bold text-slate-700 mb-1">
                        Radius (km)
                      </label>
                      <input
                        id="admin-zone-radius"
                        type="number"
                        min={1}
                        max={100}
                        step="0.5"
                        required
                        value={zoneRadiusKm}
                        onChange={(e) => setZoneRadiusKm(e.target.value)}
                        className="w-full h-10 px-3 rounded-lg border border-slate-200 text-xs font-bold tabular-nums focus:outline-none focus:border-[#E23744]"
                      />
                    </div>
                    <div className="sm:col-span-2 lg:col-span-5 flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] text-slate-500">Presets:</span>
                        {[3, 5, 8, 10, 12, 15].map((km) => (
                          <button
                            key={km}
                            type="button"
                            onClick={() => setZoneRadiusKm(String(km))}
                            className={`px-2.5 py-1 rounded-md border text-[11px] font-bold tabular-nums ${
                              Number(zoneRadiusKm) === km
                                ? 'bg-[#0F172A] border-[#0F172A] text-white'
                                : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            {km} km
                          </button>
                        ))}
                      </div>
                      <button
                        type="submit"
                        disabled={zoneSaving}
                        className="min-h-[40px] px-5 rounded-lg bg-[#E23744] hover:bg-[#CB202D] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
                      >
                        <Plus className="w-4 h-4" />
                        {zoneSaving ? 'Saving...' : `Add Location (${zoneRadiusKm || 8} km)`}
                      </button>
                    </div>
                  </form>

                  {zoneError && (
                    <p className="text-xs font-semibold text-[#DC2626]" role="alert">
                      {zoneError}
                    </p>
                  )}
                </section>

                {/* Saved Zones List */}
                <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                    <h3 className="text-sm font-bold text-[#0F172A]">
                      Configured Delivery Zones ({locSettings.zones.length})
                    </h3>
                    <span className="text-[11px] text-slate-500">
                      Customer orders must fall inside an Active zone
                    </span>
                  </div>
                  {locSettings.zones.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-500">
                      No delivery locations added yet. Add a location above (default 8 km radius) to enable deliveries.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {locSettings.zones.map((z) => {
                        const draftRadius = editingRadiusById[z.id] ?? String(z.radiusKm);
                        return (
                          <div
                            key={z.id}
                            className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <MapPin
                                  className={`w-4 h-4 shrink-0 ${
                                    z.active ? 'text-[#16A34A]' : 'text-slate-400'
                                  }`}
                                />
                                <p className="text-sm font-bold text-[#0F172A] truncate">
                                  {z.name}
                                </p>
                                <span
                                  className={`text-xs font-bold tabular-nums ${
                                    z.active ? 'text-[#16A34A]' : 'text-slate-500'
                                  }`}
                                >
                                  · {z.active ? `Active (${z.radiusKm} km)` : 'Paused'}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-500 font-mono mt-0.5 ml-6 tabular-nums">
                                {z.lat.toFixed(5)}, {z.lng.toFixed(5)}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 ml-6 md:ml-0">
                              <div className="flex items-center gap-1">
                                <input
                                  type="number"
                                  min={1}
                                  max={100}
                                  step="0.5"
                                  aria-label={`Radius in km for ${z.name}`}
                                  value={draftRadius}
                                  onChange={(e) =>
                                    setEditingRadiusById((prev) => ({
                                      ...prev,
                                      [z.id]: e.target.value,
                                    }))
                                  }
                                  className="w-16 h-8 px-2 rounded-md border border-slate-200 text-xs font-bold tabular-nums text-center"
                                />
                                <span className="text-[11px] text-slate-500 mr-1">km</span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const num = Number(draftRadius);
                                    if (Number.isFinite(num) && num >= 1 && num <= 100) {
                                      void handleUpdateZone(z, { radiusKm: num });
                                    } else {
                                      showNotice('Enter radius between 1 and 100 km');
                                    }
                                  }}
                                  className="min-h-[32px] px-2.5 rounded-md bg-[#0F172A] text-white text-[11px] font-bold"
                                >
                                  Update
                                </button>
                              </div>

                              <button
                                type="button"
                                onClick={() => void handleUpdateZone(z, { active: !z.active })}
                                className={`min-h-[32px] px-2.5 rounded-md border text-[11px] font-semibold ${
                                  z.active
                                    ? 'border-slate-200 text-slate-700 hover:bg-slate-50'
                                    : 'border-[#16A34A] text-[#16A34A] bg-emerald-50'
                                }`}
                              >
                                {z.active ? 'Pause' : 'Activate'}
                              </button>

                              <button
                                type="button"
                                onClick={() => void handleDeleteZone(z)}
                                aria-label={`Delete ${z.name}`}
                                className="min-w-[32px] min-h-[32px] rounded-md border border-slate-200 text-slate-400 hover:text-[#DC2626] hover:bg-rose-50 flex items-center justify-center"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* Live Boundary Checker */}
                <section className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h3 className="text-sm font-bold text-[#0F172A]">Test Customer Distance</h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Check if an order from a sample area is allowed or blocked under your current radius rules.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <select
                      aria-label="Select area to test distance"
                      value={testPresetName}
                      onChange={(e) => setTestPresetName(e.target.value)}
                      className="h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-medium text-[#0F172A]"
                    >
                      {PRESET_AREAS.map((a) => (
                        <option key={a.name} value={a.name}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                    <span
                      className={`text-xs font-bold tabular-nums ${
                        testResult.serviceable ? 'text-[#16A34A]' : 'text-[#DC2626]'
                      }`}
                    >
                      {testResult.distanceKm !== null ? `${testResult.distanceKm} km · ` : ''}
                      {testResult.serviceable ? 'Delivery Allowed' : 'Blocked (Outside Zone)'}
                    </span>
                  </div>
                </section>
              </div>
            );
          })()}

          {/* BOOKINGS & USERS */}
          {section === 'bookings' && data && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200">
                  <h2 className="text-sm font-bold text-[#0F172A]">
                    Table Reservations ({data.bookings.length})
                  </h2>
                </div>
                <div className="divide-y divide-slate-100">
                  {data.bookings.length === 0 ? (
                    <p className="p-6 text-xs text-slate-500">No table bookings yet.</p>
                  ) : (
                    data.bookings.map((b) => (
                      <div key={b.id} className="p-4 flex items-start justify-between gap-3 text-xs">
                        <div>
                          <p className="font-bold text-[#0F172A]">{b.restaurantName}</p>
                          <p className="text-slate-600 mt-0.5">
                            {b.customerName || 'Guest'} · {b.guests} Guests · {b.dateLabel}, {b.timeSlot}
                          </p>
                        </div>
                        <span className="font-mono text-slate-500">#{b.id}</span>
                      </div>
                    ))
                  )}
                </div>
              </section>

              <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 flex items-center gap-2">
                  <Users className="w-4 h-4 text-slate-500" />
                  <h2 className="text-sm font-bold text-[#0F172A]">
                    Customers ({data.customers.length})
                  </h2>
                </div>
                <div className="divide-y divide-slate-100">
                  {data.customers.map((c) => (
                    <div key={c.id} className="p-4 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-bold text-[#0F172A]">{c.name || 'ZOvi Customer'}</p>
                        <p className="text-slate-500">{c.email || 'No email provided'}</p>
                      </div>
                      <span className="font-semibold tabular-nums text-slate-700">+91 {c.phone}</span>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}
        </main>

        <footer className="border-t border-slate-200 bg-white px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <PortalFooterLinks activePortal="admin" onNavigatePortal={onNavigatePortal} />
          <p>
            Support Team:{' '}
            <a href="mailto:zovifooddelivery99@gmail.com" className="font-semibold text-[#E23744] hover:underline">
              zovifooddelivery99@gmail.com
            </a>
          </p>
        </footer>
      </div>

      {toast && (
        <div className="fixed bottom-4 right-4 z-50 bg-[#0F172A] text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
};
