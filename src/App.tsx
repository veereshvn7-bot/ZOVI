import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Home,
  ReceiptText,
  ShoppingBag,
  ShoppingBasket,
  User,
  WifiOff,
} from 'lucide-react';
import { DEFAULT_ADDRESSES, MERCHANT_UPI_ID, RESTAURANTS } from './constants/restaurants';
import {
  AppTab,
  AuthUser,
  CartItem,
  LocationSettings,
  MenuItem,
  OrderRecord,
  OrderStage,
  PortalKey,
  PricingSettings,
  Restaurant,
  SavedAddress,
  TableBooking,
} from './types';
import { DEFAULT_DELIVERY_ZONE } from './utils/location';
import { playZoviOrderChime, unlockZoviAudio } from './utils/zoviSound';
import { DeliveryFeed } from './components/DeliveryFeed';
import { RestaurantMenuView } from './components/RestaurantMenuView';
import { CartDrawer } from './components/CartDrawer';
import { AddressModal } from './components/AddressModal';
import { OrdersView } from './components/OrdersView';
import { GroceriesView } from './components/GroceriesView';
import { AccountView } from './components/AccountView';
import { OTPLoginModal } from './components/OTPLoginModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { PortalFooterLinks } from './components/PortalFooterLinks';
import { AdminPortal } from './components/admin/AdminPortal';
import { PartnerPortal } from './components/partner/PartnerPortal';
import { useOnlineStatus } from './hooks/useOnlineStatus';

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function getPortalFromPath(pathname: string): PortalKey {
  const clean = pathname.toLowerCase();
  if (clean === '/admin' || clean.startsWith('/admin/')) return 'admin';
  if (
    clean === '/partner' ||
    clean.startsWith('/partner/') ||
    clean === '/rider' ||
    clean.startsWith('/rider/') ||
    clean === '/delivery-partner'
  ) {
    return 'partner';
  }
  return 'customer';
}

function getPathForPortal(portal: PortalKey): string {
  if (portal === 'admin') return '/admin';
  if (portal === 'partner') return '/partner';
  return '/';
}

export default function App() {
  const [portal, setPortal] = useState<PortalKey>(() => getPortalFromPath(window.location.pathname));

  useEffect(() => {
    const handlePop = () => {
      setPortal(getPortalFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, []);

  const navigatePortal = useCallback((nextPortal: PortalKey) => {
    const targetPath = getPathForPortal(nextPortal);
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    setPortal(nextPortal);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  if (portal === 'admin') {
    return <AdminPortal onNavigatePortal={navigatePortal} />;
  }

  if (portal === 'partner') {
    return <PartnerPortal onNavigatePortal={navigatePortal} />;
  }

  return <CustomerPortal onNavigatePortal={navigatePortal} />;
}

interface CustomerPortalProps {
  onNavigatePortal: (portal: PortalKey) => void;
}

const CustomerPortal: React.FC<CustomerPortalProps> = ({ onNavigatePortal }) => {
  const isOnline = useOnlineStatus();

  const [activeTab, setActiveTab] = useState<AppTab>('delivery');
  const [restaurants, setRestaurants] = useState<Restaurant[]>(RESTAURANTS);
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<string | null>(null);

  const [cart, setCart] = useState<CartItem[]>(() => readStorage('zovi_cart', []));
  const [favorites, setFavorites] = useState<string[]>(() =>
    readStorage('zovi_favorites', ['behrouz-royal-biryani', 'carnatic-udupi-express'])
  );
  const [addresses, setAddresses] = useState<SavedAddress[]>(() => {
    const stored = readStorage<SavedAddress[]>('zovi_addresses', DEFAULT_ADDRESSES);
    return stored.map((addr) => {
      if (typeof addr.lat === 'number' && typeof addr.lng === 'number') return addr;
      const fallback = DEFAULT_ADDRESSES.find((d) => d.id === addr.id);
      return fallback ? { ...addr, lat: fallback.lat, lng: fallback.lng } : addr;
    });
  });
  const [locationSettings, setLocationSettings] = useState<LocationSettings>({
    enforced: true,
    zones: [{ ...DEFAULT_DELIVERY_ZONE, updatedAt: Date.now() }],
  });
  const [pricingSettings, setPricingSettings] = useState<PricingSettings>({
    deliveryFee: 35,
    freeDeliveryThreshold: 499,
    platformFee: 6,
    otherFee: 0,
    otherFeeLabel: 'Packaging & Handling',
    riderBasePayout: 30,
  });
  const [merchantUpiId, setMerchantUpiId] = useState<string>(MERCHANT_UPI_ID);
  const [selectedAddressId, setSelectedAddressId] = useState<string>(() =>
    readStorage('zovi_selected_address', DEFAULT_ADDRESSES[0].id)
  );
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [bookings, setBookings] = useState<TableBooking[]>([]);

  const [user, setUser] = useState<AuthUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [authToken, setAuthToken] = useState<string>('');
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [loginReason, setLoginReason] = useState<string | undefined>(undefined);

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isAddressOpen, setIsAddressOpen] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [justPlacedOrderId, setJustPlacedOrderId] = useState<string | null>(null);
  const [whatsappAutoSent, setWhatsappAutoSent] = useState(false);
  const [pendingSwitchItem, setPendingSwitchItem] = useState<{
    item: MenuItem;
    restaurantName: string;
    selectedLabels: string[];
    unitPrice: number;
  } | null>(null);

  const authHeaders = useCallback(
    (json = true): HeadersInit => ({
      ...(json ? { 'Content-Type': 'application/json' } : {}),
      'X-Requested-With': 'ZOvi-App',
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
    }),
    [authToken]
  );

  // Restore verified OTP session from HttpOnly cookie
  useEffect(() => {
    let active = true;
    fetch('/api/auth/me', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.authenticated && data.user) {
          setUser(data.user);
        }
      })
      .catch(() => {
        // Offline or unreachable server handled silently
      })
      .finally(() => {
        if (active) setAuthChecked(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Load shared live catalog from backend (reflects Admin restaurant/menu edits!)
  const loadCatalog = useCallback(async () => {
    try {
      const res = await fetch('/api/catalog', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.ok && Array.isArray(data.restaurants)) {
        setRestaurants(data.restaurants);
      }
      if (data?.ok && data.locationSettings && Array.isArray(data.locationSettings.zones)) {
        setLocationSettings(data.locationSettings);
      }
      if (data?.ok && data.pricingSettings && typeof data.pricingSettings === 'object') {
        setPricingSettings(data.pricingSettings);
      }
      if (data?.ok && typeof data.merchantUpiId === 'string' && data.merchantUpiId.trim()) {
        setMerchantUpiId(data.merchantUpiId.trim());
      }
    } catch {
      // Keep cached/default catalog when offline
    }
  }, []);

  const loadCustomerRecords = useCallback(async () => {
    if (!user) return;
    try {
      const headers = authToken ? { Authorization: `Bearer ${authToken}` } : undefined;
      const [ordRes, bookRes] = await Promise.all([
        fetch('/api/orders/mine', { credentials: 'include', headers }),
        fetch('/api/bookings/mine', { credentials: 'include', headers }),
      ]);
      if (ordRes.ok) {
        const od = await ordRes.json();
        if (od?.ok && Array.isArray(od.orders)) setOrders(od.orders);
      }
      if (bookRes.ok) {
        const bd = await bookRes.json();
        if (bd?.ok && Array.isArray(bd.bookings)) setBookings(bd.bookings);
      }
    } catch {
      // Offline / transient network error
    }
  }, [user, authToken]);

  useEffect(() => {
    void loadCatalog();
    const timer = window.setInterval(() => {
      void loadCatalog();
    }, 4000);
    const handleFocus = () => {
      void loadCatalog();
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void loadCatalog();
      }
    };
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [loadCatalog]);

  useEffect(() => {
    if (!user) return;
    void loadCustomerRecords();
    const timer = window.setInterval(() => {
      void loadCustomerRecords();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [user, loadCustomerRecords]);

  useEffect(() => {
    try {
      localStorage.setItem('zovi_cart', JSON.stringify(cart));
    } catch {}
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem('zovi_favorites', JSON.stringify(favorites));
    } catch {}
  }, [favorites]);

  useEffect(() => {
    try {
      localStorage.setItem('zovi_addresses', JSON.stringify(addresses));
      localStorage.setItem('zovi_selected_address', JSON.stringify(selectedAddressId));
    } catch {}
  }, [addresses, selectedAddressId]);

  const selectedRestaurant = useMemo(
    () => (selectedRestaurantId ? restaurants.find((r) => r.id === selectedRestaurantId) || null : null),
    [selectedRestaurantId, restaurants]
  );

  const selectedAddress = useMemo(
    () => addresses.find((a) => a.id === selectedAddressId) || addresses[0] || DEFAULT_ADDRESSES[0],
    [addresses, selectedAddressId]
  );

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const favoriteRestaurants = useMemo(
    () => restaurants.filter((r) => favorites.includes(r.id)),
    [restaurants, favorites]
  );

  const activeOrderCount = useMemo(
    () => orders.filter((o) => o.stage !== 'delivered').length,
    [orders]
  );

  const openRestaurants = useMemo(
    () => restaurants.filter((r) => r.isOpen !== false),
    [restaurants]
  );

  const foodRestaurants = useMemo(
    () => openRestaurants.filter((r) => r.storeType !== 'grocery'),
    [openRestaurants]
  );

  const groceryStores = useMemo(
    () => openRestaurants.filter((r) => r.storeType === 'grocery'),
    [openRestaurants]
  );

  const handleToggleFavorite = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setFavorites((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const addItemToCartDirect = (
    item: MenuItem,
    restaurantName: string,
    selectedLabels: string[],
    unitPrice: number
  ) => {
    const cartKey = `${item.id}::${selectedLabels.join('|')}`;
    setCart((prev) => {
      const existing = prev.find((c) => c.cartKey === cartKey);
      if (existing) {
        return prev.map((c) =>
          c.cartKey === cartKey ? { ...c, quantity: c.quantity + 1 } : c
        );
      }
      return [
        ...prev,
        {
          cartKey,
          menuItem: item,
          restaurantId: item.restaurantId,
          restaurantName,
          quantity: 1,
          selectedOptionLabels: selectedLabels,
          unitPrice,
        },
      ];
    });
  };

  const handleAddToCart = (
    item: MenuItem,
    selectedLabels: string[],
    unitPrice: number
  ) => {
    const restaurant = restaurants.find((r) => r.id === item.restaurantId);
    const restaurantName = restaurant?.name || 'Restaurant';

    if (cart.length > 0 && cart[0].restaurantId !== item.restaurantId) {
      setPendingSwitchItem({ item, restaurantName, selectedLabels, unitPrice });
      return;
    }

    addItemToCartDirect(item, restaurantName, selectedLabels, unitPrice);
  };

  const handleUpdateQuantity = (cartKey: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.cartKey === cartKey ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0)
    );
  };

  const handlePlaceOrder = async (payload: {
    discount: number;
    deliveryFee: number;
    platformFee: number;
    tip: number;
    total: number;
    paymentMethod: 'UPI' | 'Card';
    utrNumber?: string;
    customerUpiId?: string;
    instructions: string;
  }) => {
    if (cart.length === 0) return;
    unlockZoviAudio();
    setCheckoutError(null);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(true),
        body: JSON.stringify({
          items: cart,
          tip: payload.tip,
          paymentMethod: payload.paymentMethod,
          utrNumber: payload.utrNumber,
          customerUpiId: payload.customerUpiId,
          instructions: payload.instructions,
          address: selectedAddress,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setCheckoutError(data.error || 'Could not place order. Please try again.');
        return;
      }
      setOrders((prev) => [data.order, ...prev]);
      setJustPlacedOrderId(data.order.id);
      setWhatsappAutoSent(Boolean(data.whatsappAutoSent));
      playZoviOrderChime(true);
      setCart([]);
      setIsCartOpen(false);
      setSelectedRestaurantId(null);
      setActiveTab('orders');
    } catch {
      setCheckoutError('Network error while placing order.');
    }
  };

  const handleAdvanceOrderStage = (orderId: string) => {
    // Customer can refresh live order state from server; Admin/Partner advance real status
    void loadCustomerRecords();
    const target = orders.find((o) => o.id === orderId);
    if (!target) return;
    const sequence: OrderStage[] = ['confirmed', 'preparing', 'on_the_way', 'delivered'];
    const idx = sequence.indexOf(target.stage);
    if (idx >= sequence.length - 1) return;
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, stage: sequence[idx + 1] } : o))
    );
  };

  const handleReorder = (order: OrderRecord) => {
    setCart(order.items);
    setIsCartOpen(true);
  };

  const handleAddAddress = (addr: Omit<SavedAddress, 'id'>) => {
    const newAddr: SavedAddress = { ...addr, id: `addr-${Date.now()}` };
    setAddresses((prev) => [newAddr, ...prev]);
    setSelectedAddressId(newAddr.id);
  };

  const handleDeleteAddress = (id: string) => {
    setAddresses((prev) => {
      const filtered = prev.filter((a) => a.id !== id);
      if (selectedAddressId === id && filtered[0]) {
        setSelectedAddressId(filtered[0].id);
      }
      return filtered;
    });
  };

  const handleBookTable = async (booking: Omit<TableBooking, 'id' | 'createdAt'>) => {
    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(true),
        body: JSON.stringify(booking),
      });
      const data = await res.json();
      if (res.ok && data.ok && data.booking) {
        setBookings((prev) => [data.booking, ...prev]);
      }
    } catch {
      // Offline ignored
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(false),
      });
    } catch {}
    setUser(null);
    setAuthToken('');
    setOrders([]);
    setBookings([]);
  };

  const openOtpLogin = (reason?: string) => {
    setLoginReason(reason);
    setIsLoginOpen(true);
  };

  const navigateTab = (tab: AppTab) => {
    setSelectedRestaurantId(null);
    setActiveTab(tab);
    void loadCatalog();
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#E23744] text-white flex flex-col items-center justify-center p-6">
        <span className="font-display font-extrabold italic text-5xl tracking-tight">ZOvi</span>
        <p className="text-xs text-rose-100 mt-2">Loading your account...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex flex-col justify-between">
        <OTPLoginModal
          isOpen={true}
          mandatory={true}
          onClose={() => {}}
          onNavigatePortal={onNavigatePortal}
          reason="Verify your +91 mobile number via OTP to continue to ZOvi"
          onSuccess={(verifiedUser, token) => {
            setUser(verifiedUser);
            setAuthToken(token);
            setIsLoginOpen(false);
          }}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-[#1C1C1C]">
      {/* Top Bar: 3-Zone Header Contract */}
      <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigateTab('delivery')}
            className="font-display font-extrabold italic text-2xl tracking-tight text-[#E23744] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E23744] rounded-lg"
          >
            ZOvi
          </button>

          {/* Zone 2: Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold" aria-label="Primary navigation">
            {[
              { id: 'delivery' as const, label: 'Home' },
              { id: 'groceries' as const, label: 'Groceries' },
              { id: 'orders' as const, label: activeOrderCount > 0 ? `Orders (${activeOrderCount})` : 'Orders' },
              { id: 'account' as const, label: user?.name ? user.name.split(' ')[0] : 'Account' },
            ].map((item) => {
              const active = activeTab === item.id && !selectedRestaurant;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTab(item.id)}
                  className={`py-1 whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                    active
                      ? 'text-[#E23744] border-[#E23744]'
                      : 'text-[#494949] border-transparent hover:text-[#1C1C1C]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Primary Action */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton variant="compact" />
            {cartCount > 0 && (
              <button
                type="button"
                onClick={() => setIsCartOpen(true)}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#E23744] hover:bg-[#CB202D] text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <ShoppingBag className="w-4 h-4" />
                <span className="tabular-nums">Cart ({cartCount})</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main>
        {selectedRestaurant ? (
          <RestaurantMenuView
            restaurant={selectedRestaurant}
            isFavorite={favorites.includes(selectedRestaurant.id)}
            onToggleFavorite={handleToggleFavorite}
            onBack={() => setSelectedRestaurantId(null)}
            cartItems={cart}
            onAddToCart={handleAddToCart}
            onUpdateQuantity={handleUpdateQuantity}
            onOpenCart={() => setIsCartOpen(true)}
          />
        ) : activeTab === 'delivery' ? (
          <DeliveryFeed
            restaurants={foodRestaurants}
            selectedAddress={selectedAddress}
            onOpenAddressSheet={() => setIsAddressOpen(true)}
            favorites={favorites}
            onToggleFavorite={handleToggleFavorite}
            onSelectRestaurant={(r) => setSelectedRestaurantId(r.id)}
          />
        ) : activeTab === 'groceries' ? (
          <GroceriesView
            stores={groceryStores}
            selectedAddress={selectedAddress}
            onOpenAddressSheet={() => setIsAddressOpen(true)}
            cartItems={cart}
            onAddToCart={handleAddToCart}
            onUpdateQuantity={handleUpdateQuantity}
            onOpenCart={() => setIsCartOpen(true)}
          />
        ) : activeTab === 'orders' ? (
          <OrdersView
            orders={orders}
            justPlacedOrderId={justPlacedOrderId}
            whatsappAutoSent={whatsappAutoSent}
            onReorder={handleReorder}
            onAdvanceStage={handleAdvanceOrderStage}
            onBrowseRestaurants={() => navigateTab('delivery')}
          />
        ) : (
          <AccountView
            user={user}
            onOpenLogin={() => openOtpLogin()}
            onLogout={() => void handleLogout()}
            addresses={addresses}
            selectedAddressId={selectedAddress.id}
            onOpenAddressModal={() => setIsAddressOpen(true)}
            favorites={favoriteRestaurants}
            onSelectRestaurant={(r) => setSelectedRestaurantId(r.id)}
            orderCount={orders.length}
          />
        )}

        <footer className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-24 md:pb-8 border-t border-slate-200/70 flex flex-col gap-3 items-center justify-between text-xs text-[#696969]">
          <PortalFooterLinks activePortal="customer" onNavigatePortal={onNavigatePortal} />
          <div className="w-full flex flex-col sm:flex-row items-center justify-between gap-2">
            <p>ZOvi Food Delivery · Made exclusively for Android APK</p>
            <p>
              Support Team:{' '}
              <a
                href="mailto:zovifooddelivery99@gmail.com"
                className="font-semibold text-[#E23744] hover:underline"
              >
                zovifooddelivery99@gmail.com
              </a>
            </p>
          </div>
        </footer>
      </main>

      {/* Mobile Bottom Tab Bar */}
      {!selectedRestaurant && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200/80 pb-safe"
        >
          <div className="grid grid-cols-4 h-14 items-center">
            {[
              { id: 'delivery' as const, label: 'Home', icon: Home },
              { id: 'groceries' as const, label: 'Groceries', icon: ShoppingBasket },
              { id: 'orders' as const, label: 'Orders', icon: ReceiptText, badge: activeOrderCount },
              { id: 'account' as const, label: 'Account', icon: User },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => navigateTab(tab.id)}
                  className={`min-h-[48px] flex flex-col items-center justify-center relative transition-colors ${
                    active ? 'text-[#E23744]' : 'text-[#696969]'
                  }`}
                >
                  <div className="relative">
                    <Icon className="w-5 h-5" />
                    {tab.badge ? (
                      <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#E23744] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                        {tab.badge}
                      </span>
                    ) : null}
                  </div>
                  <span className="text-[11px] font-semibold mt-0.5 tracking-tight">
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* Checkout Error Notice */}
      {checkoutError && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-[#DC2626] text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-lg">
          {checkoutError}
          <button type="button" onClick={() => setCheckoutError(null)} className="ml-3 underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Offline PWA Banner */}
      {!isOnline && (
        <div className="fixed bottom-20 left-4 z-40 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg">
          <WifiOff className="w-3.5 h-3.5" />
          Offline Mode — Cached menus active
        </div>
      )}

      {/* Cart & Checkout Drawer */}
      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        user={user}
        onRequireLogin={() => openOtpLogin('Verify your mobile number via OTP to place your order')}
        items={cart}
        onUpdateQuantity={handleUpdateQuantity}
        onClearCart={() => setCart([])}
        selectedAddress={selectedAddress}
        locationSettings={locationSettings}
        pricingSettings={pricingSettings}
        merchantUpiId={merchantUpiId}
        onOpenAddressModal={() => setIsAddressOpen(true)}
        onPlaceOrder={(p) => void handlePlaceOrder(p)}
      />

      {/* OTP Login Modal */}
      <OTPLoginModal
        isOpen={isLoginOpen}
        onClose={() => setIsLoginOpen(false)}
        onNavigatePortal={onNavigatePortal}
        reason={loginReason}
        onSuccess={(verifiedUser, token) => {
          setUser(verifiedUser);
          setAuthToken(token);
          setIsLoginOpen(false);
        }}
      />

      {/* Address Modal */}
      <AddressModal
        isOpen={isAddressOpen}
        onClose={() => setIsAddressOpen(false)}
        addresses={addresses}
        selectedId={selectedAddress.id}
        locationSettings={locationSettings}
        onSelect={setSelectedAddressId}
        onAddAddress={handleAddAddress}
        onDeleteAddress={handleDeleteAddress}
      />

      {/* Replace Cart Confirmation Modal */}
      {pendingSwitchItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="replace-cart-title"
        >
          <div className="w-full max-w-sm bg-white rounded-2xl p-6 shadow-xl">
            <h3 id="replace-cart-title" className="text-lg font-extrabold text-[#1C1C1C]">
              Replace cart item?
            </h3>
            <p className="text-sm text-[#494949] mt-2 leading-relaxed">
              Your cart contains dishes from <strong>{cart[0]?.restaurantName}</strong>. Discard current items and add from{' '}
              <strong>{pendingSwitchItem.restaurantName}</strong>?
            </p>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setPendingSwitchItem(null)}
                className="min-h-[44px] rounded-xl border border-slate-200 text-sm font-bold text-[#494949] hover:bg-slate-50"
              >
                No, keep
              </button>
              <button
                type="button"
                onClick={() => {
                  setCart([
                    {
                      cartKey: `${pendingSwitchItem.item.id}::${pendingSwitchItem.selectedLabels.join('|')}`,
                      menuItem: pendingSwitchItem.item,
                      restaurantId: pendingSwitchItem.item.restaurantId,
                      restaurantName: pendingSwitchItem.restaurantName,
                      quantity: 1,
                      selectedOptionLabels: pendingSwitchItem.selectedLabels,
                      unitPrice: pendingSwitchItem.unitPrice,
                    },
                  ]);
                  setPendingSwitchItem(null);
                }}
                className="min-h-[44px] rounded-xl bg-[#E23744] hover:bg-[#CB202D] text-white text-sm font-bold"
              >
                Replace Cart
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
