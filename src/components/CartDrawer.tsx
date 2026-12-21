import React, { useMemo, useState } from 'react';
import { Check, CheckCircle2, Copy, CreditCard, ExternalLink, MapPin, Minus, Plus, Smartphone, Tag, X } from 'lucide-react';
import { MERCHANT_UPI_ID, MERCHANT_UPI_NAME, PROMO_CODES } from '../constants/restaurants';
import { AuthUser, CartItem, LocationSettings, SavedAddress } from '../types';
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
  onOpenAddressModal: () => void;
  onPlaceOrder: (payload: {
    promoCode?: string;
    discount: number;
    deliveryFee: number;
    platformFee: number;
    tip: number;
    total: number;
    paymentMethod: 'UPI' | 'Card';
    utrNumber?: string;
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
  onOpenAddressModal,
  onPlaceOrder,
}) => {
  const [selectedPromo, setSelectedPromo] = useState<string>('ZOVI100');
  const [instructions, setInstructions] = useState('');
  const [tip, setTip] = useState<number>(20);
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'Card'>('UPI');
  const [utrNumber, setUtrNumber] = useState('');
  const [upiCopied, setUpiCopied] = useState(false);

  const cleanUtr = utrNumber.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const isUtrValid = paymentMethod !== 'UPI' || (cleanUtr.length >= 8 && cleanUtr.length <= 22);

  const handleCopyUpi = () => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(MERCHANT_UPI_ID).catch(() => {});
    }
    setUpiCopied(true);
    window.setTimeout(() => setUpiCopied(false), 2000);
  };

  const restaurantName = items[0]?.restaurantName ?? '';

  const bill = useMemo(() => {
    const subtotal = items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
    const baseDelivery = subtotal >= 499 ? 0 : 35;
    const platformFee = items.length > 0 ? 6 : 0;

    let discount = 0;
    let deliveryFee = baseDelivery;
    let appliedCode: string | undefined;

    const promo = PROMO_CODES.find((p) => p.code === selectedPromo);
    if (promo && subtotal >= promo.minOrder) {
      appliedCode = promo.code;
      if (promo.discountType === 'flat') {
        discount = promo.value;
      } else if (promo.discountType === 'percent') {
        discount = Math.min(Math.round((subtotal * promo.value) / 100), promo.maxDiscount ?? 80);
      } else if (promo.discountType === 'free_delivery') {
        deliveryFee = 0;
      }
    }

    const total = Math.max(0, subtotal + deliveryFee + platformFee + tip - discount);
    return { subtotal, deliveryFee, platformFee, discount, total, appliedCode };
  }, [items, selectedPromo, tip]);

  const serviceCheck = useMemo(
    () => checkDeliveryServiceability(selectedAddress.lat, selectedAddress.lng, locationSettings),
    [selectedAddress.lat, selectedAddress.lng, locationSettings]
  );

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

              {/* Promo Codes */}
              <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Tag className="w-4 h-4 text-[#E23744]" />
                  <h3 className="text-sm font-bold text-[#1C1C1C]">Offers & Coupons</h3>
                </div>
                <div className="space-y-2">
                  {PROMO_CODES.map((promo) => {
                    const eligible = bill.subtotal >= promo.minOrder;
                    const active = selectedPromo === promo.code && eligible;
                    return (
                      <button
                        key={promo.code}
                        type="button"
                        disabled={!eligible}
                        onClick={() => setSelectedPromo(active ? '' : promo.code)}
                        className={`w-full text-left p-3 rounded-xl border transition-colors flex items-center justify-between gap-3 ${
                          active
                            ? 'border-[#24963F] bg-emerald-50/70'
                            : eligible
                              ? 'border-slate-200 hover:bg-slate-50'
                              : 'border-slate-100 bg-slate-50/60 opacity-55 cursor-not-allowed'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-[#1C1C1C]">{promo.code}</p>
                          <p className="text-[11px] text-[#696969] mt-0.5">{promo.title}</p>
                        </div>
                        <span className="text-xs font-bold shrink-0 text-[#24963F]">
                          {active ? (
                            <span className="inline-flex items-center gap-1">
                              <CheckCircle2 className="w-4 h-4" /> Applied
                            </span>
                          ) : eligible ? (
                            'Apply'
                          ) : (
                            `Add ₹${promo.minOrder - bill.subtotal}`
                          )}
                        </span>
                      </button>
                    );
                  })}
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
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-[#24963F]">
                          Pay to {MERCHANT_UPI_NAME}
                        </p>
                        <p className="text-sm font-extrabold font-mono text-[#1C1C1C] tracking-tight truncate">
                          {MERCHANT_UPI_ID}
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
                            Copy UPI ID
                          </>
                        )}
                      </button>
                    </div>
                    <a
                      href={`upi://pay?pa=${encodeURIComponent(MERCHANT_UPI_ID)}&pn=${encodeURIComponent(MERCHANT_UPI_NAME)}&am=${bill.total}&cu=INR&tn=${encodeURIComponent('ZOvi Food Order')}`}
                      className="w-full min-h-[42px] px-3 rounded-lg bg-[#24963F] hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span className="tabular-nums">Pay ₹{bill.total} via UPI App</span>
                    </a>
                    <div className="pt-1 space-y-1">
                      <label htmlFor="zovi-utr-input" className="block text-[11px] font-bold text-[#1C1C1C]">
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
                      <p className="text-[11px] text-[#494949]">
                        After paying via PhonePe, Google Pay, Paytm, or BHIM, copy the UTR / Ref number above. Admin verifies it before dispatching your rider.
                      </p>
                    </div>
                  </div>
                )}

                {paymentMethod === 'Card' && (
                  <p className="text-[11px] text-[#696969] bg-slate-50 border border-slate-200 rounded-xl p-3">
                    Online card verification is confirmed by ZOvi Admin before rider dispatch. For instant confirmation, choose UPI (8050006069@upi).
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
                {tip > 0 && (
                  <div className="flex justify-between text-[#494949]">
                    <span>Delivery Partner Tip</span>
                    <span className="tabular-nums font-medium">₹{tip}</span>
                  </div>
                )}
                {bill.discount > 0 && (
                  <div className="flex justify-between text-[#24963F] font-semibold">
                    <span>Promo Discount ({bill.appliedCode})</span>
                    <span className="tabular-nums">-₹{bill.discount}</span>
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
                disabled={user !== null && (!serviceCheck.serviceable || !isUtrValid)}
                onClick={() => {
                  if (!user) {
                    onRequireLogin();
                    return;
                  }
                  if (!serviceCheck.serviceable) {
                    onOpenAddressModal();
                    return;
                  }
                  if (!isUtrValid) return;
                  onPlaceOrder({
                    promoCode: bill.appliedCode,
                    discount: bill.discount,
                    deliveryFee: bill.deliveryFee,
                    platformFee: bill.platformFee,
                    tip,
                    total: bill.total,
                    paymentMethod,
                    utrNumber: paymentMethod === 'UPI' ? cleanUtr : undefined,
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
