import React from 'react';
import { Clock, Heart, Star } from 'lucide-react';
import { Restaurant } from '../types';
import { FoodImage } from './FoodImage';

interface RestaurantCardProps {
  restaurant: Restaurant;
  isFavorite: boolean;
  onToggleFavorite: (id: string, e: React.MouseEvent) => void;
  onSelect: (restaurant: Restaurant) => void;
}

export const RestaurantCard: React.FC<RestaurantCardProps> = ({
  restaurant,
  isFavorite,
  onToggleFavorite,
  onSelect,
}) => {
  return (
    <article
      onClick={() => onSelect(restaurant)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(restaurant);
        }
      }}
      tabIndex={0}
      role="button"
      aria-label={`Open ${restaurant.name} menu`}
      className="group bg-white rounded-2xl border border-slate-200/80 overflow-hidden cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-2 focus-visible:outline-[#E23744]"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-slate-100">
        <FoodImage
          src={restaurant.image}
          alt={restaurant.name}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent pointer-events-none" />

        <button
          type="button"
          onClick={(e) => onToggleFavorite(restaurant.id, e)}
          aria-label={isFavorite ? `Remove ${restaurant.name} from favourites` : `Save ${restaurant.name} to favourites`}
          className="absolute top-2.5 right-2.5 min-w-[44px] min-h-[44px] rounded-full bg-black/35 backdrop-blur-xs flex items-center justify-center text-white hover:bg-black/55 transition-colors"
        >
          <Heart
            className={`w-5 h-5 transition-colors ${
              isFavorite ? 'fill-[#E23744] text-[#E23744]' : 'text-white'
            }`}
          />
        </button>

        <div className="absolute bottom-3 left-3.5 right-3.5 flex items-end justify-between gap-2 text-white">
          <div className="min-w-0">
            <p className="text-sm font-extrabold tracking-tight leading-tight drop-shadow-xs">
              {restaurant.offerHeadline}
            </p>
            <p className="text-[11px] text-white/85 truncate mt-0.5">
              {restaurant.offerSubtext}
            </p>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-semibold bg-white/95 text-[#1C1C1C] px-2 py-1 rounded-lg tabular-nums shrink-0">
            <Clock className="w-3 h-3 text-[#24963F]" />
            {restaurant.deliveryMins} mins
          </span>
        </div>
      </div>

      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-base font-bold text-[#1C1C1C] leading-snug truncate">
            {restaurant.name}
          </h3>
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#24963F] text-white text-xs font-bold tabular-nums shrink-0">
            {restaurant.rating.toFixed(1)}
            <Star className="w-3 h-3 fill-white" />
          </span>
        </div>

        <div className="mt-1.5 flex items-center justify-between gap-2 text-[13px] text-[#696969]">
          <p className="truncate">
            {restaurant.cuisines.join(' · ')}
          </p>
          <span className="tabular-nums shrink-0 font-medium text-[#494949]">
            ₹{restaurant.priceForOne} for one
          </span>
        </div>

        <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-[#696969]">
          <span>
            {restaurant.area} · {restaurant.distanceKm} km
          </span>
          {restaurant.pureVeg ? (
            <span className="text-[#24963F] font-medium">Pure Veg</span>
          ) : (
            <span>{restaurant.ratingCountText} ratings</span>
          )}
        </div>
      </div>
    </article>
  );
};
