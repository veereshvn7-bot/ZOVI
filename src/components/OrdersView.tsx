import React, { useState } from 'react';
import {
  Bike,
  Check,
  CheckCircle2,
  ChefHat,
  Clock,
  Copy,
  ExternalLink,
  MapPin,
  MessageCircle,
  Phone,
  RotateCcw,
} from 'lucide-react';
import { OrderRecord, OrderStage } from '../types';
import {
  MERCHANT_WHATSAPP_PHONE,
  buildWhatsAppDeepLink,
  formatLocationMapUrl,
  formatOrderWhatsAppMessage,
} from '../utils/whatsapp';
import { FoodImage } from './FoodImage';

interface OrdersViewProps {
  orders: OrderRecord[];
  justPlacedOrderId?: string | null;
  whatsappAutoSent?: boolean;
  onReorder: (order: OrderRecord) => void;
  onAdvanceStage: (orderId: string) => void;
  onBrowseRestaurants: () => void;
}

const STAGES: { key: OrderStage; label: string; desc: string }[] = [
  { key: 'confirmed', label: 'Confirmed', desc: 'Restaurant received your order' },
  { key: 'preparing', label: 'Preparing', desc: 'Chef is freshly cooking your meal' },
  { key: 'on_the_way', label: 'On the way', desc: 'Delivery partner is riding to you' },
  { key: 'delivered', label: 'Delivered', desc: 'Enjoy your meal!' },
];

export const OrdersView: React.FC<OrdersViewProps> = ({
  orders,
  justPlacedOrderId,
  whatsappAutoSent,
  onReorder,
  onAdvanceStage,
  onBrowseRestaurants,
}) => {
  const [copiedOrderId, setCopiedOrderId] = useState<string | null>(null);
  const activeOrder = orders.find((o) => o.stage !== 'delivered');
  const pastOrders = orders.filter((o) => o.stage === 'delivered');

  const getStageIndex = (stage: OrderStage) => STAGES.findIndex((s) => s.key === stage);

  const handleCopyWhatsApp = (order: OrderRecord) => {
    const msg = formatOrderWhatsAppMessage(order);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(msg).catch(() => {});
    }
    setCopiedOrderId(order.id);
    window.setTimeout(() => setCopiedOrderId(null), 2000);
  };

  const activeOrderWaMessage = activeOrder ? formatOrderWhatsAppMessage(activeOrder) : '';
  const activeOrderCustomerWaUrl = activeOrder
    ? buildWhatsAppDeepLink(activeOrder.customerPhone, activeOrderWaMessage)
    : '';
  const activeOrderMerchantWaUrl = activeOrder
    ? buildWhatsAppDeepLink(MERCHANT_WHATSAPP_PHONE, activeOrderWaMessage)
    : '';
  const activeOrderMapUrl = activeOrder ? formatLocationMapUrl(activeOrder.address) : '';

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 pb-28 lg:pb-12 pt-5 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold text-[#1C1C1C]">Your Orders</h1>
        <span className="text-xs font-medium text-[#696969] tabular-nums">
          {orders.length} total {orders.length === 1 ? 'order' : 'orders'}
        </span>
      </div>

      {orders.length === 0 && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center">
          <p className="text-base font-bold text-[#1C1C1C]">No orders placed yet</p>
          <p className="text-sm text-[#696969] mt-1">
            Your active live deliveries and past meal receipts will appear here.
          </p>
          <button
            type="button"
            onClick={onBrowseRestaurants}
            className="mt-5 min-h-[44px] px-6 py-2.5 rounded-xl bg-[#E23744] hover:bg-[#CB202D] text-white text-sm font-semibold transition-colors"
          >
            Explore Food Delivery
          </button>
        </div>
      )}

      {/* Active Live Order Tracker */}
      {activeOrder && (
        <section
          aria-label="Live order tracking"
          className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs"
        >
          <div className="bg-[#1C1C1C] text-white p-5 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-emerald-400">
                Live Order · #{activeOrder.id.slice(-6).toUpperCase()}
              </p>
              <h2 className="text-lg font-extrabold mt-0.5">
                {STAGES[getStageIndex(activeOrder.stage)]?.desc}
              </h2>
              <p className="text-xs text-slate-300 mt-1 tabular-nums flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-rose-400" />
                Arriving in {Math.max(4, activeOrder.estimatedMins - getStageIndex(activeOrder.stage) * 7)} mins · {activeOrder.restaurantName}
              </p>
            </div>

            <button
              type="button"
              onClick={() => onAdvanceStage(activeOrder.id)}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold text-white shrink-0 transition-colors"
            >
              Refresh Status
            </button>
          </div>

          {/* Interactive SVG Live Delivery Route */}
          <div className="bg-slate-50 px-5 py-4 border-b border-slate-100">
            <svg viewBox="0 0 600 120" className="w-full h-24 sm:h-28" role="img" aria-label="Delivery route progress map">
              <defs>
                <linearGradient id="routeGrad" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#24963F" />
                  <stop offset="100%" stopColor="#E23744" />
                </linearGradient>
              </defs>
              {/* City blocks subtle backdrop */}
              <rect x="20" y="18" width="90" height="36" rx="8" fill="#EAECEF" />
              <rect x="150" y="66" width="110" height="36" rx="8" fill="#EAECEF" />
              <rect x="330" y="14" width="120" height="38" rx="8" fill="#EAECEF" />
              <rect x="490" y="64" width="90" height="38" rx="8" fill="#EAECEF" />

              {/* Base route path */}
              <path
                d="M 55 85 C 150 85, 190 35, 300 55 C 400 72, 460 32, 545 40"
                fill="none"
                stroke="#CBD5E1"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray="10 8"
              />

              {/* Active progress path */}
              <path
                d="M 55 85 C 150 85, 190 35, 300 55 C 400 72, 460 32, 545 40"
                fill="none"
                stroke="url(#routeGrad)"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray="560"
                strokeDashoffset={
                  activeOrder.stage === 'confirmed'
                    ? 470
                    : activeOrder.stage === 'preparing'
                      ? 330
                      : 120
                }
                className="transition-all duration-500"
              />

              {/* Restaurant Node */}
              <circle cx="55" cy="85" r="14" fill="#1C1C1C" />
              <text x="55" y="90" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="700">R</text>
              <text x="55" y="112" textAnchor="middle" fill="#494949" fontSize="10" fontWeight="600">Kitchen</text>

              {/* Moving Scooter Marker */}
              {(() => {
                const pos =
                  activeOrder.stage === 'confirmed'
                    ? { x: 110, y: 78 }
                    : activeOrder.stage === 'preparing'
                      ? { x: 255, y: 48 }
                      : { x: 435, y: 46 };
                return (
                  <g transform={`translate(${pos.x}, ${pos.y})`} className="transition-transform duration-500">
                    <circle r="16" fill="#E23744" />
                    <circle r="21" fill="#E23744" opacity="0.2" />
                    <text y="4" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="800">ZOvi</text>
                  </g>
                );
              })()}

              {/* Customer Home Node */}
              <circle cx="545" cy="40" r="14" fill="#24963F" />
              <text x="545" y="44" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="700">H</text>
              <text x="545" y="68" textAnchor="middle" fill="#494949" fontSize="10" fontWeight="600">
                {activeOrder.address.label}
              </text>
            </svg>
          </div>

          {/* 4-Step Progress Bar */}
          <div className="p-5">
            <div className="grid grid-cols-4 gap-2">
              {STAGES.map((st, idx) => {
                const currentIdx = getStageIndex(activeOrder.stage);
                const done = idx <= currentIdx;
                return (
                  <div key={st.key} className="space-y-1.5">
                    <div
                      className={`h-1.5 rounded-full transition-colors ${
                        done ? 'bg-[#24963F]' : 'bg-slate-200'
                      }`}
                    />
                    <p
                      className={`text-xs font-bold ${
                        done ? 'text-[#1C1C1C]' : 'text-slate-400'
                      }`}
                    >
                      {st.label}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Rider & Address Info */}
            <div className="mt-5 pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-rose-50 border border-rose-100 flex items-center justify-center text-[#E23744] shrink-0">
                  {activeOrder.stage === 'preparing' ? <ChefHat className="w-5 h-5" /> : <Bike className="w-5 h-5" />}
                </div>
                <div>
                  <p className="text-sm font-bold text-[#1C1C1C]">
                    {activeOrder.riderName} · Delivery Partner
                  </p>
                  <p className="text-xs text-[#696969]">
                    {activeOrder.riderPhone
                      ? `Rider Phone: +91 ${activeOrder.riderPhone}`
                      : 'Rider details update live once assigned'}
                  </p>
                </div>
              </div>

              {activeOrder.riderPhone && (
                <a
                  href={`tel:+91${activeOrder.riderPhone}`}
                  className="min-h-[44px] px-4 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-[#1C1C1C] inline-flex items-center justify-center gap-2"
                >
                  <Phone className="w-4 h-4 text-[#24963F]" />
                  Call Rider
                </a>
              )}
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-[#696969]">
              <span className="flex items-center gap-1.5 min-w-0">
                <MapPin className="w-3.5 h-3.5 text-[#E23744] shrink-0" />
                <span className="truncate">
                  {activeOrder.address.label}: {activeOrder.address.line1}
                </span>
              </span>
              <a
                href={activeOrderMapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-[#E23744] hover:underline inline-flex items-center gap-1 shrink-0"
              >
                Map Pin <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            {activeOrder.paymentStatus && (
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span
                  className={`font-bold ${
                    activeOrder.paymentStatus === 'verified'
                      ? 'text-[#24963F]'
                      : activeOrder.paymentStatus === 'rejected'
                        ? 'text-[#DC2626]'
                        : 'text-amber-700'
                  }`}
                >
                  {activeOrder.paymentStatus === 'verified'
                    ? 'Payment verified'
                    : activeOrder.paymentStatus === 'rejected'
                      ? 'Payment rejected — contact zovifooddelivery99@gmail.com'
                      : 'Payment verifying with Admin before rider dispatch'}
                </span>
                {activeOrder.utrNumber && (
                  <span className="font-mono text-[11px] text-[#494949] tabular-nums">
                    Ref: {activeOrder.utrNumber}
                  </span>
                )}
              </div>
            )}

            {/* Itemized Dishes, Price List & Instant WhatsApp Card */}
            <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#16A34A] text-white flex items-center justify-center shrink-0">
                    <MessageCircle className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-extrabold text-[#0F172A]">
                      {justPlacedOrderId === activeOrder.id
                        ? whatsappAutoSent
                          ? 'Order Placed & Sent to WhatsApp!'
                          : 'Order Placed! WhatsApp Summary Ready'
                        : 'WhatsApp Order Receipt (Rider, Dishes, Price & Location)'}
                    </p>
                    <p className="text-[11px] text-emerald-800 mt-0.5">
                      Includes Rider ({activeOrder.riderName}), item-wise price list, dishes &amp; delivery location.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyWhatsApp(activeOrder)}
                  className="min-h-[34px] px-2.5 rounded-lg border border-emerald-300 bg-white hover:bg-emerald-50 text-[11px] font-bold text-emerald-900 inline-flex items-center gap-1 shrink-0"
                >
                  {copiedOrderId === activeOrder.id ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#16A34A]" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" /> Copy
                    </>
                  )}
                </button>
              </div>

              <div className="bg-white rounded-xl border border-emerald-100 p-3 text-xs space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-slate-600 pb-1 border-b border-slate-100">
                  <span className="font-semibold text-[#1C1C1C]">Rider: {activeOrder.riderName}</span>
                  {activeOrder.riderPhone && (
                    <span className="font-mono">+91 {activeOrder.riderPhone}</span>
                  )}
                </div>
                {activeOrder.items.map((item) => (
                  <div key={item.cartKey} className="flex items-center justify-between text-[#1C1C1C] tabular-nums">
                    <span className="truncate pr-2">
                      {item.quantity} × {item.menuItem.name}
                      {item.selectedOptionLabels.length > 0
                        ? ` (${item.selectedOptionLabels.join(', ')})`
                        : ''}
                    </span>
                    <span className="font-semibold shrink-0">₹{item.unitPrice * item.quantity}</span>
                  </div>
                ))}
                <div className="pt-1.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-600 tabular-nums">
                  <span>
                    Delivery {activeOrder.deliveryFee === 0 ? 'FREE' : `₹${activeOrder.deliveryFee}`} · Platform ₹{activeOrder.platformFee}
                    {activeOrder.otherFee && activeOrder.otherFee > 0
                      ? ` · ${activeOrder.otherFeeLabel || 'Handling'} ₹${activeOrder.otherFee}`
                      : ''}
                    {activeOrder.tip > 0 ? ` · Tip ₹${activeOrder.tip}` : ''}
                  </span>
                  <span className="font-extrabold text-[#1C1C1C] text-xs">
                    Total ₹{activeOrder.total} ({activeOrder.paymentMethod})
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <a
                  href={activeOrderCustomerWaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[42px] px-3.5 rounded-xl bg-[#16A34A] hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  Get on My WhatsApp
                </a>
                <a
                  href={activeOrderMerchantWaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[42px] px-3.5 rounded-xl border border-emerald-300 bg-white hover:bg-emerald-50 text-emerald-900 text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <MessageCircle className="w-4 h-4 text-[#16A34A]" />
                  Send to ZOvi WhatsApp
                </a>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Past Orders */}
      {pastOrders.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-[#1C1C1C]">Past Orders</h2>
          <div className="space-y-4">
            {pastOrders.map((order) => (
              <div
                key={order.id}
                className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-14 h-14 rounded-xl overflow-hidden bg-slate-100 shrink-0">
                      <FoodImage
                        src={order.restaurantImage}
                        alt={order.restaurantName}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-[#1C1C1C] truncate">
                        {order.restaurantName}
                      </h3>
                      <p className="text-xs text-[#696969] mt-0.5">
                        {order.address.label} · {new Date(order.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#24963F] shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Delivered
                  </span>
                </div>

                <div className="pt-3 border-t border-slate-100 text-xs text-[#494949] space-y-1">
                  {order.items.map((item) => (
                    <p key={item.cartKey} className="tabular-nums">
                      {item.quantity} × {item.menuItem.name}
                    </p>
                  ))}
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-sm font-bold text-[#1C1C1C] tabular-nums">
                    Paid ₹{order.total} · {order.paymentMethod}
                  </span>
                  <button
                    type="button"
                    onClick={() => onReorder(order)}
                    className="min-h-[40px] px-4 rounded-xl bg-[#E23744] hover:bg-[#CB202D] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reorder
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
