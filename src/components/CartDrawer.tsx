import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, CreditCard, Download, ExternalLink, MapPin, Minus, Plus, QrCode, Smartphone, X } from 'lucide-react';
import QRCode from 'qrcode';
import { MERCHANT_UPI_ID, MERCHANT_UPI_NAME } from '../constants/restaurants';
import { AuthUser, CartItem, LocationSettings, PricingSettings, SavedAddress } from '../types';
import { checkDeliveryServiceability } from '../utils/location';
import { VegBadge } from './VegBadge';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  user: AuthUser | null;
  onRequireLogin: () => void;
  items: CartItem[];
  onUpdateQuantity: (cartKey: string, delta: number) => void;
  onClearCart: () => void;
  selectedAddress: SavedAddress;
  locationSettings?: LocationSettings | null;
  pricingSettings?: PricingSettings | null;
  merchantUpiId?: string;
  onOpenAddressModal: () => void;
  onPlaceOrder: (payload: {
    discount: number;
    deliveryFee: number;
    platformFee: number;
    tip: number;
    total: number;
    paymentMethod: 'UPI' | 'Card';
    utrNumber?: string;
    customerUpiId?: string;
    instructions: string;
  }) => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  onClose,
  user,
  onRequireLogin,
  items,
  onUpdateQuantity,
  onClearCart,
  selectedAddress,
  locationSettings,
  pricingSettings,
  merchantUpiId,
  onOpenAddressModal,
  onPlaceOrder,
}) => {
  const [instructions, setInstructions] = useState('');
  const [tip, setTip] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'Card'>('UPI');
  const [customerUpiId, setCustomerUpiId] = useState('');
  const [utrNumber, setUtrNumber] = useState('');
  const [upiCopied, setUpiCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  const activeMerchantUpiId = (merchantUpiId || MERCHANT_UPI_ID).trim();
  const cleanUtr = utrNumber.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const cleanCustomerUpi = customerUpiId.trim().toLowerCase();
  const isCustomerUpiValid =
    !cleanCustomerUpi || /^[a-z0-9._-]{2,64}@[a-z0-9]{2,32}$/.test(cleanCustomerUpi);
  const isUtrValid = paymentMethod !== 'UPI' || (cleanUtr.length >= 8 && cleanUtr.length <= 22);

  const handleCopyUpi = () => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(activeMerchantUpiId).catch(() => {});
    }
    setUpiCopied(true);
    window.setTimeout(() => setUpiCopied(false), 2000);
  };

  const restaurantName = items[0]?.restaurantName ?? '';

  const bill = useMemo(() => {
    const subtotal = items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
    const baseDelivery = pricingSettings?.deliveryFee ?? 35;
    const freeThreshold = pricingSettings?.freeDeliveryThreshold ?? 499;
    const deliveryFee = freeThreshold > 0 && subtotal >= freeThreshold ? 0 : baseDelivery;
    const platformFee = items.length > 0 ? (pricingSettings?.platformFee ?? 6) : 0;
    const otherFee = items.length > 0 ? (pricingSettings?.otherFee ?? 0) : 0;
    const otherFeeLabel = pricingSettings?.otherFeeLabel || 'Packaging & Handling';
    const discount = 0;
    const total = Math.max(0, subtotal + deliveryFee + platformFee + otherFee + tip);
    return { subtotal, deliveryFee, platformFee, otherFee, otherFeeLabel, discount, total };
  }, [items, tip, pricingSettings]);

  const serviceCheck = useMemo(
    () => checkDeliveryServiceability(selectedAddress.lat, selectedAddress.lng, locationSettings),
    [selectedAddress.lat, selectedAddress.lng, locationSettings]
  );

  const upiPaymentUri = useMemo(
    () =>
      `upi://pay?pa=${encodeURIComponent(activeMerchantUpiId)}&pn=${encodeURIComponent(MERCHANT_UPI_NAME)}&am=${bill.total}&cu=INR&tn=${encodeURIComponent('ZOvi Order')}`,
    [activeMerchantUpiId, bill.total]
  );

  useEffect(() => {
    if (!isOpen || paymentMethod !== 'UPI' || bill.total <= 0) {
      setQrDataUrl('');
      return;
    }
    let active = true;
    QRCode.toDataURL(upiPaymentUri, {
      width: 240,
      margin: 2,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [isOpen, paymentMethod, bill.total, upiPaymentUri]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-drawer-title"
    >
      <div className="w-full sm:max-w-md bg-[#F8F9FA] h-full flex flex-col shadow-2xl">
        {/* Header */}
        <div className="bg-white px-5 py-4 border-b border-slate-200/80 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 id="cart-drawer-title" className="text-lg font-extrabold text-[#1C1C1C]">
              Your Order
            </h2>
            {restaurantName && (
              <p className="text-xs text-[#696969] truncate">{restaurantName}</p>
            )}
          </div>
          <div className="flex items-center gap-2">
            {items.length > 0 && (
              <button
                type="button"
                onClick={onClearCart}
                className="min-h-[40px] px-2.5 text-xs font-semibold text-[#E23744] hover:bg-rose-50 rounded-lg"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close cart"
              className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-slate-600 hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        {items.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <p className="text-base font-bold text-[#1C1C1C]">Your cart is empty</p>
            <p className="text-sm text-[#696969] mt-1 max-w-xs">
              Add delicious dishes from any restaurant to get started with fast delivery.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-5 min-h-[44px] px-6 py-2.5 rounded-xl bg-[#E23744] text-white text-sm font-semibold"
            >
              Browse Restaurants
            </button>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {/* Items List */}
              <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100">
                {items.map((item) => (
                  <div key={item.cartKey} className="p-4 flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start gap-2">
                        <div className="mt-0.5">
                          <VegBadge type={item.menuItem.vegType} size="sm" />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-[#1C1C1C] leading-snug">
                            {item.menuItem.name}
                          </p>
                          {item.selectedOptionLabels.length > 0 && (
                            <p className="text-xs text-[#696969] mt-0.5">
                              {item.selectedOptionLabels.join(' · ')}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="h-9 rounded-lg border border-[#E23744]/35 bg-[#FFF5F6] text-[#E23744] flex items-center px-1">
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(item.cartKey, -1)}
                          aria-label={`Remove one ${item.menuItem.name}`}
                          className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-rose-100"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-6 text-center text-xs font-bold tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(item.cartKey, 1)}
                          aria-label={`Add one ${item.menuItem.name}`}
                          className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-rose-100"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <span className="text-sm font-bold text-[#1C1C1C] w-14 text-right tabular-nums">
                        ₹{item.unitPrice * item.quantity}
                      </span>
                    </div>
                  </div>
                ))}

                <div className="p-4">
                  <input
                    type="text"
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                    placeholder="Add cooking requests (e.g., less spicy, no onions)..."
                    aria-label="Cooking instructions"
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#1C1C1C] placeholder:text-[#767676] focus:outline-none focus:border-[#E23744]"
                  />
                </div>
              </div>

              {/* Tip Your Rider */}
              <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
                <div className="flex items-center justify-between mb-2.5">
                  <h3 className="text-sm font-bold text-[#1C1C1C]">Tip your delivery partner</h3>
                  <span className="text-xs text-[#696969]">100% goes to rider</span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {[0, 20, 30, 50].map((amount) => (
                    <button
                      key={amount}
                      type="button"
                      onClick={() => setTip(amount)}
                      className={`min-h-[40px] rounded-xl border text-xs font-bold tabular-nums transition-colors ${
                        tip === amount
                          ? 'bg-[#1C1C1C] border-[#1C1C1C] text-white'
                          : 'bg-white border-slate-200 text-[#1C1C1C] hover:bg-slate-50'
                      }`}
                    >
                      {amount === 0 ? 'No Tip' : `₹${amount}`}
                    </button>
                  ))}
                </div>
              </div>

              {/* Delivery Address */}
              <div
                className={`bg-white rounded-2xl border p-4 flex items-start justify-between gap-3 ${
                  !serviceCheck.serviceable ? 'border-rose-300 bg-rose-50/40' : 'border-slate-200/80'
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <MapPin
                    className={`w-4.5 h-4.5 shrink-0 mt-0.5 ${
                      serviceCheck.serviceable ? 'text-[#E23744]' : 'text-[#DC2626]'
                    }`}
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#1C1C1C]">
                      Delivering to {selectedAddress.label}
                    </p>
                    <p className="text-xs text-[#696969] mt-0.5 line-clamp-2">
                      {selectedAddress.line1}
                    </p>
                    {locationSettings?.enforced && serviceCheck.nearestZone && (
                      <p
                        className={`text-[11px] font-bold mt-1 tabular-nums ${
                          serviceCheck.serviceable ? 'text-[#24963F]' : 'text-[#DC2626]'
                        }`}
                      >
                        {serviceCheck.serviceable
                          ? `${serviceCheck.distanceKm} km away · Within ${serviceCheck.nearestZone.radiusKm} km zone`
                          : serviceCheck.reason}
                      </p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onOpenAddressModal}
                  className="text-xs font-bold text-[#E23744] shrink-0 min-h-[36px] px-2"
                >
                  Change
                </button>
              </div>

              {/* Payment Method */}
              <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#1C1C1C]">Payment Method</h3>
                  <span className="text-[11px] font-medium text-[#696969]">Online payment only</span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    { id: 'UPI' as const, label: 'UPI / GPay', icon: Smartphone },
                    { id: 'Card' as const, label: 'Card', icon: CreditCard },
                  ].map((pm) => {
                    const Icon = pm.icon;
                    const active = paymentMethod === pm.id;
                    return (
                      <button
                        key={pm.id}
                        type="button"
                        onClick={() => setPaymentMethod(pm.id)}
                        className={`min-h-[48px] p-2 rounded-xl border flex items-center justify-center gap-2 text-xs font-bold transition-colors ${
                          active
                            ? 'border-[#E23744] bg-[#FFF5F6] text-[#E23744]'
                            : 'border-slate-200 text-[#494949] hover:bg-slate-50'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{pm.label}</span>
                      </button>
                    );
                  })}
                </div>

                {paymentMethod === 'UPI' && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold text-[#24963F] flex items-center gap-1">
                          <QrCode className="w-3.5 h-3.5" />
                          Scan QR or Pay Direct to Bank Account
                        </p>
                        <p className="text-sm font-extrabold font-mono text-[#1C1C1C] tracking-tight truncate mt-0.5">
                          {activeMerchantUpiId}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleCopyUpi}
                        className="min-h-[36px] px-3 rounded-lg bg-white border border-emerald-300 text-[#1C1C1C] hover:bg-emerald-100/60 text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
                      >
                        {upiCopied ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#24963F]" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            Copy UPI
                          </>
                        )}
                      </button>
                    </div>

                    {/* Dynamic Scannable UPI QR Code for Exact Order Total */}
                    {qrDataUrl && (
                      <div className="bg-white rounded-xl border border-emerald-200 p-3.5 flex flex-col items-center text-center gap-2">
                        <img
                          src={qrDataUrl}
                          alt={`UPI QR Code to pay ₹${bill.total} to ${activeMerchantUpiId}`}
                          className="w-44 h-44 rounded-lg border border-slate-100"
                        />
                        <div className="space-y-0.5">
                          <p className="text-xs font-extrabold text-[#1C1C1C] tabular-nums">
                            Scan &amp; Pay ₹{bill.total}
                          </p>
                          <p className="text-[11px] text-[#696969]">
                            PhonePe · Google Pay · Paytm · BHIM → Bank A/c linked to {activeMerchantUpiId}
                          </p>
                        </div>
                        <div className="w-full grid grid-cols-2 gap-2 pt-1">
                          <a
                            href={upiPaymentUri}
                            className="min-h-[40px] px-3 rounded-lg bg-[#24963F] hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span className="tabular-nums">Pay via App</span>
                          </a>
                          <a
                            href={qrDataUrl}
                            download={`ZOvi-UPI-QR-Rs${bill.total}.png`}
                            className="min-h-[40px] px-3 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[#1C1C1C] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Save QR</span>
                          </a>
                        </div>
                      </div>
                    )}

                    <div className="space-y-2 pt-0.5">
                      <div>
                        <label htmlFor="zovi-customer-upi-input" className="block text-[11px] font-semibold text-[#1C1C1C] mb-1">
                          Your UPI ID (optional, e.g. name@okaxis)
                        </label>
                        <input
                          id="zovi-customer-upi-input"
                          type="text"
                          value={customerUpiId}
                          onChange={(e) => setCustomerUpiId(e.target.value.trim().toLowerCase())}
                          placeholder="e.g. 9876543210@ybl or name@okicici"
                          className="w-full h-10 px-3 rounded-lg bg-white border border-emerald-200 text-xs font-mono text-[#1C1C1C] placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:border-[#24963F]"
                        />
                        {!isCustomerUpiValid && (
                          <p className="text-[11px] text-[#DC2626] mt-0.5">
                            Enter a valid UPI ID (example: name@ybl) or leave blank.
                          </p>
                        )}
                      </div>

                      <div>
                        <label htmlFor="zovi-utr-input" className="block text-[11px] font-bold text-[#1C1C1C] mb-1">
                          UPI Transaction / UTR Reference Number *
                        </label>
                        <input
                          id="zovi-utr-input"
                          type="text"
                          maxLength={22}
                          value={utrNumber}
                          onChange={(e) => setUtrNumber(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                          placeholder="e.g. 435612349876 (12-digit UTR)"
                          className="w-full h-10 px-3 rounded-lg bg-white border border-emerald-300 text-xs font-mono font-bold tracking-wide text-[#1C1C1C] placeholder:font-sans placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:border-[#24963F]"
                        />
                        <p className="text-[11px] text-[#494949] mt-1">
                          Payment goes straight to bank account ({activeMerchantUpiId}). Enter UTR after paying so Admin verifies &amp; dispatches immediately.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {paymentMethod === 'Card' && (
                  <p className="text-[11px] text-[#696969] bg-slate-50 border border-slate-200 rounded-xl p-3">
                    Online card verification is confirmed by ZOvi Admin before rider dispatch. For instant bank UPI transfer &amp; QR, choose UPI ({activeMerchantUpiId}).
                  </p>
                )}
              </div>

              {/* Bill Summary */}
              <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-2 text-xs">
                <h3 className="text-sm font-bold text-[#1C1C1C] mb-2">Bill Details</h3>
                <div className="flex justify-between text-[#494949]">
                  <span>Item Total</span>
                  <span className="tabular-nums font-medium">₹{bill.subtotal}</span>
                </div>
                <div className="flex justify-between text-[#494949]">
                  <span>Delivery Fee</span>
                  <span className="tabular-nums font-medium">
                    {bill.deliveryFee === 0 ? (
                      <span className="text-[#24963F] font-bold">FREE</span>
                    ) : (
                      `₹${bill.deliveryFee}`
                    )}
                  </span>
                </div>
                <div className="flex justify-between text-[#494949]">
                  <span>Platform Fee</span>
                  <span className="tabular-nums font-medium">₹{bill.platformFee}</span>
                </div>
                {bill.otherFee > 0 && (
                  <div className="flex justify-between text-[#494949]">
                    <span>{bill.otherFeeLabel}</span>
                    <span className="tabular-nums font-medium">₹{bill.otherFee}</span>
                  </div>
                )}
                {tip > 0 && (
                  <div className="flex justify-between text-[#494949]">
                    <span>Delivery Partner Tip</span>
                    <span className="tabular-nums font-medium">₹{tip}</span>
                  </div>
                )}
                <div className="pt-2 border-t border-slate-100 flex justify-between text-sm font-extrabold text-[#1C1C1C]">
                  <span>Grand Total</span>
                  <span className="tabular-nums">₹{bill.total}</span>
                </div>
              </div>
            </div>

            {/* Place Order Footer */}
            <div className="bg-white p-4 border-t border-slate-200 pb-safe shrink-0 space-y-2.5">
              {user ? (
                <div className="flex items-center justify-between text-xs text-[#494949]">
                  <span>
                    Ordering as <strong className="text-[#1C1C1C]">{user.name || 'ZOvi Member'}</strong>
                  </span>
                  <span className="tabular-nums text-[#24963F] font-semibold">+91 {user.phone}</span>
                </div>
              ) : (
                <p className="text-xs text-[#696969]">
                  Verify your mobile number via OTP to confirm delivery updates.
                </p>
              )}

              <button
                type="button"
                disabled={user !== null && (!serviceCheck.serviceable || !isUtrValid || !isCustomerUpiValid)}
                onClick={() => {
                  if (!user) {
                    onRequireLogin();
                    return;
                  }
                  if (!serviceCheck.serviceable) {
                    onOpenAddressModal();
                    return;
                  }
                  if (!isUtrValid || !isCustomerUpiValid) return;
                  onPlaceOrder({
                    discount: 0,
                    deliveryFee: bill.deliveryFee,
                    platformFee: bill.platformFee,
                    tip,
                    total: bill.total,
                    paymentMethod,
                    utrNumber: paymentMethod === 'UPI' ? cleanUtr : undefined,
                    customerUpiId: paymentMethod === 'UPI' && cleanCustomerUpi ? cleanCustomerUpi : undefined,
                    instructions,
                  });
                }}
                className="w-full min-h-[52px] px-5 rounded-xl bg-[#E23744] hover:bg-[#CB202D] disabled:bg-slate-300 disabled:text-slate-600 text-white font-bold text-sm flex items-center justify-between transition-colors active:scale-[0.99]"
              >
                <span className="tabular-nums">
                  ₹{bill.total} <span className="text-xs font-normal text-rose-100">· {paymentMethod}</span>
                </span>
                <span>
                  {!user
                    ? 'Verify OTP & Order →'
                    : !serviceCheck.serviceable
                      ? `Outside ${serviceCheck.nearestZone?.radiusKm ?? 8} km Zone`
                      : !isUtrValid
                        ? 'Enter UTR Number'
                        : 'Place Order →'}
                </span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
