import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import http from 'http';
import nodemailer from 'nodemailer';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  DEFAULT_ADDRESSES,
  MERCHANT_UPI_ID,
  RESTAURANTS,
} from './src/constants/restaurants.ts';
import type {
  AuthUser,
  CartItem,
  DeliveryZone,
  IntegrationReadiness,
  LocationSettings,
  MenuItem,
  OrderRecord,
  OrderStage,
  PaymentStatus,
  PricingSettings,
  Restaurant,
  RiderApprovalStatus,
  RiderProfile,
  SavedAddress,
  TableBooking,
  VegType,
} from './src/types.ts';
import {
  DEFAULT_DELIVERY_RADIUS_KM,
  DEFAULT_DELIVERY_ZONE,
  checkDeliveryServiceability,
  isValidCoordinate,
} from './src/utils/location.ts';
import {
  MERCHANT_WHATSAPP_PHONE,
  formatOrderWhatsAppMessage,
  normalizeWhatsAppDigits,
} from './src/utils/whatsapp.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const DATA_DIR = path.resolve(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'zovi-store.json');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

function sanitizeImageUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.length > 500 || /[\r\n\0]/.test(trimmed)) return undefined;
  if (trimmed.startsWith('/')) {
    if (trimmed.includes('..')) return undefined;
    if (
      trimmed.startsWith('/uploads/') ||
      trimmed.startsWith('/src/assets/images/') ||
      trimmed.startsWith('/assets/')
    ) {
      return trimmed;
    }
    return undefined;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function detectImageExt(buf: Buffer): 'jpg' | 'png' | 'webp' | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

const CUSTOMER_COOKIE = 'zovi_session';
const PARTNER_COOKIE = 'zovi_partner_session';
const ADMIN_COOKIE = 'zovi_admin_session';

const OTP_TTL_MS = 5 * 60 * 1000;
const RESEND_COOLDOWN_MS = 30 * 1000;
const MAX_OTP_ATTEMPTS = 5;
const MAX_PIN_ATTEMPTS = 5;

type AuthRole = 'customer' | 'partner' | 'admin';

interface OtpEntry {
  salt: string;
  hashHex: string;
  expiresAt: number;
  lastSentAt: number;
  attempts: number;
  requestCount: number;
  windowStart: number;
}

interface SecretHash {
  salt: string;
  hashHex: string;
}

interface StoredRiderRecord extends RiderProfile {
  passwordSalt?: string;
  passwordHashHex?: string;
  pinSalt?: string;
  pinHashHex?: string;
  pinAttempts?: number;
  issuedPinPlainForAdmin?: string;
}

interface PersistedState {
  restaurants: Restaurant[];
  grocerySeeded?: boolean;
  orders: OrderRecord[];
  bookings: TableBooking[];
  customers: AuthUser[];
  riders: StoredRiderRecord[];
  claimedAdminCredential: SecretHash | null;
  adminCredentialOverridesEnv?: boolean;
  locationSettings?: LocationSettings;
  pricingSettings?: PricingSettings;
  riderBase30Migrated?: boolean;
  merchantUpiId?: string;
}

const DEFAULT_PRICING_SETTINGS: PricingSettings = {
  deliveryFee: 35,
  freeDeliveryThreshold: 499,
  platformFee: 6,
  otherFee: 0,
  otherFeeLabel: 'Packaging & Handling',
  riderBasePayout: 30,
};

const otpStore = new Map<string, OtpEntry>();
const customerByPhone = new Map<string, AuthUser>();
const riderByEmail = new Map<string, StoredRiderRecord>();
const riderById = new Map<string, StoredRiderRecord>();
let restaurantStore: Restaurant[] = RESTAURANTS.map((r) => ({
  ...r,
  isOpen: true,
  menu: r.menu.map((m) => ({ ...m })),
}));
let orderStore: OrderRecord[] = [];
let bookingStore: TableBooking[] = [];
let claimedAdminCredential: SecretHash | null = null;
let adminCredentialOverridesEnv = false;
let merchantUpiId = MERCHANT_UPI_ID;
let riderBase30Migrated = false;
let pricingSettings: PricingSettings = { ...DEFAULT_PRICING_SETTINGS };
let locationSettings: LocationSettings = {
  enforced: true,
  zones: [{ ...DEFAULT_DELIVERY_ZONE, updatedAt: Date.now() }],
};

// Sliding-window rate limiter store for multi-customer protection
const rateLimitBuckets = new Map<string, { count: number; resetAt: number }>();

function createRateLimiter(bucketName: string, maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${bucketName}:${ip}`;
    const now = Date.now();
    const bucket = rateLimitBuckets.get(key);

    if (!bucket || now > bucket.resetAt) {
      rateLimitBuckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }

    bucket.count += 1;
    if (bucket.count > maxRequests) {
      const waitSec = Math.ceil((bucket.resetAt - now) / 1000);
      res.setHeader('Retry-After', String(waitSec));
      res.status(429).json({
        ok: false,
        error: `Too many requests. Please try again in ${waitSec}s.`,
      });
      return;
    }
    next();
  };
}

// Periodically prune expired rate-limit & OTP entries to keep memory lean under load
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of rateLimitBuckets.entries()) {
    if (now > v.resetAt) rateLimitBuckets.delete(k);
  }
  for (const [k, v] of otpStore.entries()) {
    if (now > v.expiresAt) otpStore.delete(k);
  }
}, 5 * 60 * 1000).unref();

// Debounced atomic persistence (write temp file -> rename)
let saveTimer: ReturnType<typeof setTimeout> | null = null;
function schedulePersist(): void {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const snapshot: PersistedState = {
        restaurants: restaurantStore,
        grocerySeeded: true,
        orders: orderStore.slice(0, 500),
        bookings: bookingStore.slice(0, 300),
        customers: Array.from(customerByPhone.values()),
        riders: Array.from(riderByEmail.values()),
        claimedAdminCredential,
        adminCredentialOverridesEnv,
        locationSettings,
        pricingSettings,
        riderBase30Migrated,
        merchantUpiId,
      };
      const tmpPath = `${DATA_FILE}.${process.pid}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(snapshot), 'utf8');
      fs.renameSync(tmpPath, DATA_FILE);
    } catch (err) {
      console.error('Persist error:', err);
    }
  }, 250);
}

function indexRider(record: StoredRiderRecord): void {
  const normalizedEmail = record.email.toLowerCase();
  record.email = normalizedEmail;
  riderByEmail.set(normalizedEmail, record);
  riderById.set(record.id, record);
}

function toPublicRider(record: StoredRiderRecord): RiderProfile {
  return {
    id: record.id,
    email: record.email,
    phone: record.phone,
    name: record.name,
    vehicleNumber: record.vehicleNumber,
    vehicleType: record.vehicleType,
    isOnline: record.isOnline,
    isApproved: record.isApproved,
    approvalStatus: record.approvalStatus,
    pinVerified: record.pinVerified,
    hasIssuedPin: !!record.pinHashHex,
    totalEarnings: record.totalEarnings,
    completedDeliveries: record.completedDeliveries,
    createdAt: record.createdAt,
  };
}

function toAdminRider(record: StoredRiderRecord): RiderProfile {
  return {
    ...toPublicRider(record),
    adminIssuedPin: record.issuedPinPlainForAdmin,
  };
}

function seedOperationalData() {
  const seededRiders: StoredRiderRecord[] = [
    {
      id: 'rdr_ramesh',
      email: 'ramesh.rider@gmail.com',
      phone: '9845011223',
      name: 'Ramesh Kumar',
      vehicleNumber: 'KA 01 MJ 4821',
      vehicleType: 'Bike',
      isOnline: true,
      isApproved: true,
      approvalStatus: 'approved',
      pinVerified: true,
      totalEarnings: 1420,
      completedDeliveries: 24,
      createdAt: Date.now() - 10 * 24 * 60 * 60 * 1000,
    },
    {
      id: 'rdr_arjun',
      email: 'arjun.rider@gmail.com',
      phone: '9886022334',
      name: 'Arjun Nair',
      vehicleNumber: 'KA 05 EQ 7710',
      vehicleType: 'EV',
      isOnline: true,
      isApproved: true,
      approvalStatus: 'approved',
      pinVerified: true,
      totalEarnings: 980,
      completedDeliveries: 16,
      createdAt: Date.now() - 6 * 24 * 60 * 60 * 1000,
    },
    {
      id: 'rdr_sandeep',
      email: 'sandeep.rider@gmail.com',
      phone: '9740033445',
      name: 'Sandeep Verma',
      vehicleNumber: 'KA 03 HK 9024',
      vehicleType: 'Scooter',
      isOnline: false,
      isApproved: true,
      approvalStatus: 'approved',
      pinVerified: true,
      totalEarnings: 640,
      completedDeliveries: 11,
      createdAt: Date.now() - 3 * 24 * 60 * 60 * 1000,
    },
    {
      id: 'rdr_rohan_pending',
      email: 'rohan.rider@gmail.com',
      phone: '9611223344',
      name: 'Rohan Desai',
      vehicleNumber: 'KA 04 ZV 5521',
      vehicleType: 'Bike',
      isOnline: false,
      isApproved: false,
      approvalStatus: 'pending',
      pinVerified: false,
      totalEarnings: 0,
      completedDeliveries: 0,
      createdAt: Date.now() - 25 * 60 * 1000,
    },
  ];
  seededRiders.forEach(indexRider);

  const sampleCustomer: AuthUser = {
    id: 'usr_seed_1',
    phone: '9900112233',
    name: 'Priya Sharma',
    email: 'priya.sharma@gmail.com',
    createdAt: Date.now() - 5 * 24 * 60 * 60 * 1000,
  };
  customerByPhone.set(sampleCustomer.phone, sampleCustomer);

  const rest1 = restaurantStore[0];
  const rest2 = restaurantStore[2];
  const rest3 = restaurantStore[4];

  if (rest1 && rest1.menu[1]) {
    orderStore.push({
      id: 'ZOV10042',
      customerId: sampleCustomer.id,
      customerName: sampleCustomer.name,
      customerPhone: sampleCustomer.phone,
      restaurantId: rest1.id,
      restaurantName: rest1.name,
      restaurantArea: rest1.area,
      restaurantImage: rest1.image,
      items: [
        {
          cartKey: `${rest1.menu[1].id}::Regular (Serves 1)`,
          menuItem: rest1.menu[1],
          restaurantId: rest1.id,
          restaurantName: rest1.name,
          quantity: 1,
          selectedOptionLabels: ['Regular (Serves 1)'],
          unitPrice: rest1.menu[1].price,
        },
      ],
      subtotal: 389,
      deliveryFee: 35,
      platformFee: 6,
      discount: 0,
      tip: 0,
      total: 430,
      riderPayout: 30,
      paymentMethod: 'UPI',
      merchantUpiId: MERCHANT_UPI_ID,
      address: DEFAULT_ADDRESSES[0],
      instructions: 'Call on arrival at main gate',
      promoCode: 'ZOVI100',
      createdAt: Date.now() - 8 * 60 * 1000,
      estimatedMins: rest1.deliveryMins,
      stage: 'preparing',
      riderId: '',
      riderName: 'Unassigned',
      riderPhone: '',
    });
  }

  if (rest2 && rest2.menu[0]) {
    orderStore.push({
      id: 'ZOV10041',
      customerId: sampleCustomer.id,
      customerName: 'Karthik Rao',
      customerPhone: '9844556677',
      restaurantId: rest2.id,
      restaurantName: rest2.name,
      restaurantArea: rest2.area,
      restaurantImage: rest2.image,
      items: [
        {
          cartKey: `${rest2.menu[0].id}::10" Classic Personal`,
          menuItem: rest2.menu[0],
          restaurantId: rest2.id,
          restaurantName: rest2.name,
          quantity: 1,
          selectedOptionLabels: ['10" Classic Personal'],
          unitPrice: rest2.menu[0].price,
        },
      ],
      subtotal: 399,
      deliveryFee: 0,
      platformFee: 6,
      discount: 0,
      tip: 30,
      total: 435,
      riderPayout: 65,
      paymentMethod: 'Card',
      address: DEFAULT_ADDRESSES[1],
      instructions: 'Extra chili flakes & oregano',
      createdAt: Date.now() - 18 * 60 * 1000,
      estimatedMins: rest2.deliveryMins,
      stage: 'on_the_way',
      riderId: 'rdr_ramesh',
      riderName: 'Ramesh Kumar',
      riderPhone: '9845011223',
    });
  }

  if (rest3 && rest3.menu[0]) {
    orderStore.push({
      id: 'ZOV10039',
      customerId: sampleCustomer.id,
      customerName: sampleCustomer.name,
      customerPhone: sampleCustomer.phone,
      restaurantId: rest3.id,
      restaurantName: rest3.name,
      restaurantArea: rest3.area,
      restaurantImage: rest3.image,
      items: [
        {
          cartKey: `${rest3.menu[0].id}::`,
          menuItem: rest3.menu[0],
          restaurantId: rest3.id,
          restaurantName: rest3.name,
          quantity: 2,
          selectedOptionLabels: [],
          unitPrice: rest3.menu[0].price,
        },
      ],
      subtotal: 298,
      deliveryFee: 35,
      platformFee: 6,
      discount: 0,
      tip: 0,
      total: 339,
      riderPayout: 30,
      paymentMethod: 'UPI',
      merchantUpiId: MERCHANT_UPI_ID,
      address: DEFAULT_ADDRESSES[0],
      instructions: 'Extra coconut chutney please',
      promoCode: 'TRYNEW',
      createdAt: Date.now() - 95 * 60 * 1000,
      deliveredAt: Date.now() - 72 * 60 * 1000,
      estimatedMins: rest3.deliveryMins,
      stage: 'delivered',
      riderId: 'rdr_arjun',
      riderName: 'Arjun Nair',
      riderPhone: '9886022334',
    });
  }

  bookingStore.push({
    id: 'TBL401',
    customerId: sampleCustomer.id,
    customerName: sampleCustomer.name,
    customerPhone: sampleCustomer.phone,
    restaurantId: rest1.id,
    restaurantName: rest1.name,
    area: rest1.area,
    guests: 4,
    dateLabel: 'Today',
    timeSlot: '8:30 PM',
    discountLabel: rest1.diningDiscount || '20% OFF on Total Bill',
    createdAt: Date.now() - 3 * 60 * 60 * 1000,
  });
}

function hydrateState() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (Array.isArray(parsed.restaurants)) {
        restaurantStore = parsed.restaurants;
        if (!parsed.grocerySeeded) {
          for (const seedStore of RESTAURANTS) {
            if (
              seedStore.storeType === 'grocery' &&
              !restaurantStore.some((r) => r.id === seedStore.id)
            ) {
              restaurantStore.push(structuredClone(seedStore));
            }
          }
        }
      }
      if (Array.isArray(parsed.orders)) {
        orderStore = parsed.orders.map((o) => ({
          ...o,
          // Ensure zero COD in legacy hydrated records and default legacy paymentStatus to verified
          paymentMethod: o.paymentMethod === 'Card' ? 'Card' : 'UPI',
          paymentStatus:
            o.paymentStatus === 'pending_verification' ||
            o.paymentStatus === 'verified' ||
            o.paymentStatus === 'rejected'
              ? o.paymentStatus
              : 'verified',
        }));
      }
      if (Array.isArray(parsed.bookings)) bookingStore = parsed.bookings;
      if (Array.isArray(parsed.customers)) {
        parsed.customers.forEach((c) => customerByPhone.set(c.phone, c));
      }
      if (Array.isArray(parsed.riders)) {
        parsed.riders.forEach((r) => {
          if (r && r.email) indexRider(r);
        });
      }
      if (parsed.claimedAdminCredential?.salt && parsed.claimedAdminCredential?.hashHex) {
        claimedAdminCredential = parsed.claimedAdminCredential;
        adminCredentialOverridesEnv = !!parsed.adminCredentialOverridesEnv;
      }
      if (parsed.locationSettings && Array.isArray(parsed.locationSettings.zones)) {
        const validZones = parsed.locationSettings.zones.filter(
          (z) =>
            z &&
            typeof z.id === 'string' &&
            typeof z.name === 'string' &&
            isValidCoordinate(z.lat, z.lng) &&
            typeof z.radiusKm === 'number' &&
            z.radiusKm >= 1 &&
            z.radiusKm <= 100
        );
        locationSettings = {
          enforced: parsed.locationSettings.enforced !== false,
          zones:
            validZones.length > 0
              ? validZones
              : [{ ...DEFAULT_DELIVERY_ZONE, updatedAt: Date.now() }],
        };
      }
      if (typeof parsed.merchantUpiId === 'string') {
        const cleanUpi = normalizeUpiId(parsed.merchantUpiId);
        if (cleanUpi) merchantUpiId = cleanUpi;
      }
      if (parsed.pricingSettings && typeof parsed.pricingSettings === 'object') {
        const ps = parsed.pricingSettings;
        pricingSettings = {
          deliveryFee:
            Number.isFinite(Number(ps.deliveryFee)) && Number(ps.deliveryFee) >= 0
              ? Math.min(500, Math.floor(Number(ps.deliveryFee)))
              : DEFAULT_PRICING_SETTINGS.deliveryFee,
          freeDeliveryThreshold:
            Number.isFinite(Number(ps.freeDeliveryThreshold)) && Number(ps.freeDeliveryThreshold) >= 0
              ? Math.min(5000, Math.floor(Number(ps.freeDeliveryThreshold)))
              : DEFAULT_PRICING_SETTINGS.freeDeliveryThreshold,
          platformFee:
            Number.isFinite(Number(ps.platformFee)) && Number(ps.platformFee) >= 0
              ? Math.min(200, Math.floor(Number(ps.platformFee)))
              : DEFAULT_PRICING_SETTINGS.platformFee,
          otherFee:
            Number.isFinite(Number(ps.otherFee)) && Number(ps.otherFee) >= 0
              ? Math.min(500, Math.floor(Number(ps.otherFee)))
              : DEFAULT_PRICING_SETTINGS.otherFee,
          otherFeeLabel:
            typeof ps.otherFeeLabel === 'string' && ps.otherFeeLabel.trim()
              ? ps.otherFeeLabel.trim().slice(0, 40)
              : DEFAULT_PRICING_SETTINGS.otherFeeLabel,
          riderBasePayout:
            Number.isFinite(Number(ps.riderBasePayout)) && Number(ps.riderBasePayout) >= 0
              ? Math.min(1000, Math.floor(Number(ps.riderBasePayout)))
              : DEFAULT_PRICING_SETTINGS.riderBasePayout,
        };
      }
      riderBase30Migrated = !!parsed.riderBase30Migrated;
      if (!riderBase30Migrated) {
        let changed = false;
        const deltaByRider = new Map<string, number>();
        orderStore = orderStore.map((o) => {
          if (o.riderPayout === 55) {
            changed = true;
            if (o.stage === 'delivered' && o.riderId) {
              deltaByRider.set(o.riderId, (deltaByRider.get(o.riderId) || 0) + 25);
            }
            return { ...o, riderPayout: 30 };
          }
          return o;
        });
        for (const [riderId, delta] of deltaByRider.entries()) {
          const r = riderById.get(riderId);
          if (r) {
            r.totalEarnings = Math.max(0, r.totalEarnings - delta);
            indexRider(r);
            changed = true;
          }
        }
        for (const r of riderById.values()) {
          if (r.totalEarnings === 55) {
            r.totalEarnings = 30;
            indexRider(r);
            changed = true;
          }
        }
        riderBase30Migrated = true;
        if (changed) schedulePersist();
      }
      if (riderById.size === 0) {
        seedOperationalData();
        schedulePersist();
      }
      return;
    }
  } catch (err) {
    console.warn('Could not load saved state, reseeding:', err);
  }
  riderBase30Migrated = true;
  seedOperationalData();
  schedulePersist();
}

hydrateState();

function normalizePhone(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const digits = input.replace(/\D/g, '');
  const trimmed = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
  return /^[6-9]\d{9}$/.test(trimmed) ? trimmed : null;
}

function normalizeGmail(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const email = input.trim().toLowerCase();
  if (!/^[a-z0-9._%+-]+@gmail\.com$/.test(email)) return null;
  return email;
}

function normalizeUpiId(input: unknown): string | undefined {
  if (typeof input !== 'string') return undefined;
  const cleaned = input.trim().toLowerCase();
  if (!/^[a-z0-9._-]{2,64}@[a-z0-9]{2,32}$/.test(cleaned)) return undefined;
  return cleaned;
}

function cleanEnvSecret(value: string | undefined): string {
  return (value || '').trim().replace(/^["']+|["']+$/g, '').trim();
}

let smsFallbackActive = false;

function getSmsProvider(): 'msg91' | 'twilio' | 'preview' {
  if (cleanEnvSecret(process.env.MSG91_AUTH_KEY) && cleanEnvSecret(process.env.MSG91_TEMPLATE_ID)) {
    return 'msg91';
  }
  if (
    cleanEnvSecret(process.env.TWILIO_ACCOUNT_SID) &&
    cleanEnvSecret(process.env.TWILIO_AUTH_TOKEN) &&
    cleanEnvSecret(process.env.TWILIO_FROM_NUMBER)
  ) {
    return 'twilio';
  }
  return 'preview';
}

function isSmtpConfigured(): boolean {
  return !!(cleanEnvSecret(process.env.SMTP_USER) && cleanEnvSecret(process.env.SMTP_PASS));
}

function isWhatsAppCloudConfigured(): boolean {
  return !!(
    cleanEnvSecret(process.env.WHATSAPP_CLOUD_TOKEN) &&
    cleanEnvSecret(process.env.WHATSAPP_PHONE_NUMBER_ID)
  );
}

function getIntegrationReadiness(): IntegrationReadiness {
  const configured = getSmsProvider();
  return {
    adminPasscodeConfigured: !!process.env.ADMIN_PASSCODE?.trim() || !!claimedAdminCredential,
    smsProvider: smsFallbackActive ? 'preview' : configured,
    smtpConfigured: isSmtpConfigured(),
    whatsappConfigured: isWhatsAppCloudConfigured(),
    deliveryZoneActive: locationSettings.enforced && locationSettings.zones.some((z) => z.active),
    merchantUpiId,
  };
}

async function sendSmsOtp(
  phone: string,
  otp: string
): Promise<{ sent: boolean; provider: 'msg91' | 'twilio' | 'preview'; error?: string }> {
  const provider = getSmsProvider();
  if (provider === 'msg91') {
    const authKey = cleanEnvSecret(process.env.MSG91_AUTH_KEY);
    const templateId = cleanEnvSecret(process.env.MSG91_TEMPLATE_ID);

    try {
      // 1) Try MSG91 OTP API (/api/v5/otp)
      const url = new URL('https://control.msg91.com/api/v5/otp');
      url.searchParams.set('template_id', templateId);
      url.searchParams.set('mobile', `91${phone}`);
      url.searchParams.set('otp', otp);
      url.searchParams.set('otp_expiry', '5');
      const res = await fetch(url.toString(), {
        method: 'POST',
        headers: {
          authkey: authKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ OTP: otp }),
        signal: AbortSignal.timeout(8000),
      });
      const rawText = await res.text();
      let parsed: { type?: string; message?: string } = {};
      try {
        parsed = JSON.parse(rawText) as { type?: string; message?: string };
      } catch {
        // Non-JSON response body
      }
      if (res.ok && parsed.type !== 'error') {
        smsFallbackActive = false;
        return { sent: true, provider: 'msg91' };
      }

      const otpApiMsg = (parsed.message || `HTTP ${res.status}`).slice(0, 140);
      const isTemplateError = /template|flow/i.test(otpApiMsg);

      // 2) Fallback: If user created a Flow/SMS template instead of an OTP template, try /api/v5/flow/
      if (isTemplateError) {
        const flowRes = await fetch('https://control.msg91.com/api/v5/flow/', {
          method: 'POST',
          headers: {
            authkey: authKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            template_id: templateId,
            short_url: '0',
            recipients: [
              {
                mobiles: `91${phone}`,
                OTP: otp,
                otp,
                var1: otp,
                var: otp,
              },
            ],
          }),
          signal: AbortSignal.timeout(8000),
        });
        const flowText = await flowRes.text();
        let flowParsed: { type?: string; message?: string } = {};
        try {
          flowParsed = JSON.parse(flowText) as { type?: string; message?: string };
        } catch {
          // Non-JSON response body
        }
        if (flowRes.ok && flowParsed.type !== 'error') {
          smsFallbackActive = false;
          return { sent: true, provider: 'msg91' };
        }
        const flowMsg = (flowParsed.message || `HTTP ${flowRes.status}`).slice(0, 140);
        console.warn('[ZOvi SMS] MSG91 template invalid, falling back to In-App Preview OTP:', {
          otpApiMsg,
          flowMsg,
          templateIdLength: templateId.length,
        });
        smsFallbackActive = true;
        return { sent: false, provider: 'preview' };
      }

      console.error('[ZOvi SMS] MSG91 rejected OTP:', res.status, otpApiMsg);
      return {
        sent: false,
        provider: 'msg91',
        error: `MSG91 rejected OTP (${otpApiMsg}). Check Auth Key, Template ID & balance.`,
      };
    } catch {
      return { sent: false, provider: 'msg91', error: 'Could not reach MSG91 SMS gateway.' };
    }
  }

  if (provider === 'twilio') {
    try {
      const sid = process.env.TWILIO_ACCOUNT_SID!.trim();
      const token = process.env.TWILIO_AUTH_TOKEN!.trim();
      const from = process.env.TWILIO_FROM_NUMBER!.trim();
      const auth = Buffer.from(`${sid}:${token}`).toString('base64');
      const body = new URLSearchParams({
        To: `+91${phone}`,
        From: from,
        Body: `Your ZOvi Food Delivery verification OTP is ${otp}. Valid for 5 minutes.`,
      });
      const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body,
        signal: AbortSignal.timeout(8000),
      });
      const rawText = await res.text();
      let parsed: { message?: string; code?: number } = {};
      try {
        parsed = JSON.parse(rawText) as { message?: string; code?: number };
      } catch {
        // Non-JSON response body
      }
      if (!res.ok) {
        const msg = (parsed.message || `HTTP ${res.status}`).slice(0, 140);
        console.error('[ZOvi SMS] Twilio rejected OTP:', res.status, parsed.code, msg);
        return {
          sent: false,
          provider: 'twilio',
          error: `Twilio SMS failed (${msg}). Check SID, Auth Token, From Number & India SMS settings.`,
        };
      }
      return { sent: true, provider: 'twilio' };
    } catch {
      return { sent: false, provider: 'twilio', error: 'Could not reach Twilio SMS gateway.' };
    }
  }

  return { sent: false, provider: 'preview' };
}

async function sendDutyPinEmail(
  rider: StoredRiderRecord,
  pin: string
): Promise<{ emailSent: boolean; emailMode: 'smtp' | 'mailto'; emailNote?: string }> {
  if (!isSmtpConfigured()) {
    return {
      emailSent: false,
      emailMode: 'mailto',
      emailNote: 'SMTP not configured yet — use Send PIN to open pre-filled Gmail.',
    };
  }
  try {
    const host = process.env.SMTP_HOST?.trim() || 'smtp.gmail.com';
    const port = Number(process.env.SMTP_PORT || 465);
    const user = process.env.SMTP_USER!.trim();
    const pass = process.env.SMTP_PASS!.trim();
    const from = process.env.SMTP_FROM?.trim() || `ZOvi Food Delivery <${user}>`;

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });

    const safeName = (rider.name || 'Partner').replace(/[<>]/g, '');
    await transporter.sendMail({
      from,
      to: rider.email,
      subject: 'ZOvi Delivery Partner — Your 6-Digit Duty Activation PIN',
      text: `Hello ${safeName},\n\nYour ZOvi Delivery Partner account is approved!\n\nYour 6-digit Duty Activation PIN is: ${pin}\n\nOpen the ZOvi Delivery Partner portal, sign in with your Gmail (${rider.email}), and enter this PIN to go On Duty.\n\nSupport: zovifooddelivery99@gmail.com`,
      html: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
        <h2 style="color:#E23744;margin:0 0 8px;">ZOvi Food Delivery</h2>
        <p style="color:#1C1C1C;font-size:15px;">Hello <strong>${safeName}</strong>,</p>
        <p style="color:#475569;font-size:14px;">Your Delivery Partner account is <strong>approved</strong>. Enter the 6-digit Duty Activation PIN below after signing in with <strong>${rider.email}</strong> to go On Duty:</p>
        <div style="margin:20px 0;padding:16px;background:#f8fafc;border-radius:10px;text-align:center;font-size:28px;font-weight:800;letter-spacing:8px;color:#0F172A;font-family:monospace;">${pin}</div>
        <p style="color:#64748b;font-size:12px;">Need help? Email <a href="mailto:zovifooddelivery99@gmail.com" style="color:#E23744;">zovifooddelivery99@gmail.com</a>.</p>
      </div>`,
    });

    return { emailSent: true, emailMode: 'smtp', emailNote: `Duty PIN emailed to ${rider.email}` };
  } catch {
    return {
      emailSent: false,
      emailMode: 'mailto',
      emailNote: 'SMTP email failed — check SMTP_USER/SMTP_PASS App Password or send manually.',
    };
  }
}

async function sendOrderWhatsAppNotification(
  order: OrderRecord,
  trigger: 'placed' | 'rider_assigned' | 'on_the_way'
): Promise<{ sent: boolean; mode: 'cloud_api' | 'deep_link' }> {
  const token = cleanEnvSecret(process.env.WHATSAPP_CLOUD_TOKEN);
  const phoneNumberId = cleanEnvSecret(process.env.WHATSAPP_PHONE_NUMBER_ID);
  if (!token || !phoneNumberId) {
    return { sent: false, mode: 'deep_link' };
  }

  const headerNote =
    trigger === 'rider_assigned'
      ? 'Rider Assigned Update!'
      : trigger === 'on_the_way'
        ? 'Your ZOvi Order is On the Way!'
        : 'Order Received on ZOvi!';

  const body = `${headerNote}\n\n${formatOrderWhatsAppMessage(order)}`;
  const recipients = new Set<string>();
  const customerDigits = normalizeWhatsAppDigits(order.customerPhone);
  const merchantDigits = normalizeWhatsAppDigits(
    process.env.WHATSAPP_MERCHANT_PHONE || MERCHANT_WHATSAPP_PHONE
  );
  if (customerDigits) recipients.add(customerDigits);
  if (trigger === 'placed' && merchantDigits) recipients.add(merchantDigits);

  let anySent = false;
  for (const to of recipients) {
    try {
      const res = await fetch(`https://graph.facebook.com/v21.0/${phoneNumberId}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to,
          type: 'text',
          text: { preview_url: false, body },
        }),
        signal: AbortSignal.timeout(7000),
      });
      if (res.ok) anySent = true;
    } catch {
      // Non-blocking fallback to in-app wa.me links
    }
  }

  return { sent: anySent, mode: 'cloud_api' };
}

function normalizeUtr(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const cleaned = input.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (cleaned.length < 8 || cleaned.length > 22) return null;
  return cleaned;
}

function hashSecret(value: string): SecretHash {
  const salt = crypto.randomBytes(16).toString('hex');
  const hashHex = crypto.scryptSync(value, salt, 64).toString('hex');
  return { salt, hashHex };
}

function verifySecret(value: string, salt: string, hashHex: string): boolean {
  const derived = crypto.scryptSync(value, salt, 64);
  const stored = Buffer.from(hashHex, 'hex');
  return derived.length === stored.length && crypto.timingSafeEqual(derived, stored);
}

function hashOtp(otp: string, salt: string): string {
  return crypto.createHash('sha256').update(`${salt}:${otp}`).digest('hex');
}

function signSessionToken(uid: string, subject: string, role: AuthRole): string {
  const payload = {
    uid,
    sub: subject,
    role,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sigB64 = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${sigB64}`;
}

function verifySessionToken(
  token: string,
  expectedRole: AuthRole
): { uid: string; sub: string; role: AuthRole } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');

  const a = Buffer.from(sigB64, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const decoded = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      uid?: string;
      sub?: string;
      phone?: string;
      role?: AuthRole;
      exp?: number;
    };
    const role = decoded.role || 'customer';
    const sub = decoded.sub || decoded.phone || '';
    if (!decoded.uid || !sub || !decoded.exp || Date.now() > decoded.exp || role !== expectedRole) {
      return null;
    }
    return { uid: decoded.uid, sub, role };
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      out[k] = decodeURIComponent(v);
    }
  }
  return out;
}

function setRoleCookie(res: Response, name: string, token: string): void {
  const cookieValue = `${name}=${encodeURIComponent(token)}; Path=/; Max-Age=604800; HttpOnly; Secure; SameSite=None; Partitioned`;
  res.setHeader('Set-Cookie', cookieValue);
}

function clearRoleCookie(res: Response, name: string): void {
  const cookieValue = `${name}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`;
  res.setHeader('Set-Cookie', cookieValue);
}

function extractToken(req: Request, cookieName: string): string | undefined {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies[cookieName];
}

function verifyRequestOrigin(req: Request, res: Response, next: NextFunction): void {
  const xRequestedWith = req.headers['x-requested-with'];
  if (xRequestedWith === 'ZOvi-App') {
    next();
    return;
  }
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
  if (origin && host) {
    try {
      if (new URL(origin).host === host) {
        next();
        return;
      }
    } catch {
      // Invalid origin URL
    }
  }
  res.status(403).json({ ok: false, error: 'Invalid request origin' });
}

function getAuthenticatedCustomer(req: Request): AuthUser | null {
  const token = extractToken(req, CUSTOMER_COOKIE);
  if (!token) return null;
  const verified = verifySessionToken(token, 'customer');
  if (!verified) return null;
  const existing = customerByPhone.get(verified.sub);
  if (existing) return existing;
  const restored: AuthUser = {
    id: verified.uid,
    phone: verified.sub,
    name: '',
    email: '',
    createdAt: Date.now(),
  };
  customerByPhone.set(verified.sub, restored);
  schedulePersist();
  return restored;
}

function getAuthenticatedPartner(req: Request): StoredRiderRecord | null {
  const token = extractToken(req, PARTNER_COOKIE);
  if (!token) return null;
  const verified = verifySessionToken(token, 'partner');
  if (!verified) return null;
  return riderByEmail.get(verified.sub.toLowerCase()) || riderById.get(verified.uid) || null;
}

function isAdminAuthenticated(req: Request): boolean {
  const token = extractToken(req, ADMIN_COOKIE);
  if (!token) return false;
  return verifySessionToken(token, 'admin') !== null;
}

function issueDutyPinForRider(rider: StoredRiderRecord): string {
  const pin = crypto.randomInt(100000, 1000000).toString();
  const hashed = hashSecret(pin);
  rider.pinSalt = hashed.salt;
  rider.pinHashHex = hashed.hashHex;
  rider.pinAttempts = 0;
  rider.pinVerified = false;
  rider.isOnline = false;
  rider.isApproved = true;
  rider.approvalStatus = 'approved';
  rider.issuedPinPlainForAdmin = pin;
  indexRider(rider);
  schedulePersist();
  return pin;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Strong security headers (iframe-safe — no X-Frame-Options)
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(self)');
    next();
  });

  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
  app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d', dotfiles: 'ignore' }));

  // Admin image upload accepts base64 photo up to 3 MB JSON payload (keeps rest of API capped at 64kb)
  app.post(
    '/api/admin/upload-image',
    express.json({ limit: '3mb' }),
    verifyRequestOrigin,
    (req: Request, res: Response) => {
      if (!isAdminAuthenticated(req)) {
        res.status(401).json({ ok: false, error: 'Admin login required.' });
        return;
      }
      const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl.trim() : '';
      const match = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
      if (!match) {
        res.status(400).json({ ok: false, error: 'Please upload a valid JPG, PNG, or WebP image.' });
        return;
      }
      const buffer = Buffer.from(match[2], 'base64');
      if (buffer.length === 0 || buffer.length > 2 * 1024 * 1024) {
        res.status(400).json({ ok: false, error: 'Image must be smaller than 2 MB.' });
        return;
      }
      const ext = detectImageExt(buffer);
      if (!ext) {
        res.status(400).json({ ok: false, error: 'Invalid image file content.' });
        return;
      }
      const filename = `img_${Date.now()}_${crypto.randomBytes(5).toString('hex')}.${ext}`;
      const targetPath = path.join(UPLOADS_DIR, filename);
      try {
        fs.writeFileSync(targetPath, buffer);
        res.status(201).json({ ok: true, url: `/uploads/${filename}` });
      } catch {
        res.status(500).json({ ok: false, error: 'Could not save uploaded image.' });
      }
    }
  );

  app.use(express.json({ limit: '64kb' }));

  const globalApiLimiter = createRateLimiter('api', 300, 60 * 1000);
  const authLimiter = createRateLimiter('auth', 30, 5 * 60 * 1000);
  const pinLimiter = createRateLimiter('pin', 20, 10 * 60 * 1000);
  const orderLimiter = createRateLimiter('order', 40, 5 * 60 * 1000);

  app.use('/api', globalApiLimiter);

  // Health Check for load balancers / uptime monitoring
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      service: 'zovi-3-portal',
      uptimeSec: Math.round(process.uptime()),
      smsProvider: getSmsProvider(),
      stats: {
        restaurants: restaurantStore.length,
        activeOrders: orderStore.filter((o) => o.stage !== 'delivered').length,
        customers: customerByPhone.size,
        riders: riderById.size,
      },
    });
  });

  // ==========================================================
  // PUBLIC CATALOG
  // ==========================================================
  app.get('/api/catalog', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json({
      ok: true,
      merchantUpiId,
      locationSettings,
      pricingSettings,
      restaurants: restaurantStore,
    });
  });

  app.post('/api/location/check', (req: Request, res: Response) => {
    const lat = Number(req.body?.lat);
    const lng = Number(req.body?.lng);
    const result = checkDeliveryServiceability(lat, lng, locationSettings);
    res.json({ ok: true, ...result, enforced: locationSettings.enforced });
  });

  // ==========================================================
  // 1. CUSTOMER AUTH & ORDER ROUTES (MULTI-CUSTOMER READY)
  // ==========================================================
  app.post('/api/auth/request-otp', authLimiter, verifyRequestOrigin, async (req: Request, res: Response) => {
    const phone = normalizePhone(req.body?.phone);
    if (!phone) {
      res.status(400).json({ ok: false, error: 'Please enter a valid 10-digit Indian mobile number.' });
      return;
    }

    const otpKey = `customer:${phone}`;
    const now = Date.now();
    const prev = otpStore.get(otpKey);

    if (prev && now - prev.lastSentAt < RESEND_COOLDOWN_MS) {
      const waitSec = Math.ceil((RESEND_COOLDOWN_MS - (now - prev.lastSentAt)) / 1000);
      res.status(429).json({
        ok: false,
        error: `Please wait ${waitSec}s before requesting a new OTP.`,
        retryAfterSec: waitSec,
      });
      return;
    }

    const withinWindow = prev && now - prev.windowStart < 15 * 60 * 1000;
    const nextCount = withinWindow ? prev.requestCount + 1 : 1;
    if (nextCount > 6) {
      res.status(429).json({
        ok: false,
        error: 'Too many OTP requests. Please try again in a few minutes.',
      });
      return;
    }

    const otp = crypto.randomInt(100000, 1000000).toString();
    const salt = crypto.randomBytes(16).toString('hex');
    otpStore.set(otpKey, {
      salt,
      hashHex: hashOtp(otp, salt),
      expiresAt: now + OTP_TTL_MS,
      lastSentAt: now,
      attempts: 0,
      requestCount: nextCount,
      windowStart: withinWindow ? prev.windowStart : now,
    });

    const smsResult = await sendSmsOtp(phone, otp);
    if (smsResult.provider !== 'preview' && !smsResult.sent) {
      otpStore.delete(otpKey);
      res.status(502).json({
        ok: false,
        smsProvider: smsResult.provider,
        error: smsResult.error || 'Could not send SMS OTP. Please try again.',
      });
      return;
    }

    res.json({
      ok: true,
      phone,
      expiresInSec: OTP_TTL_MS / 1000,
      resendCooldownSec: RESEND_COOLDOWN_MS / 1000,
      deliveryMode: smsResult.provider === 'preview' ? 'preview' : 'sms',
      smsProvider: smsResult.provider,
      ...(smsResult.provider === 'preview' ? { previewOtp: otp } : {}),
    });
  });

  app.post('/api/auth/verify-otp', authLimiter, verifyRequestOrigin, (req: Request, res: Response) => {
    const phone = normalizePhone(req.body?.phone);
    const rawOtp = typeof req.body?.otp === 'string' ? req.body.otp.trim() : '';
    if (!phone || !/^\d{6}$/.test(rawOtp)) {
      res.status(400).json({ ok: false, error: 'Enter a valid mobile number and 6-digit OTP.' });
      return;
    }

    const otpKey = `customer:${phone}`;
    const entry = otpStore.get(otpKey);
    if (!entry) {
      res.status(400).json({ ok: false, error: 'No active OTP found. Please request a new code.' });
      return;
    }
    if (Date.now() > entry.expiresAt) {
      otpStore.delete(otpKey);
      res.status(400).json({ ok: false, error: 'OTP expired. Please request a new code.' });
      return;
    }

    const candidateHash = hashOtp(rawOtp, entry.salt);
    const a = Buffer.from(candidateHash, 'hex');
    const b = Buffer.from(entry.hashHex, 'hex');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      entry.attempts += 1;
      if (entry.attempts >= MAX_OTP_ATTEMPTS) {
        otpStore.delete(otpKey);
        res.status(429).json({ ok: false, error: 'Maximum attempts reached. Request a fresh OTP.' });
        return;
      }
      res.status(401).json({
        ok: false,
        error: `Incorrect OTP. ${MAX_OTP_ATTEMPTS - entry.attempts} attempts remaining.`,
      });
      return;
    }

    otpStore.delete(otpKey);

    let user = customerByPhone.get(phone);
    let isNewUser = false;
    if (!user) {
      isNewUser = true;
      user = {
        id: `usr_${crypto.randomBytes(6).toString('hex')}`,
        phone,
        name: '',
        email: '',
        createdAt: Date.now(),
      };
      customerByPhone.set(phone, user);
      schedulePersist();
    }

    const token = signSessionToken(user.id, user.phone, 'customer');
    setRoleCookie(res, CUSTOMER_COOKIE, token);
    res.json({ ok: true, user, isNewUser: isNewUser || !user.name, token });
  });

  app.get('/api/auth/me', (req: Request, res: Response) => {
    const user = getAuthenticatedCustomer(req);
    res.json({ ok: true, authenticated: !!user, user });
  });

  app.post('/api/auth/profile', verifyRequestOrigin, (req: Request, res: Response) => {
    const user = getAuthenticatedCustomer(req);
    if (!user) {
      res.status(401).json({ ok: false, error: 'Authentication required' });
      return;
    }
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    if (name.length < 2 || name.length > 60) {
      res.status(400).json({ ok: false, error: 'Name must be between 2 and 60 characters.' });
      return;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ ok: false, error: 'Please enter a valid email address.' });
      return;
    }
    const updated: AuthUser = { ...user, name, email };
    customerByPhone.set(user.phone, updated);
    schedulePersist();
    res.json({ ok: true, user: updated });
  });

  app.post('/api/auth/logout', verifyRequestOrigin, (_req: Request, res: Response) => {
    clearRoleCookie(res, CUSTOMER_COOKIE);
    res.json({ ok: true });
  });

  app.get('/api/orders/mine', (req: Request, res: Response) => {
    const user = getAuthenticatedCustomer(req);
    if (!user) {
      res.status(401).json({ ok: false, error: 'Please log in to view orders.' });
      return;
    }
    const myOrders = orderStore.filter(
      (o) => o.customerId === user.id || o.customerPhone === user.phone
    );
    res.json({ ok: true, orders: myOrders });
  });

  app.post('/api/orders', orderLimiter, verifyRequestOrigin, async (req: Request, res: Response) => {
    const user = getAuthenticatedCustomer(req);
    if (!user) {
      res.status(401).json({ ok: false, error: 'Please verify OTP to place your order.' });
      return;
    }

    // COD strictly removed — only UPI (8050006069@upi) or Card accepted
    const rawMethod = req.body?.paymentMethod;
    if (rawMethod !== 'UPI' && rawMethod !== 'Card') {
      res.status(400).json({
        ok: false,
        error: 'Cash on Delivery is unavailable. Please pay online via UPI or Card.',
      });
      return;
    }

    // Require valid UTR / UPI reference for UPI orders so Admin verifies payment before dispatch
    const normalizedUtr = normalizeUtr(req.body?.utrNumber);
    const customerUpiId = normalizeUpiId(req.body?.customerUpiId);
    if (rawMethod === 'UPI' && !normalizedUtr) {
      res.status(400).json({
        ok: false,
        error: `Please enter the 8–22 digit UPI Transaction / UTR Reference Number after paying ${merchantUpiId}.`,
      });
      return;
    }

    const rawItems = Array.isArray(req.body?.items) ? (req.body.items as CartItem[]) : [];
    if (rawItems.length === 0) {
      res.status(400).json({ ok: false, error: 'Cart is empty.' });
      return;
    }

    const restaurantId = typeof rawItems[0]?.restaurantId === 'string' ? rawItems[0].restaurantId : '';
    const restaurant = restaurantStore.find((r) => r.id === restaurantId);
    if (!restaurant) {
      res.status(404).json({ ok: false, error: 'Selected restaurant not found.' });
      return;
    }
    if (restaurant.isOpen === false) {
      res.status(400).json({ ok: false, error: `${restaurant.name} is currently paused for orders.` });
      return;
    }

    // Authoritative server-side price validation
    const validatedItems: CartItem[] = [];
    let subtotal = 0;

    for (const raw of rawItems.slice(0, 30)) {
      const menuId = raw?.menuItem?.id;
      const menuItem = restaurant.menu.find((m) => m.id === menuId);
      const qty = Math.max(1, Math.min(20, Math.floor(Number(raw?.quantity || 0))));
      if (!menuItem || !qty) continue;

      let unitPrice = menuItem.price;
      const selectedLabels = Array.isArray(raw?.selectedOptionLabels)
        ? raw.selectedOptionLabels.filter((l): l is string => typeof l === 'string').slice(0, 10)
        : [];

      if (menuItem.customizations && selectedLabels.length > 0) {
        for (const group of menuItem.customizations) {
          for (const opt of group.options) {
            if (selectedLabels.includes(opt.label)) {
              unitPrice += opt.priceDelta;
            }
          }
        }
      }

      subtotal += unitPrice * qty;
      validatedItems.push({
        cartKey: `${menuItem.id}::${selectedLabels.join('|')}`,
        menuItem,
        restaurantId: restaurant.id,
        restaurantName: restaurant.name,
        quantity: qty,
        selectedOptionLabels: selectedLabels,
        unitPrice,
      });
    }

    if (validatedItems.length === 0) {
      res.status(400).json({ ok: false, error: 'No valid menu items in cart.' });
      return;
    }

    const deliveryFee =
      pricingSettings.freeDeliveryThreshold > 0 && subtotal >= pricingSettings.freeDeliveryThreshold
        ? 0
        : pricingSettings.deliveryFee;
    const platformFee = pricingSettings.platformFee;
    const otherFee = pricingSettings.otherFee;
    const otherFeeLabel = pricingSettings.otherFeeLabel;
    const rawTip = Number(req.body?.tip || 0);
    const tip = [0, 20, 30, 50].includes(rawTip) ? rawTip : 0;
    const discount = 0;

    const total = Math.max(0, subtotal + deliveryFee + platformFee + otherFee + tip);
    const rawAddr = req.body?.address as Partial<SavedAddress> | undefined;
    const addrLat =
      rawAddr?.lat !== undefined && rawAddr?.lat !== null ? Number(rawAddr.lat) : undefined;
    const addrLng =
      rawAddr?.lng !== undefined && rawAddr?.lng !== null ? Number(rawAddr.lng) : undefined;

    // Server-side authoritative delivery radius enforcement (default 8 km)
    const serviceCheck = checkDeliveryServiceability(addrLat, addrLng, locationSettings);
    if (!serviceCheck.serviceable) {
      res.status(400).json({
        ok: false,
        error:
          serviceCheck.reason ||
          'Delivery is unavailable at this location. Please pick an address within our delivery radius.',
        distanceKm: serviceCheck.distanceKm,
        maxRadiusKm: serviceCheck.nearestZone?.radiusKm ?? DEFAULT_DELIVERY_RADIUS_KM,
      });
      return;
    }

    const address: SavedAddress = {
      id: typeof rawAddr?.id === 'string' ? rawAddr.id : 'addr-custom',
      label: rawAddr?.label === 'Work' || rawAddr?.label === 'Other' ? rawAddr.label : 'Home',
      line1:
        typeof rawAddr?.line1 === 'string' && rawAddr.line1.trim()
          ? rawAddr.line1.trim().slice(0, 220)
          : DEFAULT_ADDRESSES[0].line1,
      landmark:
        typeof rawAddr?.landmark === 'string' && rawAddr.landmark.trim()
          ? rawAddr.landmark.trim().slice(0, 120)
          : 'Bengaluru',
      ...(isValidCoordinate(addrLat, addrLng) ? { lat: addrLat, lng: addrLng } : {}),
    };

    const instructions =
      typeof req.body?.instructions === 'string' ? req.body.instructions.trim().slice(0, 200) : '';

    const orderId = `ZOV${crypto.randomInt(10000, 99999)}`;
    const newOrder: OrderRecord = {
      id: orderId,
      customerId: user.id,
      customerName: user.name || 'ZOvi Customer',
      customerPhone: user.phone,
      restaurantId: restaurant.id,
      restaurantName: restaurant.name,
      restaurantArea: restaurant.area,
      restaurantImage: restaurant.image,
      items: validatedItems,
      subtotal,
      deliveryFee,
      platformFee,
      ...(otherFee > 0 ? { otherFee, otherFeeLabel } : {}),
      discount,
      tip,
      total,
      riderPayout: pricingSettings.riderBasePayout + tip,
      paymentMethod: rawMethod,
      merchantUpiId: rawMethod === 'UPI' ? merchantUpiId : undefined,
      ...(rawMethod === 'UPI' && customerUpiId ? { customerUpiId } : {}),
      paymentStatus: 'pending_verification',
      utrNumber: normalizedUtr || (rawMethod === 'Card' ? 'CARD-PENDING' : undefined),
      address,
      instructions,
      createdAt: Date.now(),
      estimatedMins: restaurant.deliveryMins,
      stage: 'confirmed',
      riderId: '',
      riderName: 'Awaiting payment verification',
      riderPhone: '',
    };

    orderStore.unshift(newOrder);
    schedulePersist();
    const waStatus = await sendOrderWhatsAppNotification(newOrder, 'placed');
    res.status(201).json({ ok: true, order: newOrder, whatsappAutoSent: waStatus.sent });
  });

  app.get('/api/bookings/mine', (req: Request, res: Response) => {
    const user = getAuthenticatedCustomer(req);
    if (!user) {
      res.status(401).json({ ok: false, error: 'Authentication required' });
      return;
    }
    const mine = bookingStore.filter(
      (b) => b.customerId === user.id || b.customerPhone === user.phone
    );
    res.json({ ok: true, bookings: mine });
  });

  app.post('/api/bookings', orderLimiter, verifyRequestOrigin, (req: Request, res: Response) => {
    const user = getAuthenticatedCustomer(req);
    if (!user) {
      res.status(401).json({ ok: false, error: 'Please log in to book a table.' });
      return;
    }
    const restaurantId = typeof req.body?.restaurantId === 'string' ? req.body.restaurantId : '';
    const restaurant = restaurantStore.find((r) => r.id === restaurantId);
    if (!restaurant) {
      res.status(404).json({ ok: false, error: 'Restaurant not found.' });
      return;
    }

    const guests = Math.max(1, Math.min(16, Math.floor(Number(req.body?.guests || 2))));
    const dateLabel = req.body?.dateLabel === 'Tomorrow' ? 'Tomorrow' : 'Today';
    const timeSlot =
      typeof req.body?.timeSlot === 'string' && req.body.timeSlot.trim()
        ? req.body.timeSlot.trim().slice(0, 20)
        : '7:30 PM';

    const booking: TableBooking = {
      id: `TBL${crypto.randomInt(100, 999)}`,
      customerId: user.id,
      customerName: user.name || 'ZOvi Guest',
      customerPhone: user.phone,
      restaurantId: restaurant.id,
      restaurantName: restaurant.name,
      area: restaurant.area,
      guests,
      dateLabel,
      timeSlot,
      discountLabel: restaurant.diningDiscount || '15% OFF on Dining Bill',
      createdAt: Date.now(),
    };
    bookingStore.unshift(booking);
    schedulePersist();
    res.status(201).json({ ok: true, booking });
  });

  // ==========================================================
  // 2. DELIVERY PARTNER — GMAIL + PASSWORD + ADMIN APPROVAL PIN
  // ==========================================================
  app.post('/api/partner/auth/register', authLimiter, verifyRequestOrigin, (req: Request, res: Response) => {
    const email = normalizeGmail(req.body?.email);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const phone = normalizePhone(req.body?.phone);
    const vehicleNumber =
      typeof req.body?.vehicleNumber === 'string'
        ? req.body.vehicleNumber.trim().toUpperCase().slice(0, 20)
        : '';
    const vehicleType =
      req.body?.vehicleType === 'Scooter' || req.body?.vehicleType === 'EV'
        ? req.body.vehicleType
        : 'Bike';

    if (!email) {
      res.status(400).json({ ok: false, error: 'Please enter a valid @gmail.com email address.' });
      return;
    }
    if (password.length < 6 || password.length > 64) {
      res.status(400).json({ ok: false, error: 'Password must be between 6 and 64 characters.' });
      return;
    }
    if (name.length < 2 || name.length > 60) {
      res.status(400).json({ ok: false, error: 'Enter your full name (2–60 characters).' });
      return;
    }
    if (!phone) {
      res.status(400).json({ ok: false, error: 'Enter a valid 10-digit Indian mobile number.' });
      return;
    }
    if (riderByEmail.has(email)) {
      res.status(409).json({ ok: false, error: 'This Gmail is already registered. Please log in.' });
      return;
    }

    const pwHash = hashSecret(password);
    const rider: StoredRiderRecord = {
      id: `rdr_${crypto.randomBytes(6).toString('hex')}`,
      email,
      phone,
      name,
      vehicleNumber: vehicleNumber || 'KA 01 ZV 0000',
      vehicleType,
      isOnline: false,
      isApproved: false,
      approvalStatus: 'pending',
      pinVerified: false,
      passwordSalt: pwHash.salt,
      passwordHashHex: pwHash.hashHex,
      totalEarnings: 0,
      completedDeliveries: 0,
      createdAt: Date.now(),
    };
    indexRider(rider);
    schedulePersist();

    const token = signSessionToken(rider.id, rider.email, 'partner');
    setRoleCookie(res, PARTNER_COOKIE, token);
    res.status(201).json({ ok: true, rider: toPublicRider(rider), token });
  });

  app.post('/api/partner/auth/login', authLimiter, verifyRequestOrigin, (req: Request, res: Response) => {
    const email = normalizeGmail(req.body?.email);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!email || !password) {
      res.status(400).json({ ok: false, error: 'Enter your Gmail address and password.' });
      return;
    }

    const rider = riderByEmail.get(email);
    if (!rider || !rider.passwordSalt || !rider.passwordHashHex) {
      res.status(401).json({
        ok: false,
        error: 'Account not found or password not set yet. Please register first.',
      });
      return;
    }

    if (!verifySecret(password, rider.passwordSalt, rider.passwordHashHex)) {
      res.status(401).json({ ok: false, error: 'Incorrect password. Please try again.' });
      return;
    }

    const token = signSessionToken(rider.id, rider.email, 'partner');
    setRoleCookie(res, PARTNER_COOKIE, token);
    res.json({ ok: true, rider: toPublicRider(rider), token });
  });

  app.get('/api/partner/me', (req: Request, res: Response) => {
    const rider = getAuthenticatedPartner(req);
    res.json({ ok: true, authenticated: !!rider, rider: rider ? toPublicRider(rider) : null });
  });

  app.post('/api/partner/verify-pin', pinLimiter, verifyRequestOrigin, (req: Request, res: Response) => {
    const rider = getAuthenticatedPartner(req);
    if (!rider) {
      res.status(401).json({ ok: false, error: 'Partner login required.' });
      return;
    }
    if (rider.approvalStatus !== 'approved') {
      res.status(403).json({
        ok: false,
        error: 'Your account is waiting for Admin approval before PIN activation.',
      });
      return;
    }
    if (!rider.pinSalt || !rider.pinHashHex) {
      res.status(400).json({
        ok: false,
        error: 'No activation PIN issued yet. Please contact Admin to issue your Duty PIN.',
      });
      return;
    }

    const rawPin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
    if (!/^\d{6}$/.test(rawPin)) {
      res.status(400).json({ ok: false, error: 'Enter the 6-digit Duty PIN sent by Admin.' });
      return;
    }

    const attempts = rider.pinAttempts || 0;
    if (attempts >= MAX_PIN_ATTEMPTS) {
      res.status(429).json({
        ok: false,
        error: 'Too many wrong PIN attempts. Ask Admin to generate a new PIN.',
      });
      return;
    }

    if (!verifySecret(rawPin, rider.pinSalt, rider.pinHashHex)) {
      rider.pinAttempts = attempts + 1;
      indexRider(rider);
      schedulePersist();
      const left = Math.max(0, MAX_PIN_ATTEMPTS - rider.pinAttempts);
      res.status(401).json({
        ok: false,
        error:
          left === 0
            ? 'PIN locked after 5 failed attempts. Ask Admin for a new PIN.'
            : `Incorrect Duty PIN. ${left} attempts remaining.`,
      });
      return;
    }

    // Verified! Unlock rider and switch automatically ON DUTY
    rider.pinVerified = true;
    rider.pinAttempts = 0;
    rider.isOnline = true;
    indexRider(rider);
    schedulePersist();

    res.json({ ok: true, rider: toPublicRider(rider) });
  });

  app.post('/api/partner/toggle-duty', verifyRequestOrigin, (req: Request, res: Response) => {
    const rider = getAuthenticatedPartner(req);
    if (!rider) {
      res.status(401).json({ ok: false, error: 'Authentication required' });
      return;
    }
    if (rider.approvalStatus !== 'approved') {
      res.status(403).json({ ok: false, error: 'Admin approval is required to go On Duty.' });
      return;
    }
    if (!rider.pinVerified) {
      res.status(403).json({ ok: false, error: 'Enter your Admin Duty PIN to go On Duty.' });
      return;
    }
    const nextOnline = typeof req.body?.isOnline === 'boolean' ? req.body.isOnline : !rider.isOnline;
    rider.isOnline = nextOnline;
    indexRider(rider);
    schedulePersist();
    res.json({ ok: true, rider: toPublicRider(rider) });
  });

  app.post('/api/partner/auth/logout', verifyRequestOrigin, (_req: Request, res: Response) => {
    clearRoleCookie(res, PARTNER_COOKIE);
    res.json({ ok: true });
  });

  app.get('/api/partner/orders', (req: Request, res: Response) => {
    const rider = getAuthenticatedPartner(req);
    if (!rider) {
      res.status(401).json({ ok: false, error: 'Authentication required' });
      return;
    }
    if (rider.approvalStatus !== 'approved' || !rider.pinVerified) {
      res.json({
        ok: true,
        rider: toPublicRider(rider),
        available: [],
        active: [],
        completed: [],
      });
      return;
    }
    const available = orderStore.filter(
      (o) =>
        o.stage !== 'delivered' &&
        (!o.riderId || o.riderId === '') &&
        (o.paymentStatus === 'verified' || !o.paymentStatus)
    );
    const active = orderStore.filter(
      (o) => o.stage !== 'delivered' && o.riderId === rider.id
    );
    const completed = orderStore.filter(
      (o) => o.stage === 'delivered' && o.riderId === rider.id
    );
    res.json({
      ok: true,
      rider: toPublicRider(rider),
      riderBasePayout: pricingSettings.riderBasePayout,
      available,
      active,
      completed,
    });
  });

  app.post('/api/partner/orders/:id/accept', verifyRequestOrigin, (req: Request, res: Response) => {
    const rider = getAuthenticatedPartner(req);
    if (!rider) {
      res.status(401).json({ ok: false, error: 'Authentication required' });
      return;
    }
    if (rider.approvalStatus !== 'approved' || !rider.pinVerified || !rider.isOnline) {
      res.status(403).json({
        ok: false,
        error: 'Verify your Duty PIN and stay On Duty to accept orders.',
      });
      return;
    }
    const order = orderStore.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ ok: false, error: 'Order not found.' });
      return;
    }
    if (order.paymentStatus && order.paymentStatus !== 'verified') {
      res.status(403).json({ ok: false, error: 'Payment not yet verified by Admin.' });
      return;
    }
    if (order.stage === 'delivered') {
      res.status(400).json({ ok: false, error: 'Order already delivered.' });
      return;
    }
    if (order.riderId && order.riderId !== rider.id) {
      res.status(409).json({ ok: false, error: 'Order already accepted by another partner.' });
      return;
    }

    order.riderId = rider.id;
    order.riderName = rider.name || 'ZOvi Partner';
    order.riderPhone = rider.phone;
    if (order.stage === 'confirmed') order.stage = 'preparing';
    schedulePersist();
    void sendOrderWhatsAppNotification(order, 'rider_assigned');
    res.json({ ok: true, order });
  });

  app.post('/api/partner/orders/:id/stage', verifyRequestOrigin, (req: Request, res: Response) => {
    const rider = getAuthenticatedPartner(req);
    if (!rider) {
      res.status(401).json({ ok: false, error: 'Authentication required' });
      return;
    }
    const order = orderStore.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ ok: false, error: 'Order not found.' });
      return;
    }
    if (order.riderId !== rider.id) {
      res.status(403).json({ ok: false, error: 'You are not assigned to this order.' });
      return;
    }

    const nextStage = req.body?.stage as OrderStage;
    if (!['preparing', 'on_the_way', 'delivered'].includes(nextStage)) {
      res.status(400).json({ ok: false, error: 'Invalid delivery stage.' });
      return;
    }

    const wasDelivered = order.stage === 'delivered';
    order.stage = nextStage;
    if (nextStage === 'delivered' && !wasDelivered) {
      order.deliveredAt = Date.now();
      const payout = order.riderPayout ?? pricingSettings.riderBasePayout + order.tip;
      rider.completedDeliveries += 1;
      rider.totalEarnings += payout;
      indexRider(rider);
    }
    schedulePersist();
    res.json({ ok: true, order, rider: toPublicRider(rider) });
  });

  // ==========================================================
  // 3. ADMIN AUTH & MANAGEMENT ROUTES (PASSCODE UNCHANGED + RIDER PIN APPROVAL)
  // ==========================================================
  function resolveAdminRecoveryContact(
    rawInput: unknown
  ): { kind: 'phone' | 'email'; value: string; otpKey: string } | null {
    if (typeof rawInput !== 'string') return null;
    const trimmed = rawInput.trim();
    if (!trimmed) return null;

    const allowedPhones = new Set<string>();
    const envPhone = normalizePhone(process.env.ADMIN_RECOVERY_PHONE);
    if (envPhone) allowedPhones.add(envPhone);
    const merchantPrefix = merchantUpiId.split('@')[0];
    const merchantPhone = normalizePhone(merchantPrefix);
    if (merchantPhone) allowedPhones.add(merchantPhone);
    const defaultMerchantPhone = normalizePhone(MERCHANT_UPI_ID.split('@')[0]);
    if (defaultMerchantPhone) allowedPhones.add(defaultMerchantPhone);

    const asPhone = normalizePhone(trimmed);
    if (asPhone && allowedPhones.has(asPhone)) {
      return { kind: 'phone', value: asPhone, otpKey: `admin-reset:phone:${asPhone}` };
    }

    const allowedEmails = new Set<string>(['zovifooddelivery99@gmail.com', 'veereshvn7@gmail.com']);
    const envEmail = process.env.ADMIN_RECOVERY_EMAIL?.trim().toLowerCase();
    if (envEmail) allowedEmails.add(envEmail);
    const smtpUser = process.env.SMTP_USER?.trim().toLowerCase();
    if (smtpUser) allowedEmails.add(smtpUser);

    const asEmail = trimmed.toLowerCase();
    if (allowedEmails.has(asEmail)) {
      return { kind: 'email', value: asEmail, otpKey: `admin-reset:email:${asEmail}` };
    }
    return null;
  }

  async function sendAdminResetEmail(email: string, otp: string): Promise<boolean> {
    if (!isSmtpConfigured()) return false;
    try {
      const host = process.env.SMTP_HOST?.trim() || 'smtp.gmail.com';
      const port = Number(process.env.SMTP_PORT || 465);
      const user = process.env.SMTP_USER!.trim();
      const pass = process.env.SMTP_PASS!.trim();
      const from = process.env.SMTP_FROM?.trim() || `ZOvi Food Delivery <${user}>`;
      const transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
      });
      await transporter.sendMail({
        from,
        to: email,
        subject: 'ZOvi Admin — Your Passcode Reset OTP',
        text: `Your ZOvi Admin PIN reset OTP is: ${otp}. It expires in 5 minutes.`,
        html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
          <h2 style="color:#E23744;margin:0 0 8px;">ZOvi Admin Security</h2>
          <p style="color:#475569;font-size:14px;">Use this 6-digit OTP to reset your Admin Passcode:</p>
          <div style="margin:18px 0;padding:14px;background:#f8fafc;border-radius:10px;text-align:center;font-size:28px;font-weight:800;letter-spacing:8px;color:#0F172A;font-family:monospace;">${otp}</div>
          <p style="color:#64748b;font-size:12px;">Valid for 5 minutes. Ignore if you did not request this.</p>
        </div>`,
      });
      return true;
    } catch {
      return false;
    }
  }

  app.get('/api/admin/status', (req: Request, res: Response) => {
    const envPasscodeSet = !!(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
    const needsSetup = !envPasscodeSet && !claimedAdminCredential;
    res.json({
      ok: true,
      authenticated: isAdminAuthenticated(req),
      needsSetup,
      envManaged: envPasscodeSet && !adminCredentialOverridesEnv,
    });
  });

  app.post('/api/admin/setup', authLimiter, verifyRequestOrigin, (req: Request, res: Response) => {
    const envPasscodeSet = !!(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
    if (envPasscodeSet || claimedAdminCredential) {
      res.status(409).json({ ok: false, error: 'Admin passcode is already configured.' });
      return;
    }
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 6 || passcode.length > 64) {
      res.status(400).json({ ok: false, error: 'Choose an admin passcode between 6 and 64 characters.' });
      return;
    }
    claimedAdminCredential = hashSecret(passcode);
    adminCredentialOverridesEnv = false;
    schedulePersist();
    const token = signSessionToken('admin_root', 'admin', 'admin');
    setRoleCookie(res, ADMIN_COOKIE, token);
    res.json({ ok: true, token });
  });

  app.post('/api/admin/login', authLimiter, verifyRequestOrigin, (req: Request, res: Response) => {
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (!passcode) {
      res.status(400).json({ ok: false, error: 'Enter your admin passcode.' });
      return;
    }

    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    let valid = false;
    if (claimedAdminCredential && (adminCredentialOverridesEnv || !envPasscode)) {
      valid = verifySecret(passcode, claimedAdminCredential.salt, claimedAdminCredential.hashHex);
    } else if (envPasscode) {
      const a = Buffer.from(passcode, 'utf8');
      const b = Buffer.from(envPasscode, 'utf8');
      valid = a.length === b.length && crypto.timingSafeEqual(a, b);
    } else if (claimedAdminCredential) {
      valid = verifySecret(passcode, claimedAdminCredential.salt, claimedAdminCredential.hashHex);
    } else {
      res.status(400).json({ ok: false, error: 'Admin passcode not set up yet.' });
      return;
    }

    if (!valid) {
      res.status(401).json({ ok: false, error: 'Incorrect admin passcode. Use Forgot PIN to reset.' });
      return;
    }

    const token = signSessionToken('admin_root', 'admin', 'admin');
    setRoleCookie(res, ADMIN_COOKIE, token);
    res.json({ ok: true, token });
  });

  app.post('/api/admin/forgot-pin/request', authLimiter, verifyRequestOrigin, async (req: Request, res: Response) => {
    const resolved = resolveAdminRecoveryContact(req.body?.contact);
    if (!resolved) {
      res.status(403).json({
        ok: false,
        error: 'Enter the registered owner mobile number or owner email to reset Admin PIN.',
      });
      return;
    }

    const now = Date.now();
    const prev = otpStore.get(resolved.otpKey);
    if (prev && now - prev.lastSentAt < RESEND_COOLDOWN_MS) {
      const waitSec = Math.ceil((RESEND_COOLDOWN_MS - (now - prev.lastSentAt)) / 1000);
      res.status(429).json({
        ok: false,
        error: `Please wait ${waitSec}s before requesting another OTP.`,
        retryAfterSec: waitSec,
      });
      return;
    }

    const withinWindow = prev && now - prev.windowStart < 15 * 60 * 1000;
    const nextCount = withinWindow ? prev.requestCount + 1 : 1;
    if (nextCount > 6) {
      res.status(429).json({ ok: false, error: 'Too many OTP requests. Try again in a few minutes.' });
      return;
    }

    const otp = crypto.randomInt(100000, 1000000).toString();
    const salt = crypto.randomBytes(16).toString('hex');
    otpStore.set(resolved.otpKey, {
      salt,
      hashHex: hashOtp(otp, salt),
      expiresAt: now + OTP_TTL_MS,
      lastSentAt: now,
      attempts: 0,
      requestCount: nextCount,
      windowStart: withinWindow ? prev.windowStart : now,
    });

    if (resolved.kind === 'phone') {
      const smsResult = await sendSmsOtp(resolved.value, otp);
      if (smsResult.provider !== 'preview' && !smsResult.sent) {
        otpStore.delete(resolved.otpKey);
        res.status(502).json({
          ok: false,
          error: smsResult.error || 'Could not send reset OTP SMS. Please try again.',
        });
        return;
      }
      res.json({
        ok: true,
        kind: 'phone',
        deliveryMode: smsResult.provider === 'preview' ? 'preview' : 'sms',
        ...(smsResult.provider === 'preview' ? { previewOtp: otp } : {}),
      });
      return;
    }

    const emailed = await sendAdminResetEmail(resolved.value, otp);
    res.json({
      ok: true,
      kind: 'email',
      deliveryMode: emailed ? 'email' : 'preview',
      ...(!emailed ? { previewOtp: otp } : {}),
    });
  });

  app.post('/api/admin/forgot-pin/reset', authLimiter, verifyRequestOrigin, (req: Request, res: Response) => {
    const resolved = resolveAdminRecoveryContact(req.body?.contact);
    const rawOtp = typeof req.body?.otp === 'string' ? req.body.otp.trim() : '';
    const newPasscode = typeof req.body?.newPasscode === 'string' ? req.body.newPasscode.trim() : '';

    if (!resolved) {
      res.status(403).json({ ok: false, error: 'Invalid owner recovery contact.' });
      return;
    }
    if (!/^\d{6}$/.test(rawOtp)) {
      res.status(400).json({ ok: false, error: 'Enter the 6-digit recovery OTP.' });
      return;
    }
    if (newPasscode.length < 6 || newPasscode.length > 64) {
      res.status(400).json({ ok: false, error: 'New Admin PIN / Passcode must be 6 to 64 characters.' });
      return;
    }

    const entry = otpStore.get(resolved.otpKey);
    if (!entry) {
      res.status(400).json({ ok: false, error: 'No active reset OTP. Request a new code first.' });
      return;
    }
    if (Date.now() > entry.expiresAt) {
      otpStore.delete(resolved.otpKey);
      res.status(400).json({ ok: false, error: 'Reset OTP expired. Request a new code.' });
      return;
    }

    const candidateHash = hashOtp(rawOtp, entry.salt);
    const a = Buffer.from(candidateHash, 'hex');
    const b = Buffer.from(entry.hashHex, 'hex');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      entry.attempts += 1;
      if (entry.attempts >= MAX_OTP_ATTEMPTS) {
        otpStore.delete(resolved.otpKey);
        res.status(429).json({ ok: false, error: 'Maximum OTP attempts reached. Request a new code.' });
        return;
      }
      res.status(401).json({
        ok: false,
        error: `Incorrect OTP. ${MAX_OTP_ATTEMPTS - entry.attempts} attempts left.`,
      });
      return;
    }

    otpStore.delete(resolved.otpKey);
    claimedAdminCredential = hashSecret(newPasscode);
    adminCredentialOverridesEnv = true;
    schedulePersist();

    const token = signSessionToken('admin_root', 'admin', 'admin');
    setRoleCookie(res, ADMIN_COOKIE, token);
    res.json({ ok: true, token });
  });

  app.post('/api/admin/change-passcode', verifyRequestOrigin, (req: Request, res: Response) => {
    if (!isAdminAuthenticated(req)) {
      res.status(401).json({ ok: false, error: 'Admin login required.' });
      return;
    }
    const newPasscode = typeof req.body?.newPasscode === 'string' ? req.body.newPasscode.trim() : '';
    if (newPasscode.length < 6 || newPasscode.length > 64) {
      res.status(400).json({ ok: false, error: 'New Admin PIN / Passcode must be 6 to 64 characters.' });
      return;
    }
    claimedAdminCredential = hashSecret(newPasscode);
    adminCredentialOverridesEnv = true;
    schedulePersist();
    res.json({ ok: true });
  });

  app.post('/api/admin/logout', verifyRequestOrigin, (_req: Request, res: Response) => {
    clearRoleCookie(res, ADMIN_COOKIE);
    res.json({ ok: true });
  });

  app.get('/api/admin/overview', (req: Request, res: Response) => {
    if (!isAdminAuthenticated(req)) {
      res.status(401).json({ ok: false, error: 'Admin login required.' });
      return;
    }
    const allRiders = Array.from(riderById.values()).sort((a, b) => b.createdAt - a.createdAt);
    const customers = Array.from(customerByPhone.values());
    const totalRevenue = orderStore.reduce((sum, o) => sum + o.total, 0);
    const activeOrders = orderStore.filter((o) => o.stage !== 'delivered').length;
    const deliveredOrders = orderStore.filter((o) => o.stage === 'delivered').length;

    res.json({
      ok: true,
      metrics: {
        totalRevenue,
        activeOrders,
        deliveredOrders,
        totalRestaurants: restaurantStore.length,
        onlineRiders: allRiders.filter((r) => r.isOnline).length,
        pendingRiders: allRiders.filter((r) => r.approvalStatus === 'pending').length,
        pendingPayments: orderStore.filter((o) => o.paymentStatus === 'pending_verification').length,
        totalCustomers: customers.length,
        totalBookings: bookingStore.length,
      },
      orders: orderStore,
      restaurants: restaurantStore,
      riders: allRiders.map(toAdminRider),
      customers,
      bookings: bookingStore,
      locationSettings,
      pricingSettings,
      integrations: getIntegrationReadiness(),
    });
  });

  app.patch('/api/admin/orders/:id', verifyRequestOrigin, (req: Request, res: Response) => {
    if (!isAdminAuthenticated(req)) {
      res.status(401).json({ ok: false, error: 'Admin login required.' });
      return;
    }
    const order = orderStore.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ ok: false, error: 'Order not found.' });
      return;
    }

    if (
      typeof req.body?.paymentStatus === 'string' &&
      ['pending_verification', 'verified', 'rejected'].includes(req.body.paymentStatus)
    ) {
      const nextPay = req.body.paymentStatus as PaymentStatus;
      order.paymentStatus = nextPay;
      if (nextPay === 'verified') {
        order.paymentVerifiedAt = Date.now();
        if (!order.riderId && order.riderName === 'Awaiting payment verification') {
          order.riderName = 'Assigning partner...';
        }
      } else if (nextPay === 'rejected') {
        order.riderId = '';
        order.riderName = 'Payment rejected';
        order.riderPhone = '';
      }
    }

    if (
      typeof req.body?.stage === 'string' &&
      ['confirmed', 'preparing', 'on_the_way', 'delivered'].includes(req.body.stage)
    ) {
      const nextStage = req.body.stage as OrderStage;
      if (
        order.paymentStatus === 'rejected' &&
        (nextStage === 'on_the_way' || nextStage === 'delivered')
      ) {
        res.status(400).json({ ok: false, error: 'Cannot dispatch an order with rejected payment.' });
        return;
      }
      const wasDelivered = order.stage === 'delivered';
      order.stage = nextStage;
      if (nextStage === 'delivered' && !wasDelivered) {
        order.deliveredAt = Date.now();
        if (order.riderId) {
          const rider = riderById.get(order.riderId);
          if (rider) {
            const payout = order.riderPayout ?? pricingSettings.riderBasePayout + order.tip;
            rider.completedDeliveries += 1;
            rider.totalEarnings += payout;
            indexRider(rider);
          }
        }
      }
    }

    let riderAssignedNow = false;
    if (typeof req.body?.riderId === 'string') {
      if (!req.body.riderId) {
        order.riderId = '';
        order.riderName = 'Unassigned';
        order.riderPhone = '';
      } else {
        if (order.paymentStatus && order.paymentStatus !== 'verified') {
          res.status(400).json({ ok: false, error: 'Verify payment before assigning a rider.' });
          return;
        }
        const rider = riderById.get(req.body.riderId);
        if (rider) {
          riderAssignedNow = order.riderId !== rider.id;
          order.riderId = rider.id;
          order.riderName = rider.name || rider.email;
          order.riderPhone = rider.phone;
        }
      }
    }

    schedulePersist();
    if (riderAssignedNow) {
      void sendOrderWhatsAppNotification(order, 'rider_assigned');
    } else if (req.body?.stage === 'on_the_way') {
      void sendOrderWhatsAppNotification(order, 'on_the_way');
    }
    res.json({ ok: true, order });
  });

  // Approve Rider & Issue 6-digit Duty Activation PIN (+ auto-email when SMTP is configured)
  app.post('/api/admin/riders/:id/approve', verifyRequestOrigin, async (req: Request, res: Response) => {
    if (!isAdminAuthenticated(req)) {
      res.status(401).json({ ok: false, error: 'Admin login required.' });
      return;
    }
    const rider = riderById.get(req.params.id);
    if (!rider) {
      res.status(404).json({ ok: false, error: 'Rider not found.' });
      return;
    }
    const issuedPin = issueDutyPinForRider(rider);
    const emailResult = await sendDutyPinEmail(rider, issuedPin);
    res.json({ ok: true, issuedPin, ...emailResult, rider: toAdminRider(rider) });
  });

  app.post('/api/admin/riders/:id/regenerate-pin', verifyRequestOrigin, async (req: Request, res: Response) => {
    if (!isAdminAuthenticated(req)) {
      res.status(401).json({ ok: false, error: 'Admin login required.' });
      return;
    }
    const rider = riderById.get(req.params.id);
    if (!rider) {
      res.status(404).json({ ok: false, error: 'Rider not found.' });
      return;
    }
    const issuedPin = issueDutyPinForRider(rider);
    const emailResult = await sendDutyPinEmail(rider, issuedPin);
    res.json({ ok: true, issuedPin, ...emailResult, rider: toAdminRider(rider) });
  });

  app.post('/api/admin/riders/:id/send-pin-email', verifyRequestOrigin, async (req: Request, res: Response) => {
    if (!isAdminAuthenticated(req)) {
      res.status(401).json({ ok: false, error: 'Admin login required.' });
      return;
    }
    const rider = riderById.get(req.params.id);
    if (!rider || !rider.issuedPinPlainForAdmin) {
      res.status(404).json({ ok: false, error: 'No active Duty PIN found for this rider.' });
      return;
    }
    const emailResult = await sendDutyPinEmail(rider, rider.issuedPinPlainForAdmin);
    res.json({ ok: true, ...emailResult });
  });

  app.patch('/api/admin/riders/:id', verifyRequestOrigin, (req: Request, res: Response) => {
    if (!isAdminAuthenticated(req)) {
      res.status(401).json({ ok: false, error: 'Admin login required.' });
      return;
    }
    const rider = riderById.get(req.params.id);
    if (!rider) {
      res.status(404).json({ ok: false, error: 'Rider not found.' });
      return;
    }
    const status = req.body?.approvalStatus as RiderApprovalStatus | undefined;
    if (status === 'suspended' || req.body?.isApproved === false) {
      rider.approvalStatus = 'suspended';
      rider.isApproved = false;
      rider.isOnline = false;
      rider.pinVerified = false;
    } else if (status === 'approved' || req.body?.isApproved === true) {
      issueDutyPinForRider(rider);
    }
    indexRider(rider);
    schedulePersist();
    res.json({ ok: true, rider: toAdminRider(rider) });
  });

  app.post('/api/admin/restaurants', verifyRequestOrigin, (req: Request, res: Response) => {
    if (!isAdminAuthenticated(req)) {
      res.status(401).json({ ok: false, error: 'Admin login required.' });
      return;
    }
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 80) : '';
    const area = typeof req.body?.area === 'string' ? req.body.area.trim().slice(0, 60) : 'Indiranagar';
    const primaryCategory =
      typeof req.body?.primaryCategory === 'string'
        ? req.body.primaryCategory.trim().slice(0, 40)
        : 'North Indian';
    const deliveryMins = Math.max(10, Math.min(90, Math.floor(Number(req.body?.deliveryMins || 25))));
    const priceForOne = Math.max(50, Math.min(5000, Math.floor(Number(req.body?.priceForOne || 250))));
    const pureVeg = !!req.body?.pureVeg;
    const offerHeadline =
      typeof req.body?.offerHeadline === 'string' && req.body.offerHeadline.trim()
        ? req.body.offerHeadline.trim().slice(0, 40)
        : '20% OFF';

    if (name.length < 2) {
      res.status(400).json({ ok: false, error: 'Restaurant name must be at least 2 characters.' });
      return;
    }

    const storeType = req.body?.storeType === 'grocery' ? 'grocery' : 'restaurant';
    const defaultImage =
      storeType === 'grocery'
        ? '/src/assets/images/grocery_hero_1797762480540.jpg'
        : restaurantStore.find((r) => r.image)?.image || '/src/assets/images/dish_hyderabadi_biryani_1796887524973.jpg';

    const id = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32)}-${crypto.randomBytes(2).toString('hex')}`;
    const newRestaurant: Restaurant = {
      id,
      name,
      storeType,
      cuisines:
        storeType === 'grocery'
          ? ['Fresh Vegetables', 'Fresh Fruits', 'Dairy & Bakery', 'Staples & Oil']
          : [primaryCategory, pureVeg ? 'Pure Veg' : 'Local Special'],
      primaryCategory: storeType === 'grocery' ? 'Groceries' : primaryCategory,
      rating: 4.5,
      ratingCountText: 'New',
      deliveryMins,
      distanceKm: 2.0,
      priceForOne,
      area,
      pureVeg,
      offerHeadline,
      offerSubtext: storeType === 'grocery' ? 'Fresh Daily Essentials' : 'Newly launched on ZOvi',
      image: sanitizeImageUrl(req.body?.image) || defaultImage,
      isOpen: true,
      menu: [],
    };
    restaurantStore.unshift(newRestaurant);
    schedulePersist();
    res.status(201).json({ ok: true, restaurant: newRestaurant });
  });

  app.delete('/api/admin/restaurants/:id', verifyRequestOrigin, (req: Request, res: Response) => {
    if (!isAdminAuthenticated(req)) {
      res.status(401).json({ ok: false, error: 'Admin login required.' });
      return;
    }
    const idx = restaurantStore.findIndex((r) => r.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ ok: false, error: 'Restaurant not found.' });
      return;
    }
    const [removed] = restaurantStore.splice(idx, 1);
    schedulePersist();
    res.json({ ok: true, deletedId: removed.id, deletedName: removed.name });
  });

  app.patch('/api/admin/restaurants/:id', verifyRequestOrigin, (req: Request, res: Response) => {
    if (!isAdminAuthenticated(req)) {
      res.status(401).json({ ok: false, error: 'Admin login required.' });
      return;
    }
    const rest = restaurantStore.find((r) => r.id === req.params.id);
    if (!rest) {
      res.status(404).json({ ok: false, error: 'Restaurant not found.' });
      return;
    }
    if (typeof req.body?.isOpen === 'boolean') rest.isOpen = req.body.isOpen;
    if (req.body?.storeType === 'restaurant' || req.body?.storeType === 'grocery') {
      rest.storeType = req.body.storeType;
    }
    if (typeof req.body?.name === 'string' && req.body.name.trim().length >= 2) {
      rest.name = req.body.name.trim().slice(0, 80);
    }
    if (typeof req.body?.area === 'string' && req.body.area.trim().length >= 2) {
      rest.area = req.body.area.trim().slice(0, 60);
    }
    if (typeof req.body?.offerHeadline === 'string' && req.body.offerHeadline.trim()) {
      rest.offerHeadline = req.body.offerHeadline.trim().slice(0, 40);
    }
    if (typeof req.body?.deliveryMins === 'number') {
      rest.deliveryMins = Math.max(10, Math.min(90, Math.floor(req.body.deliveryMins)));
    }
    if (req.body?.priceForOne !== undefined) {
      const pfo = Math.floor(Number(req.body.priceForOne));
      if (Number.isFinite(pfo) && pfo >= 10 && pfo <= 10000) {
        rest.priceForOne = pfo;
      }
    }
    if (req.body?.image !== undefined) {
      const safeUrl = sanitizeImageUrl(req.body.image);
      if (!safeUrl) {
        res.status(400).json({ ok: false, error: 'Please provide a valid image URL or uploaded photo.' });
        return;
      }
      rest.image = safeUrl;
    }
    schedulePersist();
    res.json({ ok: true, restaurant: rest });
  });

  app.post('/api/admin/restaurants/:id/menu', verifyRequestOrigin, (req: Request, res: Response) => {
    if (!isAdminAuthenticated(req)) {
      res.status(401).json({ ok: false, error: 'Admin login required.' });
      return;
    }
    const rest = restaurantStore.find((r) => r.id === req.params.id);
    if (!rest) {
      res.status(404).json({ ok: false, error: 'Restaurant not found.' });
      return;
    }
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 80) : '';
    const description =
      typeof req.body?.description === 'string'
        ? req.body.description.trim().slice(0, 200)
        : 'Freshly prepared to order.';
    const category =
      typeof req.body?.category === 'string' && req.body.category.trim()
        ? req.body.category.trim().slice(0, 40)
        : rest.storeType === 'grocery'
          ? 'Fresh Vegetables'
          : 'Recommended';
    const price = Math.max(1, Math.min(50000, Math.floor(Number(req.body?.price || 199))));
    const mrpRaw = Number(req.body?.mrp);
    const mrp = Number.isFinite(mrpRaw) && mrpRaw > 0 ? Math.min(60000, Math.floor(mrpRaw)) : undefined;
    const unitLabel =
      typeof req.body?.unitLabel === 'string' && req.body.unitLabel.trim()
        ? req.body.unitLabel.trim().slice(0, 24)
        : undefined;
    const vegType: VegType = req.body?.vegType === 'non-veg' ? 'non-veg' : 'veg';
    const image = req.body?.image ? sanitizeImageUrl(req.body.image) : undefined;

    if (name.length < 2) {
      res.status(400).json({ ok: false, error: 'Item name must be at least 2 characters.' });
      return;
    }

    const item: MenuItem = {
      id: `item_${crypto.randomBytes(4).toString('hex')}`,
      restaurantId: rest.id,
      name,
      description,
      price,
      ...(mrp && mrp > price ? { mrp } : {}),
      ...(unitLabel ? { unitLabel } : {}),
      ...(image ? { image } : {}),
      vegType,
      category,
      rating: 4.5,
      ratingCount: 1,
      isBestseller: !!req.body?.isBestseller,
    };
    rest.menu.unshift(item);
    schedulePersist();
    res.status(201).json({ ok: true, item, restaurant: rest });
  });

  app.patch('/api/admin/restaurants/:id/menu/:itemId', verifyRequestOrigin, (req: Request, res: Response) => {
    if (!isAdminAuthenticated(req)) {
      res.status(401).json({ ok: false, error: 'Admin login required.' });
      return;
    }
    const rest = restaurantStore.find((r) => r.id === req.params.id);
    if (!rest) {
      res.status(404).json({ ok: false, error: 'Store not found.' });
      return;
    }
    const item = rest.menu.find((m) => m.id === req.params.itemId);
    if (!item) {
      res.status(404).json({ ok: false, error: 'Item not found.' });
      return;
    }

    if (typeof req.body?.name === 'string' && req.body.name.trim().length >= 2) {
      item.name = req.body.name.trim().slice(0, 80);
    }
    if (typeof req.body?.description === 'string') {
      item.description = req.body.description.trim().slice(0, 200);
    }
    if (typeof req.body?.category === 'string' && req.body.category.trim()) {
      item.category = req.body.category.trim().slice(0, 40);
    }
    if (req.body?.vegType === 'veg' || req.body?.vegType === 'non-veg') {
      item.vegType = req.body.vegType;
    }
    if (req.body?.price !== undefined) {
      const nextPrice = Math.floor(Number(req.body.price));
      if (!Number.isFinite(nextPrice) || nextPrice < 1 || nextPrice > 50000) {
        res.status(400).json({ ok: false, error: 'Price must be between ₹1 and ₹50,000.' });
        return;
      }
      item.price = nextPrice;
    }
    if (req.body?.mrp !== undefined) {
      if (req.body.mrp === '' || req.body.mrp === null || Number(req.body.mrp) === 0) {
        delete item.mrp;
      } else {
        const nextMrp = Math.floor(Number(req.body.mrp));
        if (Number.isFinite(nextMrp) && nextMrp > 0 && nextMrp <= 60000) {
          item.mrp = nextMrp;
        }
      }
    }
    if (req.body?.unitLabel !== undefined) {
      const nextUnit = typeof req.body.unitLabel === 'string' ? req.body.unitLabel.trim().slice(0, 24) : '';
      if (nextUnit) {
        item.unitLabel = nextUnit;
      } else {
        delete item.unitLabel;
      }
    }
    if (req.body?.image !== undefined) {
      const rawImg = typeof req.body.image === 'string' ? req.body.image.trim() : '';
      if (!rawImg) {
        delete item.image;
      } else {
        const safeUrl = sanitizeImageUrl(rawImg);
        if (!safeUrl) {
          res.status(400).json({ ok: false, error: 'Please provide a valid image URL or uploaded photo.' });
          return;
        }
        item.image = safeUrl;
      }
    }

    schedulePersist();
    res.json({ ok: true, item, restaurant: rest });
  });

  app.delete('/api/admin/restaurants/:id/menu/:itemId', verifyRequestOrigin, (req: Request, res: Response) => {
    if (!isAdminAuthenticated(req)) {
      res.status(401).json({ ok: false, error: 'Admin login required.' });
      return;
    }
    const rest = restaurantStore.find((r) => r.id === req.params.id);
    if (!rest) {
      res.status(404).json({ ok: false, error: 'Restaurant not found.' });
      return;
    }
    rest.menu = rest.menu.filter((m) => m.id !== req.params.itemId);
    schedulePersist();
    res.json({ ok: true, restaurant: rest });
  });

  // ==========================================================
  // ADMIN DELIVERY LOCATION CONTROL (RADIUS GEOFENCING)
  // ==========================================================
  app.get('/api/admin/locations', (req: Request, res: Response) => {
    if (!isAdminAuthenticated(req)) {
      res.status(401).json({ ok: false, error: 'Admin login required.' });
      return;
    }
    res.json({ ok: true, locationSettings });
  });

  app.patch('/api/admin/locations/settings', verifyRequestOrigin, (req: Request, res: Response) => {
    if (!isAdminAuthenticated(req)) {
      res.status(401).json({ ok: false, error: 'Admin login required.' });
      return;
    }
    if (typeof req.body?.enforced !== 'boolean') {
      res.status(400).json({ ok: false, error: 'Invalid enforcement flag.' });
      return;
    }
    locationSettings = {
      ...locationSettings,
      enforced: req.body.enforced,
    };
    schedulePersist();
    res.json({ ok: true, locationSettings });
  });

  app.post('/api/admin/locations', verifyRequestOrigin, (req: Request, res: Response) => {
    if (!isAdminAuthenticated(req)) {
      res.status(401).json({ ok: false, error: 'Admin login required.' });
      return;
    }
    if (locationSettings.zones.length >= 20) {
      res.status(400).json({ ok: false, error: 'Maximum of 20 delivery locations reached.' });
      return;
    }
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 80) : '';
    const lat = Number(req.body?.lat);
    const lng = Number(req.body?.lng);
    const rawRadius = req.body?.radiusKm === undefined ? DEFAULT_DELIVERY_RADIUS_KM : Number(req.body.radiusKm);
    const radiusKm = Math.round(rawRadius * 10) / 10;

    if (name.length < 2) {
      res.status(400).json({ ok: false, error: 'Enter a location name (at least 2 characters).' });
      return;
    }
    if (!isValidCoordinate(lat, lng)) {
      res.status(400).json({ ok: false, error: 'Enter valid latitude (-90 to 90) and longitude (-180 to 180).' });
      return;
    }
    if (!Number.isFinite(radiusKm) || radiusKm < 1 || radiusKm > 100) {
      res.status(400).json({ ok: false, error: 'Delivery radius must be between 1 km and 100 km.' });
      return;
    }

    const zone: DeliveryZone = {
      id: `zone_${crypto.randomBytes(4).toString('hex')}`,
      name,
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      radiusKm,
      active: req.body?.active !== false,
      updatedAt: Date.now(),
    };
    locationSettings = {
      ...locationSettings,
      zones: [zone, ...locationSettings.zones],
    };
    schedulePersist();
    res.status(201).json({ ok: true, zone, locationSettings });
  });

  app.patch('/api/admin/locations/:id', verifyRequestOrigin, (req: Request, res: Response) => {
    if (!isAdminAuthenticated(req)) {
      res.status(401).json({ ok: false, error: 'Admin login required.' });
      return;
    }
    const zone = locationSettings.zones.find((z) => z.id === req.params.id);
    if (!zone) {
      res.status(404).json({ ok: false, error: 'Delivery location not found.' });
      return;
    }
    if (typeof req.body?.name === 'string') {
      const nextName = req.body.name.trim().slice(0, 80);
      if (nextName.length < 2) {
        res.status(400).json({ ok: false, error: 'Location name must be at least 2 characters.' });
        return;
      }
      zone.name = nextName;
    }
    if (req.body?.lat !== undefined || req.body?.lng !== undefined) {
      const nextLat = req.body?.lat !== undefined ? Number(req.body.lat) : zone.lat;
      const nextLng = req.body?.lng !== undefined ? Number(req.body.lng) : zone.lng;
      if (!isValidCoordinate(nextLat, nextLng)) {
        res.status(400).json({ ok: false, error: 'Invalid latitude or longitude.' });
        return;
      }
      zone.lat = Number(nextLat.toFixed(6));
      zone.lng = Number(nextLng.toFixed(6));
    }
    if (req.body?.radiusKm !== undefined) {
      const nextRadius = Math.round(Number(req.body.radiusKm) * 10) / 10;
      if (!Number.isFinite(nextRadius) || nextRadius < 1 || nextRadius > 100) {
        res.status(400).json({ ok: false, error: 'Delivery radius must be between 1 km and 100 km.' });
        return;
      }
      zone.radiusKm = nextRadius;
    }
    if (typeof req.body?.active === 'boolean') {
      zone.active = req.body.active;
    }
    zone.updatedAt = Date.now();
    schedulePersist();
    res.json({ ok: true, zone, locationSettings });
  });

  app.delete('/api/admin/locations/:id', verifyRequestOrigin, (req: Request, res: Response) => {
    if (!isAdminAuthenticated(req)) {
      res.status(401).json({ ok: false, error: 'Admin login required.' });
      return;
    }
    const exists = locationSettings.zones.some((z) => z.id === req.params.id);
    if (!exists) {
      res.status(404).json({ ok: false, error: 'Delivery location not found.' });
      return;
    }
    locationSettings = {
      ...locationSettings,
      zones: locationSettings.zones.filter((z) => z.id !== req.params.id),
    };
    schedulePersist();
    res.json({ ok: true, locationSettings });
  });

  app.patch('/api/admin/payment-settings', verifyRequestOrigin, (req: Request, res: Response) => {
    if (!isAdminAuthenticated(req)) {
      res.status(401).json({ ok: false, error: 'Admin login required.' });
      return;
    }
    const nextUpi = normalizeUpiId(req.body?.merchantUpiId);
    if (!nextUpi) {
      res.status(400).json({
        ok: false,
        error: 'Enter a valid bank-linked UPI ID (e.g. 8050006069@upi or name@okicici).',
      });
      return;
    }
    merchantUpiId = nextUpi;
    schedulePersist();
    res.json({ ok: true, merchantUpiId });
  });

  app.patch('/api/admin/pricing-settings', verifyRequestOrigin, (req: Request, res: Response) => {
    if (!isAdminAuthenticated(req)) {
      res.status(401).json({ ok: false, error: 'Admin login required.' });
      return;
    }

    const parseNonNeg = (val: unknown, fallback: number, max: number) => {
      if (val === undefined) return fallback;
      const n = Math.floor(Number(val));
      if (!Number.isFinite(n) || n < 0 || n > max) return null;
      return n;
    };

    const nextDeliveryFee = parseNonNeg(req.body?.deliveryFee, pricingSettings.deliveryFee, 500);
    const nextThreshold = parseNonNeg(
      req.body?.freeDeliveryThreshold,
      pricingSettings.freeDeliveryThreshold,
      5000
    );
    const nextPlatformFee = parseNonNeg(req.body?.platformFee, pricingSettings.platformFee, 200);
    const nextOtherFee = parseNonNeg(req.body?.otherFee, pricingSettings.otherFee, 500);
    const nextRiderBase = parseNonNeg(
      req.body?.riderBasePayout,
      pricingSettings.riderBasePayout,
      1000
    );

    if (
      nextDeliveryFee === null ||
      nextThreshold === null ||
      nextPlatformFee === null ||
      nextOtherFee === null ||
      nextRiderBase === null
    ) {
      res.status(400).json({ ok: false, error: 'Enter valid non-negative rupee amounts.' });
      return;
    }

    const nextOtherLabel =
      typeof req.body?.otherFeeLabel === 'string' && req.body.otherFeeLabel.trim()
        ? req.body.otherFeeLabel.trim().slice(0, 40)
        : pricingSettings.otherFeeLabel;

    pricingSettings = {
      deliveryFee: nextDeliveryFee,
      freeDeliveryThreshold: nextThreshold,
      platformFee: nextPlatformFee,
      otherFee: nextOtherFee,
      otherFeeLabel: nextOtherLabel,
      riderBasePayout: nextRiderBase,
    };
    schedulePersist();
    res.json({ ok: true, pricingSettings });
  });

  // Safe API 404 handler
  app.use('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ ok: false, error: 'API endpoint not found.' });
  });

  // Safe global error handler (never leaks stack traces)
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Unhandled server error:', err.message);
    if (!res.headersSent) {
      res.status(500).json({ ok: false, error: 'Internal server error. Please try again.' });
    }
  });

  const httpServer = http.createServer(app);

  // Vite / Static SPA fallback for /, /admin, /partner
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath, { maxAge: '1h', index: false }));
    app.get(['/', '/admin', '/admin/*', '/partner', '/partner/*', '/rider', '/rider/*', '/delivery-partner', '*'], (req: Request, res: Response) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
        res.status(404).json({ ok: false, error: 'Not found.' });
        return;
      }
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`ZOvi strong 3-Portal server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ZOvi server:', err);
  process.exit(1);
});
