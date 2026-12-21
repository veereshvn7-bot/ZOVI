import React from 'react';
import { CheckCircle2, Heart, LogOut, Mail, MapPin, ShieldCheck, Smartphone, Wifi, WifiOff } from 'lucide-react';
import { AuthUser, Restaurant, SavedAddress } from '../types';
import { PWAInstallButton } from './PWAInstallButton';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface AccountViewProps {
  user: AuthUser | null;
  onOpenLogin: () => void;
  onLogout: () => void;
  addresses: SavedAddress[];
  selectedAddressId: string;
  onOpenAddressModal: () => void;
  favorites: Restaurant[];
  onSelectRestaurant: (restaurant: Restaurant) => void;
  orderCount: number;
}

export const AccountView: React.FC<AccountViewProps> = ({
  user,
  onOpenLogin,
  onLogout,
  addresses,
  selectedAddressId,
  onOpenAddressModal,
  favorites,
  onSelectRestaurant,
  orderCount,
}) => {
  const { isInstalled } = usePWAInstall();
  const isOnline = useOnlineStatus();
  const activeAddress = addresses.find((a) => a.id === selectedAddressId) || addresses[0];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 pb-28 lg:pb-12 pt-5 space-y-6">
      {/* User Summary / OTP Login Card */}
      <section className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {user ? (
          <>
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-[#E23744] text-white font-display font-extrabold text-xl flex items-center justify-center shrink-0">
                {(user.name || 'Z').charAt(0).toUpperCase()}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl font-extrabold text-[#1C1C1C]">
                    {user.name || 'ZOvi Member'}
                  </h1>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#24963F]">
                    <ShieldCheck className="w-4 h-4" />
                    Verified
                  </span>
                </div>
                <p className="text-xs text-[#696969] mt-0.5 tabular-nums">
                  +91 {user.phone}
                  {user.email ? ` · ${user.email}` : ''}
                </p>
                <p className="text-xs text-[#696969] mt-0.5 tabular-nums">
                  {orderCount} orders placed · {favorites.length} saved places
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onLogout}
              className="min-h-[44px] px-4 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-[#494949] inline-flex items-center justify-center gap-2 self-start sm:self-center shrink-0"
            >
              <LogOut className="w-4 h-4 text-[#E23744]" />
              Log out
            </button>
          </>
        ) : (
          <>
            <div>
              <h1 className="text-xl font-extrabold text-[#1C1C1C]">Your ZOvi Account</h1>
              <p className="text-xs text-[#696969] mt-1">
                Log in with your +91 mobile number via OTP to sync orders and check out faster.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenLogin}
              className="min-h-[44px] px-5 rounded-xl bg-[#E23744] hover:bg-[#CB202D] text-white text-sm font-bold whitespace-nowrap shrink-0 transition-colors"
            >
              Login with OTP
            </button>
          </>
        )}
      </section>

      {/* Android App Installation Card */}
      <section className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FFF5F6] text-[#E23744] flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#1C1C1C]">
                ZOvi Android App
              </h2>
              <p className="text-xs text-[#696969] mt-0.5 leading-relaxed">
                {isInstalled
                  ? 'ZOvi is running in installed Android app mode on your phone.'
                  : 'Made exclusively for Android APK / mobile phones. Install ZOvi directly onto your Android home screen.'}
              </p>
            </div>
          </div>
          {isInstalled && (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-[#24963F] shrink-0">
              <CheckCircle2 className="w-4 h-4" />
              Installed
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <div className="flex items-center gap-2 text-xs text-[#494949]">
            {isOnline ? (
              <>
                <Wifi className="w-4 h-4 text-[#24963F]" />
                <span>Online · Service Worker Cached</span>
              </>
            ) : (
              <>
                <WifiOff className="w-4 h-4 text-amber-600" />
                <span>Offline Mode · Browsing cached menus</span>
              </>
            )}
          </div>

          <PWAInstallButton variant="primary" />
        </div>
      </section>

      {/* Delivery Addresses */}
      <section className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-bold text-[#1C1C1C]">Saved Addresses</h2>
          <button
            type="button"
            onClick={onOpenAddressModal}
            className="text-xs font-bold text-[#E23744] hover:underline min-h-[36px] px-2"
          >
            Manage
          </button>
        </div>

        {activeAddress && (
          <div className="flex items-start gap-3 text-sm">
            <MapPin className="w-4.5 h-4.5 text-[#E23744] shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-[#1C1C1C]">{activeAddress.label} (Active)</p>
              <p className="text-xs text-[#696969] mt-0.5">{activeAddress.line1}</p>
            </div>
          </div>
        )}
      </section>

      {/* Favourite Restaurants */}
      <section className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6">
        <div className="flex items-center gap-2 mb-4">
          <Heart className="w-4.5 h-4.5 text-[#E23744]" />
          <h2 className="text-base font-bold text-[#1C1C1C]">Favourite Restaurants</h2>
        </div>

        {favorites.length === 0 ? (
          <p className="text-xs text-[#696969]">
            Tap the heart icon on any restaurant card to save your go-to spots here.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {favorites.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => onSelectRestaurant(r)}
                className="w-full py-3 flex items-center justify-between text-left hover:bg-slate-50 rounded-xl px-2 -mx-2 transition-colors"
              >
                <div>
                  <p className="text-sm font-bold text-[#1C1C1C]">{r.name}</p>
                  <p className="text-xs text-[#696969]">
                    {r.cuisines.join(' · ')} · {r.deliveryMins} mins
                  </p>
                </div>
                <span className="text-xs font-bold text-[#E23744]">View Menu →</span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Support Team Section */}
      <section className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-slate-100 text-[#1C1C1C] flex items-center justify-center shrink-0">
            <Mail className="w-5 h-5 text-[#E23744]" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#1C1C1C]">ZOvi Support Team</h2>
            <p className="text-xs text-[#696969] mt-0.5">
              Need help with an order or Android APK installation? Email us anytime.
            </p>
            <a
              href="mailto:zovifooddelivery99@gmail.com"
              className="inline-block mt-1.5 text-sm font-bold text-[#E23744] hover:underline break-all"
            >
              zovifooddelivery99@gmail.com
            </a>
          </div>
        </div>
        <a
          href="mailto:zovifooddelivery99@gmail.com"
          className="min-h-[44px] px-4 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-[#1C1C1C] inline-flex items-center justify-center gap-2 shrink-0"
        >
          Email Support
        </a>
      </section>
    </div>
  );
};
