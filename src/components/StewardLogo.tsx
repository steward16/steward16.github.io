import React, { useEffect, useState } from 'react';

const BASE = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');

export const STEWARD_ICON_PATH = `${BASE}assets/aistudio/file_00000000551081faaf0e4e51e1d4916f_41feb6a7.png`;
export const STEWARD_LOGO_PATH = `${BASE}assets/aistudio/file_00000000fcb88208bf84e1fc12d5b376_ff67d8f5.png`;
export const STEWARD_ESEWA_QR_PATH = `${BASE}assets/aistudio/IMG_20261202_190043_f000d38b.png`;

interface StewardLogoProps {
  className?: string;
  size?: number;
}

export const StewardMark: React.FC<StewardLogoProps> = ({ className = '', size = 32 }) => {
  return (
    <div
      style={{ width: size, height: size }}
      className={`rounded-lg overflow-hidden bg-[#061021] border border-slate-200/80 dark:border-slate-700/70 shadow-xs shrink-0 flex items-center justify-center ${className}`}
    >
      <img
        src={STEWARD_ICON_PATH}
        alt="Steward Icon"
        className="w-full h-full object-cover"
      />
    </div>
  );
};

export const StewardFullLogo: React.FC<{ className?: string }> = ({ className = '' }) => {
  return (
    <img
      src={STEWARD_LOGO_PATH}
      alt="Steward — Simplifying School Management."
      className={`rounded-xl object-cover border border-slate-200/80 dark:border-slate-800 ${className}`}
    />
  );
};

export const StewardLoadingScreen: React.FC<{
  message?: string;
  onFallbackAction?: () => void;
  fallbackLabel?: string;
}> = ({
  message = 'Loading Steward...',
  onFallbackAction,
  fallbackLabel = 'Continue to Home',
}) => {
  const [showFallback, setShowFallback] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setShowFallback(true), 4000);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#F4F7FB] dark:bg-[#071120] px-6 py-12">
      <div className="w-full max-w-sm p-8 rounded-2xl bg-white dark:bg-[#0E1A2F] border border-slate-200/90 dark:border-slate-800 shadow-[0_8px_28px_rgba(15,23,42,0.06)] dark:shadow-none flex flex-col items-center space-y-5 text-center">
        <StewardFullLogo className="w-60 h-auto shadow-sm" />
        <div className="w-48 h-1 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div className="h-full w-1/2 bg-gradient-to-r from-blue-600 to-cyan-400 rounded-full animate-pulse" />
        </div>
        <p className="text-xs font-medium text-slate-600 dark:text-slate-400">{message}</p>
        {showFallback && onFallbackAction && (
          <button
            type="button"
            onClick={onFallbackAction}
            className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {fallbackLabel}
          </button>
        )}
      </div>
    </div>
  );
};
