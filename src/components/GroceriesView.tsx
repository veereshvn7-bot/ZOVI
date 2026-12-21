import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  Clock,
  MapPin,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  X,
} from 'lucide-react';
import type { CartItem, MenuItem, Restaurant, SavedAddress } from '../types';
import { FoodImage } from './FoodImage';
import { VegBadge } from './VegBadge';

interface GroceriesViewProps {
  stores: Restaurant[];
  selectedAddress: SavedAddress;
  onOpenAddressSheet: () => void;
  cartItems: CartItem[];
  onAddToCart: (item: MenuItem, selectedLabels: string[], unitPrice: number) => void;
  onUpdateQuantity: (cartKey: string, delta: number) => void;
  onOpenCart: () => void;
}

const GROCERY_CATEGORY_THUMB: Record<string, string> = {
  All: '/src/assets/images/grocery_hero_1797762480540.jpg',
  'Fresh Vegetables': '/src/assets/images/grocery_vegetables_1797762479704.jpg',
  'Fresh Fruits': '/src/assets/images/grocery_fruits_1797762480022.jpg',
  'Dairy & Bakery': '/src/assets/images/grocery_dairy_1797762480539.jpg',
  'Staples & Oil': '/src/assets/images/grocery_staples_1797762479953.jpg',
  'Snacks & Drinks': '/src/assets/images/grocery_snacks_1797762479586.jpg',
};

export const GroceriesView: React.FC<GroceriesViewProps> = ({
  stores,
  selectedAddress,
  onOpenAddressSheet,
  cartItems,
  onAddToCart,
  onUpdateQuantity,
  onOpenCart,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  const activeStore = stores[0];
  const allProducts = useMemo(
    () => stores.flatMap((store) => store.menu.map((item) => ({ item, store }))),
    [stores]
  );

  const categories = useMemo(() => {
    const unique = new Set<string>();
    allProducts.forEach(({ item }) => {
      if (item.category) unique.add(item.category);
    });
    return ['All', ...Array.from(unique)];
  }, [allProducts]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allProducts.filter(({ item }) => {
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
      if (q) {
        const matchName = item.name.toLowerCase().includes(q);
        const matchCat = item.category.toLowerCase().includes(q);
        const matchDesc = item.description.toLowerCase().includes(q);
        if (!matchName && !matchCat && !matchDesc) return false;
      }
      return true;
    });
  }, [allProducts, searchQuery, selectedCategory]);

  const qtyByItemId = useMemo(() => {
    const map = new Map<string, { quantity: number; cartKey: string }>();
    for (const c of cartItems) {
      if (c.selectedOptionLabels.length === 0) {
        map.set(c.menuItem.id, { quantity: c.quantity, cartKey: c.cartKey });
      }
    }
    return map;
  }, [cartItems]);

  const groceryCartSummary = useMemo(() => {
    const groceryStoreIds = new Set(stores.map((s) => s.id));
    let count = 0;
    let total = 0;
    for (const c of cartItems) {
      if (groceryStoreIds.has(c.restaurantId)) {
        count += c.quantity;
        total += c.unitPrice * c.quantity;
      }
    }
    return { count, total };
  }, [cartItems, stores]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-36 md:pb-14">
      {/* Address & Hero Banner */}
      <section className="pt-3 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onOpenAddressSheet}
            className="min-h-[44px] flex items-center gap-2 text-left rounded-xl px-1 -ml-1 hover:bg-slate-100/80 transition-colors max-w-full"
          >
            <MapPin className="w-4 h-4 text-[#16A34A] shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-1 text-sm font-extrabold text-[#1C1C1C]">
                <span className="truncate">{selectedAddress.label}</span>
                <ChevronDown className="w-3.5 h-3.5 text-[#494949] shrink-0" />
              </div>
              <p className="text-[11px] text-[#696969] truncate max-w-[260px] sm:max-w-md">
                {selectedAddress.line1}
              </p>
            </div>
          </button>

          {activeStore && (
            <div className="hidden sm:flex items-center gap-1.5 text-xs font-semibold text-[#16A34A] shrink-0">
              <Clock className="w-3.5 h-3.5" />
              <span className="tabular-nums">Delivery in {activeStore.deliveryMins} mins</span>
            </div>
          )}
        </div>

        {/* Hero Banner */}
        <div className="relative rounded-2xl overflow-hidden border border-slate-200/80 bg-[#14291E] h-40 sm:h-48">
          <FoodImage
            src="/src/assets/images/grocery_hero_1797762480540.jpg"
            alt="ZOvi Fresh Mart groceries"
            className="w-full h-full object-cover object-right opacity-90"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0F2318]/92 via-[#0F2318]/72 to-transparent" />
          <div className="absolute inset-0 p-5 sm:p-7 flex flex-col justify-center max-w-md">
            <p className="text-xs font-semibold text-emerald-300">
              {activeStore ? `${activeStore.area} · ${activeStore.deliveryMins} mins` : 'Express Grocery'}
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white mt-1 leading-tight">
              ZOvi Fresh Mart
            </h1>
            <p className="text-xs sm:text-sm text-emerald-50/90 mt-1.5 leading-relaxed">
              Fresh vegetables, fruits, milk, staples &amp; daily snacks delivered within your 8 km zone.
            </p>
          </div>
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="w-4 h-4 text-[#696969] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search milk, tomatoes, rice, paneer, eggs..."
            className="w-full h-12 pl-10 pr-10 rounded-xl bg-white border border-slate-200 text-sm text-[#1C1C1C] placeholder:text-[#888888] focus:outline-none focus:border-[#16A34A] focus:ring-2 focus:ring-[#16A34A]/15"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 min-w-[32px] min-h-[32px] rounded-full hover:bg-slate-100 flex items-center justify-center text-[#696969]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </section>

      {/* Interactive Category Selector */}
      <section className="mt-5" aria-label="Grocery categories">
        <div className="flex items-start gap-3 overflow-x-auto no-scrollbar pb-1">
          {categories.map((category) => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => setSelectedCategory(category)}
                className="flex flex-col items-center gap-1.5 shrink-0 w-[76px] sm:w-[86px] focus-visible:outline-2 focus-visible:outline-[#16A34A] rounded-xl"
              >
                <div
                  className={`w-16 h-16 sm:w-18 sm:h-18 rounded-2xl overflow-hidden border-2 transition-colors ${
                    active ? 'border-[#16A34A] bg-emerald-50' : 'border-slate-200/80 bg-white'
                  }`}
                >
                  <FoodImage
                    src={GROCERY_CATEGORY_THUMB[category] || '/src/assets/images/grocery_hero_1797762480540.jpg'}
                    alt={category}
                    className="w-full h-full object-cover"
                  />
                </div>
                <span
                  className={`text-[11px] leading-tight text-center line-clamp-2 ${
                    active ? 'font-bold text-[#16A34A]' : 'font-medium text-[#494949]'
                  }`}
                >
                  {category === 'All' ? 'All Items' : category.replace('Fresh ', '')}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Product Grid */}
      <section className="mt-5">
        <div className="flex items-center justify-between gap-3 mb-3.5">
          <h2 className="text-lg font-extrabold text-[#1C1C1C]">
            {selectedCategory === 'All' ? 'Everyday Essentials' : selectedCategory}
          </h2>
          <span className="text-xs text-[#696969] tabular-nums">
            {filteredProducts.length} items
          </span>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-2">
            <p className="text-sm font-bold text-[#1C1C1C]">No grocery items match &ldquo;{searchQuery}&rdquo;</p>
            <p className="text-xs text-[#696969]">Try searching for milk, onions, rice, paneer, or bananas.</p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('All');
              }}
              className="mt-2 min-h-[40px] px-4 rounded-xl bg-[#16A34A] text-white text-xs font-bold hover:bg-emerald-700"
            >
              Show All Groceries
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {filteredProducts.map(({ item }) => {
              const entry = qtyByItemId.get(item.id);
              const qty = entry?.quantity || 0;
              const discountPct =
                item.mrp && item.mrp > item.price
                  ? Math.round(((item.mrp - item.price) / item.mrp) * 100)
                  : 0;

              return (
                <article
                  key={item.id}
                  className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden flex flex-col"
                >
                  <div className="aspect-square bg-[#F5F5F2] overflow-hidden">
                    <FoodImage
                      src={item.image}
                      alt={item.name}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="p-3 flex-1 flex flex-col">
                    <div className="flex items-center gap-1.5 text-[11px] text-[#696969]">
                      <VegBadge type={item.vegType} />
                      <span>{item.unitLabel || '1 pack'}</span>
                      {discountPct > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#16A34A] tabular-nums">
                            {discountPct}% OFF
                          </span>
                        </>
                      )}
                    </div>

                    <h3 className="text-sm font-bold text-[#1C1C1C] mt-1.5 leading-snug line-clamp-2 min-h-[2.45em]">
                      {item.name}
                    </h3>

                    <div className="mt-auto pt-3 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold text-[#1C1C1C] tabular-nums leading-none">
                          ₹{item.price}
                        </p>
                        {item.mrp && item.mrp > item.price && (
                          <p className="text-[11px] text-[#888888] line-through tabular-nums mt-0.5 leading-none">
                            ₹{item.mrp}
                          </p>
                        )}
                      </div>

                      {qty > 0 && entry ? (
                        <div className="flex items-center rounded-xl bg-[#16A34A] text-white h-9 overflow-hidden shrink-0">
                          <button
                            type="button"
                            onClick={() => onUpdateQuantity(entry.cartKey, -1)}
                            aria-label={`Remove one ${item.name}`}
                            className="w-8 h-9 flex items-center justify-center hover:bg-emerald-700"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="min-w-[20px] text-center text-xs font-extrabold tabular-nums">
                            {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQuantity(entry.cartKey, 1)}
                            aria-label={`Add one more ${item.name}`}
                            className="w-8 h-9 flex items-center justify-center hover:bg-emerald-700"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onAddToCart(item, [], item.price)}
                          className="h-9 px-4 rounded-xl border border-[#16A34A] text-[#16A34A] hover:bg-emerald-50 text-xs font-extrabold shrink-0 transition-colors"
                        >
                          ADD
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Floating Cart Bar for Groceries */}
      {groceryCartSummary.count > 0 && (
        <div className="fixed left-4 right-4 bottom-16 md:bottom-5 z-20 max-w-md mx-auto">
          <button
            type="button"
            onClick={onOpenCart}
            className="w-full min-h-[52px] px-4 rounded-2xl bg-[#16A34A] hover:bg-emerald-700 text-white shadow-lg flex items-center justify-between gap-3 transition-colors"
          >
            <div className="flex items-center gap-2.5">
              <ShoppingBag className="w-4 h-4 shrink-0" />
              <div className="text-left">
                <p className="text-xs font-bold tabular-nums leading-tight">
                  {groceryCartSummary.count} {groceryCartSummary.count === 1 ? 'item' : 'items'} in cart
                </p>
                <p className="text-sm font-extrabold tabular-nums leading-tight">
                  ₹{groceryCartSummary.total}
                </p>
              </div>
            </div>
            <span className="text-xs font-extrabold">View Cart →</span>
          </button>
        </div>
      )}
    </div>
  );
};
