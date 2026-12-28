export type VegType = 'veg' | 'non-veg';

export interface CustomizationOption {
  id: string;
  label: string;
  priceDelta: number;
}

export interface CustomizationGroup {
  id: string;
  title: string;
  required: boolean;
  multiSelect: boolean;
  options: CustomizationOption[];
}

export interface MenuItem {
  id: string;
  restaurantId: string;
  name: string;
  description: string;
  price: number;
  vegType: VegType;
  category: string;
  rating: number;
  ratingCount: number;
  isBestseller?: boolean;
  image?: string;
  unitLabel?: string;
  mrp?: number;
  customizations?: CustomizationGroup[];
}

export interface Restaurant {
  id: string;
  name: string;
  cuisines: string[];
  primaryCategory: string;
  rating: number;
  ratingCountText: string;
  deliveryMins: number;
  distanceKm: number;
  priceForOne: number;
  area: string;
  pureVeg: boolean;
  offerHeadline: string;
  offerSubtext: string;
  image: string;
  diningDiscount?: string;
  diningHighlights?: string[];
  storeType?: 'restaurant' | 'grocery';
  isOpen?: boolean;
  menu: MenuItem[];
}

export interface CartItem {
  cartKey: string;
  menuItem: MenuItem;
  restaurantId: string;
  restaurantName: string;
  quantity: number;
  selectedOptionLabels: string[];
  unitPrice: number;
}

export interface SavedAddress {
  id: string;
  label: 'Home' | 'Work' | 'Other';
  line1: string;
  landmark: string;
  lat?: number;
  lng?: number;
}

export interface DeliveryZone {
  id: string;
  name: string;
  lat: number;
  lng: number;
  radiusKm: number;
  active: boolean;
  updatedAt: number;
}

export interface LocationSettings {
  enforced: boolean;
  zones: DeliveryZone[];
}

export interface PricingSettings {
  deliveryFee: number;
  freeDeliveryThreshold: number;
  platformFee: number;
  otherFee: number;
  otherFeeLabel: string;
  riderBasePayout: number;
}

export type OrderStage = 'confirmed' | 'preparing' | 'on_the_way' | 'delivered';
export type PaymentStatus = 'pending_verification' | 'verified' | 'rejected';

export interface OrderRecord {
  id: string;
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  restaurantId: string;
  restaurantName: string;
  restaurantArea?: string;
  restaurantImage: string;
  items: CartItem[];
  subtotal: number;
  deliveryFee: number;
  platformFee: number;
  otherFee?: number;
  otherFeeLabel?: string;
  discount: number;
  tip: number;
  total: number;
  riderPayout?: number;
  paymentMethod: 'UPI' | 'Card';
  merchantUpiId?: string;
  customerUpiId?: string;
  paymentStatus?: PaymentStatus;
  utrNumber?: string;
  paymentVerifiedAt?: number;
  address: SavedAddress;
  instructions: string;
  promoCode?: string;
  createdAt: number;
  deliveredAt?: number;
  estimatedMins: number;
  stage: OrderStage;
  riderId?: string;
  riderName: string;
  riderPhone: string;
}

export interface TableBooking {
  id: string;
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  restaurantId: string;
  restaurantName: string;
  area: string;
  guests: number;
  dateLabel: string;
  timeSlot: string;
  discountLabel: string;
  createdAt: number;
}

export type AppTab = 'delivery' | 'groceries' | 'orders' | 'account';
export type PortalKey = 'customer' | 'admin' | 'partner';

export interface AuthUser {
  id: string;
  phone: string;
  name: string;
  email: string;
  createdAt: number;
}

export type RiderApprovalStatus = 'pending' | 'approved' | 'suspended';

export interface RiderProfile {
  id: string;
  email: string;
  phone: string;
  name: string;
  vehicleNumber: string;
  vehicleType: 'Bike' | 'Scooter' | 'EV';
  isOnline: boolean;
  isApproved: boolean;
  approvalStatus: RiderApprovalStatus;
  pinVerified: boolean;
  hasIssuedPin?: boolean;
  adminIssuedPin?: string;
  totalEarnings: number;
  completedDeliveries: number;
  createdAt: number;
}

export interface IntegrationReadiness {
  adminPasscodeConfigured: boolean;
  smsProvider: 'msg91' | 'twilio' | 'preview';
  smtpConfigured: boolean;
  whatsappConfigured?: boolean;
  deliveryZoneActive: boolean;
  merchantUpiId: string;
}

export interface AdminOverview {
  metrics: {
    totalRevenue: number;
    activeOrders: number;
    deliveredOrders: number;
    totalRestaurants: number;
    onlineRiders: number;
    pendingRiders?: number;
    pendingPayments?: number;
    totalCustomers: number;
    totalBookings: number;
  };
  orders: OrderRecord[];
  restaurants: Restaurant[];
  riders: RiderProfile[];
  customers: AuthUser[];
  bookings: TableBooking[];
  locationSettings?: LocationSettings;
  pricingSettings?: PricingSettings;
  integrations?: IntegrationReadiness;
}
