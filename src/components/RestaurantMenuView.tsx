import React, { useMemo, useState } from 'react';
import { ArrowLeft, Clock, Heart, MapPin, Minus, Plus, Search, Star, Tag } from 'lucide-react';
import { CartItem, MenuItem, Restaurant } from '../types';
import { VegBadge } from './VegBadge';
import { FoodImage } from './FoodImage';
import { CustomizationModal } from './CustomizationModal';

interface RestaurantMenuViewProps {
  restaurant: Restaurant;
  isFavorite: boolean;
  onToggleFavorite: (id: string, e: React.MouseEvent) => void;
  onBack: () => void;
  cartItems: CartItem[];
  onAddToCart: (item: MenuItem, selectedLabels: string[], unitPrice: number) => void;
  onUpdateQuantity: (cartKey: string, delta: number) => void;
  onOpenCart: () => void;
}

export const RestaurantMenuView: React.FC<RestaurantMenuViewProps> = ({
  restaurant,
  isFavorite,
  onToggleFavorite,
  onBack,
  cartItems,
  onAddToCart,
  onUpdateQuantity,
  onOpenCart,
}) => {
  const [menuSearch, setMenuSearch] = useState('');
  const [vegFilter, setVegFilter] = useState<'all' | 'veg' | 'non-veg'>('all');
  const [bestsellerOnly, setBestsellerOnly] = useState(false);
  const [customizingItem, setCustomizingItem] = useState<MenuItem | null>(null);

  const filteredMenu = useMemo(() => {
    const q = menuSearch.trim().toLowerCase();
    return restaurant.menu.filter((item) => {
      if (vegFilter !== 'all' && item.vegType !== vegFilter) return false;
      if (bestsellerOnly && !item.isBestseller) return false;
      if (q && !item.name.toLowerCase().includes(q) && !item.description.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [restaurant.menu, menuSearch, vegFilter, bestsellerOnly]);

  const categories = useMemo(() => {
    const map = new Map<string, MenuItem[]>();
    for (const item of filteredMenu) {
      const existing = map.get(item.category) || [];
      existing.push(item);
      map.set(item.category, existing);
    }
    return Array.from(map.entries());
  }, [filteredMenu]);

  const getItemQuantity = (menuItemId: string) => {
    return cartItems
      .filter((c) => c.menuItem.id === menuItemId)
      .reduce((acc, c) => acc + c.quantity, 0);
  };

  const getPrimaryCartKey = (menuItemId: string) => {
    const found = cartItems.find((c) => c.menuItem.id === menuItemId);
    return found?.cartKey;
  };

  const cartSummary = useMemo(() => {
    const count = cartItems.reduce((sum, i) => sum + i.quantity, 0);
    const total = cartItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
    return { count, total };
  }, [cartItems]);

  const handleAddClick = (item: MenuItem) => {
    if (item.customizations && item.customizations.length > 0) {
      setCustomizingItem(item);
    } else {
      onAddToCart(item, [], item.price);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 pb-32">
      {/* Compact Sticky Subheader */}
      <div className="sticky top-14 z-20 -mx-4 sm:-mx-6 px-4 sm:px-6 py-2.5 bg-[#F8F9FA]/95 backdrop-blur-md border-b border-slate-200/70 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] px-2 -ml-2 rounded-xl flex items-center gap-2 text-sm font-semibold text-[#1C1C1C] hover:bg-slate-200/60 transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
          <span className="truncate max-w-[200px] sm:max-w-sm">{restaurant.name}</span>
        </button>

        <button
          type="button"
          onClick={(e) => onToggleFavorite(restaurant.id, e)}
          aria-label={isFavorite ? 'Remove from favourites' : 'Save to favourites'}
          className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center hover:bg-slate-200/60 transition-colors"
        >
          <Heart className={`w-5 h-5 ${isFavorite ? 'fill-[#E23744] text-[#E23744]' : 'text-[#494949]'}`} />
        </button>
      </div>

      {/* Restaurant Overview Card */}
      <section className="mt-4 bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-2xl font-extrabold text-[#1C1C1C] tracking-tight">
              {restaurant.name}
            </h1>
            <p className="text-sm text-[#494949] mt-1">
              {restaurant.cuisines.join(' · ')}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#696969]">
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#E23744]" />
                {restaurant.area} ({restaurant.distanceKm} km)
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-semibold text-[#1C1C1C] tabular-nums">
                <Clock className="w-3.5 h-3.5 text-[#24963F]" />
                {restaurant.deliveryMins} mins delivery
              </span>
            </div>
          </div>

          <div className="flex sm:flex-col items-center sm:items-end justify-between bg-slate-50 sm:bg-transparent p-3 sm:p-0 rounded-xl">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#24963F] text-white text-sm font-bold tabular-nums">
              {restaurant.rating.toFixed(1)}
              <Star className="w-3.5 h-3.5 fill-white" />
            </span>
            <span className="text-xs text-[#696969] sm:mt-1 tabular-nums">
              {restaurant.ratingCountText} delivery ratings
            </span>
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-100 flex items-center gap-2.5 text-xs">
          <Tag className="w-4 h-4 text-[#E23744] shrink-0" />
          <span className="font-bold text-[#1C1C1C]">{restaurant.offerHeadline}</span>
          <span className="text-[#696969]">· {restaurant.offerSubtext}</span>
        </div>
      </section>

      {/* Menu Search & Diet Filters */}
      <section className="mt-5 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#696969] absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={menuSearch}
            onChange={(e) => setMenuSearch(e.target.value)}
            placeholder={`Search in ${restaurant.name}...`}
            aria-label="Search menu items"
            className="w-full h-11 pl-10 pr-4 rounded-xl bg-white border border-slate-200 text-sm text-[#1C1C1C] placeholder:text-[#767676] focus:outline-none focus:border-[#E23744]"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setVegFilter(vegFilter === 'veg' ? 'all' : 'veg')}
            className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
              vegFilter === 'veg'
                ? 'bg-emerald-50 border-[#24963F] text-[#24963F]'
                : 'bg-white border-slate-200 text-[#494949]'
            }`}
          >
            <VegBadge type="veg" size="sm" />
            Veg
          </button>

          {!restaurant.pureVeg && (
            <button
              type="button"
              onClick={() => setVegFilter(vegFilter === 'non-veg' ? 'all' : 'non-veg')}
              className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
                vegFilter === 'non-veg'
                  ? 'bg-rose-50 border-[#B44332] text-[#B44332]'
                  : 'bg-white border-slate-200 text-[#494949]'
              }`}
            >
              <VegBadge type="non-veg" size="sm" />
              Non-Veg
            </button>
          )}

          <button
            type="button"
            onClick={() => setBestsellerOnly((v) => !v)}
            className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              bestsellerOnly
                ? 'bg-[#1C1C1C] border-[#1C1C1C] text-white'
                : 'bg-white border-slate-200 text-[#494949]'
            }`}
          >
            Bestseller
          </button>
        </div>
      </section>

      {/* Categorized Menu Items */}
      <div className="mt-6 space-y-6">
        {categories.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center">
            <p className="text-sm font-semibold text-[#1C1C1C]">No dishes match your filter</p>
            <button
              type="button"
              onClick={() => {
                setMenuSearch('');
                setVegFilter('all');
                setBestsellerOnly(false);
              }}
              className="mt-3 text-xs font-semibold text-[#E23744] hover:underline"
            >
              Reset menu filters
            </button>
          </div>
        ) : (
          categories.map(([categoryName, items]) => (
            <section key={categoryName} className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                <h2 className="text-base font-bold text-[#1C1C1C]">
                  {categoryName} ({items.length})
                </h2>
              </div>

              <div className="divide-y divide-slate-100">
                {items.map((item) => {
                  const qty = getItemQuantity(item.id);
                  const primaryKey = getPrimaryCartKey(item.id);
                  const hasCustomizations = !!(item.customizations && item.customizations.length > 0);

                  return (
                    <div key={item.id} className="p-5 flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <VegBadge type={item.vegType} size="sm" />
                          {item.isBestseller && (
                            <span className="text-[11px] font-bold text-[#E23744]">
                              Bestseller
                            </span>
                          )}
                        </div>

                        <h3 className="text-[15px] font-bold text-[#1C1C1C] mt-1.5">
                          {item.name}
                        </h3>

                        <p className="text-sm font-bold text-[#1C1C1C] mt-1 tabular-nums">
                          ₹{item.price}
                        </p>

                        <div className="mt-1 flex items-center gap-1.5 text-xs text-[#696969] tabular-nums">
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                          <span className="font-semibold text-[#1C1C1C]">{item.rating}</span>
                          <span>({item.ratingCount})</span>
                        </div>

                        <p className="text-xs text-[#696969] mt-2 leading-relaxed line-clamp-2">
                          {item.description}
                        </p>
                      </div>

                      {/* Dish Thumbnail & ADD Stepper */}
                      <div className="flex flex-col items-center shrink-0 w-28">
                        {item.image && (
                          <div className="w-28 h-24 rounded-xl overflow-hidden bg-slate-100 mb-2">
                            <FoodImage
                              src={item.image}
                              alt={item.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                        )}

                        {qty > 0 && primaryKey ? (
                          <div className="w-full h-10 rounded-xl bg-[#E23744] text-white font-bold text-sm flex items-center justify-between px-1.5 shadow-xs">
                            <button
                              type="button"
                              onClick={() => onUpdateQuantity(primaryKey, -1)}
                              aria-label={`Decrease quantity of ${item.name}`}
                              className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-black/15"
                            >
                              <Minus className="w-4 h-4" />
                            </button>
                            <span className="tabular-nums">{qty}</span>
                            <button
                              type="button"
                              onClick={() =>
                                hasCustomizations
                                  ? setCustomizingItem(item)
                                  : onUpdateQuantity(primaryKey, 1)
                              }
                              aria-label={`Increase quantity of ${item.name}`}
                              className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-black/15"
                            >
                              <Plus className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleAddClick(item)}
                            className="w-full h-10 rounded-xl bg-[#FFF5F6] hover:bg-rose-100 text-[#E23744] border border-[#E23744]/35 font-extrabold text-sm transition-colors active:scale-[0.98]"
                          >
                            ADD +
                          </button>
                        )}

                        {hasCustomizations && (
                          <span className="text-[10px] text-[#696969] mt-1">Customisable</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))
        )}
      </div>

      {/* Floating Bottom View Cart Bar (replaces bottom nav cleanly when in menu view) */}
      {cartSummary.count > 0 && (
        <div className="fixed bottom-3 left-4 right-4 z-40 max-w-4xl mx-auto pb-safe">
          <button
            type="button"
            onClick={onOpenCart}
            className="w-full min-h-[52px] px-5 rounded-2xl bg-[#E23744] hover:bg-[#CB202D] text-white shadow-lg flex items-center justify-between transition-colors active:scale-[0.99]"
          >
            <div className="text-left">
              <p className="text-xs font-medium text-rose-100 tabular-nums">
                {cartSummary.count} {cartSummary.count === 1 ? 'ITEM' : 'ITEMS'} ADDED
              </p>
              <p className="text-base font-extrabold tabular-nums">
                ₹{cartSummary.total} <span className="text-xs font-normal text-rose-100">plus taxes</span>
              </p>
            </div>
            <span className="text-sm font-bold flex items-center gap-1">
              View Cart →
            </span>
          </button>
        </div>
      )}

      <CustomizationModal
        key={customizingItem?.id ?? 'none'}
        item={customizingItem}
        onClose={() => setCustomizingItem(null)}
        onConfirmAdd={(item, selectedLabels, unitPrice) => {
          onAddToCart(item, selectedLabels, unitPrice);
          setCustomizingItem(null);
        }}
      />
    </div>
  );
};
