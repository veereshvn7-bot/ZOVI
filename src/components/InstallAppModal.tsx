import React, { useState } from 'react';
import { Check, Copy, Download, MoreVertical, Smartphone, X } from 'lucide-react';

interface InstallAppModalProps {
  isOpen: boolean;
  onClose: () => void;
  isInstallable: boolean;
  onNativeInstall: () => Promise<'installed' | 'dismissed' | 'unavailable'>;
}

export const InstallAppModal: React.FC<InstallAppModalProps> = ({
  isOpen,
  onClose,
  isInstallable,
  onNativeInstall,
}) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const appUrl = typeof window !== 'undefined' ? window.location.origin : '';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored silently
    }
  };

  const handleInstallClick = async () => {
    const result = await onNativeInstall();
    if (result === 'installed') {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-modal-title"
    >
      <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl p-6 shadow-xl border border-slate-200/80">
        <div className="w-10 h-1.5 bg-slate-200 rounded-full mx-auto mb-4 sm:hidden" />

        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[#E23744] flex items-center justify-center text-white font-display font-extrabold italic text-xl shrink-0">
              ZOvi
            </div>
            <div>
              <h3 id="install-modal-title" className="text-lg font-bold text-[#1C1C1C]">
                Install ZOvi Android App
              </h3>
              <p className="text-xs text-[#696969] mt-0.5">
                Made exclusively for Android · Full-screen APK experience
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 transition-colors"
            aria-label="Close install guide"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isInstallable ? (
          <div className="mt-5 space-y-4">
            <p className="text-sm text-[#494949] leading-relaxed">
              ZOvi is ready to install directly on your Android mobile phone as a standalone Android app with instant launch and offline menu access.
            </p>
            <button
              onClick={handleInstallClick}
              className="w-full min-h-[48px] rounded-xl bg-[#E23744] hover:bg-[#CB202D] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors active:scale-[0.99]"
            >
              <Download className="w-4 h-4" />
              Install ZOvi on Android
            </button>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <div className="space-y-2.5 bg-slate-50 rounded-xl p-4 border border-slate-200/70 text-sm text-[#494949]">
              <div className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-[#E23744]/10 text-[#E23744] font-semibold text-xs flex items-center justify-center shrink-0 mt-0.5">1</span>
                <span>
                  Open ZOvi in <strong>Google Chrome</strong> on your Android mobile phone.
                </span>
              </div>
              <div className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-[#E23744]/10 text-[#E23744] font-semibold text-xs flex items-center justify-center shrink-0 mt-0.5">2</span>
                <span className="flex flex-wrap items-center gap-1">
                  Tap the <MoreVertical className="w-4 h-4 text-[#1C1C1C] inline" /> <strong>3-dot Chrome menu</strong> in the top right.
                </span>
              </div>
              <div className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-[#E23744]/10 text-[#E23744] font-semibold text-xs flex items-center justify-center shrink-0 mt-0.5">3</span>
                <span>
                  Select <strong>Install app</strong> (or <strong>Add to Home screen</strong>) to install ZOvi on Android.
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex-1 min-w-0 px-3 py-2.5 rounded-xl bg-slate-100 text-xs text-slate-600 truncate font-mono">
                {appUrl}
              </div>
              <button
                onClick={handleCopy}
                className="min-h-[44px] px-4 rounded-xl bg-[#1C1C1C] hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy Link'}
              </button>
            </div>
          </div>
        )}

        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-[#696969]">
          <span className="flex items-center gap-1.5">
            <Smartphone className="w-3.5 h-3.5 text-[#E23744]" />
            Android Only · WebAPK Ready
          </span>
          <span>Offline Ready</span>
        </div>
      </div>
    </div>
  );
};
