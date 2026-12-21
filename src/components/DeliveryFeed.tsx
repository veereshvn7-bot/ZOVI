import React, { useMemo, useState } from 'react';
import { ChevronDown, MapPin, Search, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { CUISINE_CATEGORIES } from '../constants/restaurants';
import { Restaurant, SavedAddress } from '../types';
import { RestaurantCard } from './RestaurantCard';
import { FoodImage } from './FoodImage';

interface DeliveryFeedProps {
  restaurants: Restaurant[];
  selectedAddress: SavedAddress;
  onOpenAddressSheet: () => void;
  favorites: string[];
  onToggleFavorite: (id: string, e: React.MouseEvent) => void;
  onSelectRestaurant: (restaurant: Restaurant) => void;
}

type SortOption = 'relevance' | 'rating' | 'fastest' | 'cost_low';

export const DeliveryFeed: React.FC<DeliveryFeedProps> = ({
  restaurants,
  selectedAddress,
  onOpenAddressSheet,
  favorites,
  onToggleFavorite,
  onSelectRestaurant,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCuisine, setSelectedCuisine] = useState<string>('All');
  const [pureVegOnly, setPureVegOnly] = useState(false);
  const [rating45Plus, setRating45Plus] = useState(false);
  const [under25Mins, setUnder25Mins] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('relevance');

  const filteredRestaurants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = restaurants.filter((r) => {
      if (pureVegOnly && !r.pureVeg) return false;
      if (rating45Plus && r.rating < 4.5) return false;
      if (under25Mins && r.deliveryMins > 25) return false;
      if (selectedCuisine !== 'All' && r.primaryCategory !== selectedCuisine && !r.cuisines.includes(selectedCuisine)) {
        return false;
      }
      if (q) {
        const matchesName = r.name.toLowerCase().includes(q);
        const matchesCuisine = r.cuisines.some((c) => c.toLowerCase().includes(q));
        const matchesMenu = r.menu.some((m) => m.name.toLowerCase().includes(q));
        if (!matchesName && !matchesCuisine && !matchesMenu) return false;
      }
      return true;
    });

    if (sortBy === 'rating') {
      return [...list].sort((a, b) => b.rating - a.rating);
    }
    if (sortBy === 'fastest') {
      return [...list].sort((a, b) => a.deliveryMins - b.deliveryMins);
    }
    if (sortBy === 'cost_low') {
      return [...list].sort((a, b) => a.priceForOne - b.priceForOne);
    }
    return list;
  }, [restaurants, searchQuery, selectedCuisine, pureVegOnly, rating45Plus, under25Mins, sortBy]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    selectedCuisine !== 'All' ||
    pureVegOnly ||
    rating45Plus ||
    under25Mins ||
    sortBy !== 'relevance';

  const resetAllFilters = () => {
    setSearchQuery('');
    setSelectedCuisine('All');
    setPureVegOnly(false);
    setRating45Plus(false);
    setUnder25Mins(false);
    setSortBy('relevance');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-28 lg:pb-12">
      {/* Location & Search Toolbar */}
      <section className="pt-3 pb-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onOpenAddressSheet}
            className="min-h-[44px] flex items-center gap-2 text-left group rounded-xl px-1 -ml-1 hover:bg-slate-100/80 transition-colors"
          >
            <MapPin className="w-5 h-5 text-[#E23744] shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <span className="text-sm font-bold text-[#1C1C1C]">{selectedAddress.label}</span>
                <ChevronDown className="w-4 h-4 text-[#1C1C1C]" />
              </div>
              <p className="text-xs text-[#696969] truncate max-w-[230px] sm:max-w-md">
                {selectedAddress.line1}
              </p>
            </div>
          </button>

          {/* Pure Veg Toggle */}
          <button
            type="button"
            role="switch"
            aria-checked={pureVegOnly}
            onClick={() => setPureVegOnly((prev) => !prev)}
            className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
              pureVegOnly
                ? 'bg-emerald-50 border-[#24963F] text-[#24963F]'
                : 'bg-white border-slate-200 text-[#494949] hover:bg-slate-50'
            }`}
          >
            <span
              className={`w-8 h-4.5 rounded-full p-0.5 transition-colors flex items-center ${
                pureVegOnly ? 'bg-[#24963F]' : 'bg-slate-300'
              }`}
            >
              <span
                className={`w-3.5 h-3.5 rounded-full bg-white transition-transform ${
                  pureVegOnly ? 'translate-x-3.5' : 'translate-x-0'
                }`}
              />
            </span>
            Veg Mode
          </button>
        </div>

        {/* Search Bar */}
        <div className="relative">
          <Search className="w-4.5 h-4.5 text-[#E23744] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search biryani, butter chicken, pizza, or restaurant..."
            aria-label="Search restaurants and dishes"
            className="w-full h-12 pl-11 pr-11 rounded-2xl bg-white border border-slate-200/90 text-sm text-[#1C1C1C] placeholder:text-[#767676] focus:outline-none focus:border-[#E23744] focus:ring-2 focus:ring-[#E23744]/15"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </section>

      {/* Single Focal Hero Banner (Only when not actively searching) */}
      {!searchQuery.trim() && (
        <section className="mb-6">
          <div className="relative overflow-hidden rounded-2xl bg-[#1C1C1C] text-white grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center">
              <p className="text-xs font-semibold text-rose-300 tracking-wide">
                ZOvi Express · Indiranagar & Koramangala
              </p>
              <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-balance leading-tight">
                Hot meals delivered in 25 minutes or less.
              </h1>
              <p className="mt-2 text-sm text-slate-300 max-w-lg">
                Save flat ₹100 on your first royal biryani or butter chicken order above ₹299 with code <strong className="text-white">ZOVI100</strong>.
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const target = restaurants[0];
                    if (target) onSelectRestaurant(target);
                  }}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#E23744] hover:bg-[#CB202D] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors active:scale-[0.98]"
                >
                  <Sparkles className="w-4 h-4" />
                  Order Royal Biryani
                </button>
              </div>
            </div>
            <div className="lg:col-span-5 relative min-h-[180px] sm:min-h-[220px]">
              <FoodImage
                src={restaurants[0]?.image}
                alt="Hyderabadi Dum Biryani Special"
                className="w-full h-full object-cover lg:absolute lg:inset-0"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#1C1C1C] via-[#1C1C1C]/30 to-transparent hidden lg:block" />
            </div>
          </div>
        </section>
      )}

      {/* Cuisine Categories Scroller */}
      <section className="mb-5" aria-label="Explore cuisines">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base sm:text-lg font-bold text-[#1C1C1C]">
            Eat what makes you happy
          </h2>
          {selectedCuisine !== 'All' && (
            <button
              type="button"
              onClick={() => setSelectedCuisine('All')}
              className="text-xs font-semibold text-[#E23744] hover:underline"
            >
              Show all
            </button>
          )}
        </div>

        <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1">
          {CUISINE_CATEGORIES.map((cat) => {
            const active = selectedCuisine === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCuisine(cat.id)}
                className={`min-h-[44px] px-4 py-2 rounded-xl border text-left transition-all whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#E23744] border-[#E23744] text-white shadow-xs'
                    : 'bg-white border-slate-200 text-[#1C1C1C] hover:border-slate-300'
                }`}
              >
                <span className="block text-sm font-semibold leading-tight">{cat.label}</span>
                <span
                  className={`block text-[11px] mt-0.5 ${
                    active ? 'text-rose-100' : 'text-[#696969]'
                  }`}
                >
                  {cat.subtitle}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Quick Filters & Sort */}
      <section className="mb-5 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1" aria-label="Restaurant filters">
        <div className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl bg-white border border-slate-200 text-xs font-medium text-[#494949] shrink-0">
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#696969]" />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            aria-label="Sort restaurants"
            className="bg-transparent text-xs font-semibold text-[#1C1C1C] focus:outline-none cursor-pointer"
          >
            <option value="relevance">Sort: Relevance</option>
            <option value="rating">Rating: High to Low</option>
            <option value="fastest">Delivery Time: Fastest</option>
            <option value="cost_low">Cost: Low to High</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => setRating45Plus((v) => !v)}
          className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
            rating45Plus
              ? 'bg-[#1C1C1C] border-[#1C1C1C] text-white'
              : 'bg-white border-slate-200 text-[#494949] hover:bg-slate-50'
          }`}
        >
          Rating 4.5+
        </button>

        <button
          type="button"
          onClick={() => setUnder25Mins((v) => !v)}
          className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
            under25Mins
              ? 'bg-[#1C1C1C] border-[#1C1C1C] text-white'
              : 'bg-white border-slate-200 text-[#494949] hover:bg-slate-50'
          }`}
        >
          Under 25 mins
        </button>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={resetAllFilters}
            className="min-h-[40px] px-3 rounded-xl text-xs font-semibold text-[#E23744] hover:bg-rose-50 whitespace-nowrap shrink-0 transition-colors"
          >
            Clear all
          </button>
        )}
      </section>

      {/* Restaurant Grid */}
      <section aria-label="Restaurants near you">
        <div className="flex items-baseline justify-between mb-4">
          <h2 className="text-lg sm:text-xl font-bold text-[#1C1C1C]">
            {filteredRestaurants.length}{' '}
            {filteredRestaurants.length === 1 ? 'restaurant' : 'restaurants'} delivering near you
          </h2>
        </div>

        {filteredRestaurants.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center">
            <p className="text-base font-bold text-[#1C1C1C]">No matching restaurants found</p>
            <p className="text-sm text-[#696969] mt-1">
              Try turning off Veg Mode or clearing your search query.
            </p>
            <button
              type="button"
              onClick={resetAllFilters}
              className="mt-4 min-h-[44px] px-5 py-2 rounded-xl bg-[#E23744] hover:bg-[#CB202D] text-white text-sm font-semibold transition-colors"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredRestaurants.map((restaurant) => (
              <RestaurantCard
                key={restaurant.id}
                restaurant={restaurant}
                isFavorite={favorites.includes(restaurant.id)}
                onToggleFavorite={onToggleFavorite}
                onSelect={onSelectRestaurant}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
