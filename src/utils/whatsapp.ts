import type { OrderRecord, SavedAddress } from '../types.ts';

export const MERCHANT_WHATSAPP_PHONE = '918050006069';

export function normalizeWhatsAppDigits(phone?: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  return digits;
}

export function formatLocationMapUrl(address: SavedAddress): string {
  if (typeof address.lat === 'number' && typeof address.lng === 'number') {
    return `https://maps.google.com/?q=${address.lat},${address.lng}`;
  }
  const query = [address.line1, address.landmark].filter(Boolean).join(', ');
  return `https://maps.google.com/?q=${encodeURIComponent(query || 'Jewargi, Karnataka')}`;
}

export function formatOrderWhatsAppMessage(order: OrderRecord): string {
  const riderLabel =
    order.riderName && order.riderName !== 'Unassigned'
      ? order.riderPhone
        ? `${order.riderName} (+91 ${order.riderPhone})`
        : order.riderName
      : 'Assigning delivery partner shortly';

  const itemLines = order.items.map((item) => {
    const opts =
      item.selectedOptionLabels && item.selectedOptionLabels.length > 0
        ? ` (${item.selectedOptionLabels.join(', ')})`
        : '';
    const lineTotal = item.unitPrice * item.quantity;
    return `• ${item.quantity} × ${item.menuItem.name}${opts} — ₹${lineTotal}`;
  });

  const mapUrl = formatLocationMapUrl(order.address);

  const lines = [
    `*ZOvi Food & Grocery Order #${order.id}*`,
    `Store: ${order.restaurantName}`,
    `Rider: ${riderLabel}`,
    ``,
    `*Dishes & Price List:*`,
    ...itemLines,
    `Items Subtotal: ₹${order.subtotal}`,
    `Delivery Fee: ${order.deliveryFee === 0 ? 'FREE' : `₹${order.deliveryFee}`}`,
    `Platform Fee: ₹${order.platformFee}`,
    ...(order.otherFee && order.otherFee > 0
      ? [`${order.otherFeeLabel || 'Packaging & Handling'}: ₹${order.otherFee}`]
      : []),
    ...(order.tip > 0 ? [`Rider Tip: ₹${order.tip}`] : []),
    `*Total Paid: ₹${order.total}* (${order.paymentMethod}${order.utrNumber ? ` · Ref: ${order.utrNumber}` : ''})`,
    ``,
    `*Delivery Location:*`,
    `Customer: ${order.customerName || 'ZOvi Customer'}${order.customerPhone ? ` (+91 ${order.customerPhone})` : ''}`,
    `Address (${order.address.label}): ${order.address.line1}${order.address.landmark ? `, ${order.address.landmark}` : ''}`,
    `Maps Pin: ${mapUrl}`,
    ...(order.instructions ? [`Note: ${order.instructions}`] : []),
  ];

  return lines.join('\n');
}

export function buildWhatsAppDeepLink(phone: string | undefined, message: string): string {
  const digits = normalizeWhatsAppDigits(phone);
  const encoded = encodeURIComponent(message);
  if (!digits) {
    return `https://wa.me/?text=${encoded}`;
  }
  return `https://wa.me/${digits}?text=${encoded}`;
}
