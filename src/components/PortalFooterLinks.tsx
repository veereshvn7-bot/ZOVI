import React from 'react';
import { PortalKey } from '../types';

interface PortalFooterLinksProps {
  activePortal: PortalKey;
  onNavigatePortal: (portal: PortalKey) => void;
}

const PORTALS: { key: PortalKey; label: string; href: string }[] = [
  { key: 'customer', label: 'Customer App', href: '/' },
  { key: 'admin', label: 'Admin Portal', href: '/admin' },
  { key: 'partner', label: 'Delivery Partner', href: '/partner' },
];

export const PortalFooterLinks: React.FC<PortalFooterLinksProps> = ({
  activePortal,
  onNavigatePortal,
}) => {
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs">
      {PORTALS.map((p, idx) => {
        const isActive = p.key === activePortal;
        return (
          <React.Fragment key={p.key}>
            {idx > 0 && (
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
            )}
            <a
              href={p.href}
              onClick={(e) => {
                e.preventDefault();
                onNavigatePortal(p.key);
              }}
              className={`whitespace-nowrap transition-colors ${
                isActive
                  ? 'font-bold text-[#1C1C1C] cursor-default'
                  : 'font-medium text-[#494949] hover:text-[#E23744] hover:underline'
              }`}
            >
              {p.label}
            </a>
          </React.Fragment>
        );
      })}
    </div>
  );
};
