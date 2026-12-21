import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { InstallAppModal } from './InstallAppModal';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'primary';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'compact' }) => {
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [showModal, setShowModal] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const outcome = await install();
      if (outcome === 'unavailable') {
        setShowModal(true);
      }
    } else {
      setShowModal(true);
    }
  };

  return (
    <>
      {variant === 'primary' ? (
        <button
          onClick={handleClick}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-[#E23744] hover:bg-[#CB202D] text-white text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 active:scale-[0.98]"
        >
          <Download className="w-4 h-4" />
          Install Android App
        </button>
      ) : (
        <button
          onClick={handleClick}
          className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#FFF5F6] hover:bg-rose-100/80 text-[#E23744] border border-[#E23744]/20 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          Android App
        </button>
      )}

      <InstallAppModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        isInstallable={isInstallable}
        onNativeInstall={install}
      />
    </>
  );
};
