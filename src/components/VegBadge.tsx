import React from 'react';
import { VegType } from '../types';

interface VegBadgeProps {
  type: VegType;
  size?: 'sm' | 'md';
}

export const VegBadge: React.FC<VegBadgeProps> = ({ type, size = 'md' }) => {
  const boxSize = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';
  const isVeg = type === 'veg';

  return (
    <span
      className={`inline-flex items-center justify-center ${boxSize} border-[1.5px] rounded-[3px] shrink-0 ${
        isVeg ? 'border-[#24963F]' : 'border-[#B44332]'
      }`}
      aria-label={isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
      title={isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
    >
      {isVeg ? (
        <span className="w-2 h-2 rounded-full bg-[#24963F]" />
      ) : (
        <svg viewBox="0 0 10 10" className="w-2.5 h-2.5 fill-[#B44332]" aria-hidden="true">
          <polygon points="5,1.5 9,8.5 1,8.5" />
        </svg>
      )}
    </span>
  );
};
