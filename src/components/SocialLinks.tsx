import React, { useId } from 'react';

export const VISIONLANCE_INSTAGRAM_URL =
  'https://www.instagram.com/visionlance?lqvp=MWVncWJmZ3VzdTQzZA==';
export const STEWARD_INSTAGRAM_URL =
  'https://www.instagram.com/steward.visionlance?lqvp=MTVzaGlkOW5jMGFneA==';
export const VISIONLANCE_YOUTUBE_URL =
  'https://youtube.com/@visionlance?si=gzUaAH6QvHe8CybM';

export const InstagramLogo: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => {
  const gradId = useId();
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <defs>
        <linearGradient id={gradId} x1="2" y1="22" x2="22" y2="2" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F58529" />
          <stop offset="35%" stopColor="#DD2A7B" />
          <stop offset="70%" stopColor="#8134AF" />
          <stop offset="100%" stopColor="#515BD4" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="20" height="20" rx="5.5" fill={`url(#${gradId})`} />
      <rect x="5.2" y="5.2" width="13.6" height="13.6" rx="3.8" stroke="#FFFFFF" strokeWidth="1.6" />
      <circle cx="12" cy="12" r="3.2" stroke="#FFFFFF" strokeWidth="1.6" />
      <circle cx="16.3" cy="7.7" r="1.05" fill="#FFFFFF" />
    </svg>
  );
};

export const YouTubeLogo: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className={`shrink-0 ${className}`}
  >
    <rect x="1.5" y="4.5" width="21" height="15" rx="4.2" fill="#FF0000" />
    <path d="M10 8.8L16 12L10 15.2V8.8Z" fill="#FFFFFF" />
  </svg>
);

interface VisionLanceSocialLinksProps {
  compact?: boolean;
  vertical?: boolean;
  className?: string;
}

export const VisionLanceSocialLinks: React.FC<VisionLanceSocialLinksProps> = ({
  compact = false,
  vertical = false,
  className = '',
}) => {
  return (
    <div
      className={`${
        vertical ? 'flex flex-col gap-2' : 'flex flex-wrap items-center gap-2.5'
      } ${className}`}
    >
      <a
        href={STEWARD_INSTAGRAM_URL}
        target="_blank"
        rel="noreferrer"
        aria-label="Steward on Instagram @steward.visionlance"
        className={`inline-flex items-center gap-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/80 hover:border-pink-400 dark:hover:border-pink-500 text-slate-800 dark:text-slate-100 font-semibold transition-colors ${
          vertical
            ? 'w-full px-3 py-2 text-xs justify-between'
            : compact
              ? 'px-2.5 py-1.5 text-[11px]'
              : 'px-3 py-1.5 text-xs'
        }`}
      >
        <span className="inline-flex items-center gap-2 min-w-0">
          <InstagramLogo className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
          <span className="truncate">
            {vertical ? 'Steward Instagram' : '@steward.visionlance'}
          </span>
        </span>
        {vertical && (
          <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400 shrink-0">
            @steward.visionlance
          </span>
        )}
      </a>
      <a
        href={VISIONLANCE_INSTAGRAM_URL}
        target="_blank"
        rel="noreferrer"
        aria-label="VisionLance on Instagram @visionlance"
        className={`inline-flex items-center gap-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/80 hover:border-pink-400 dark:hover:border-pink-500 text-slate-800 dark:text-slate-100 font-semibold transition-colors ${
          vertical
            ? 'w-full px-3 py-2 text-xs justify-between'
            : compact
              ? 'px-2.5 py-1.5 text-[11px]'
              : 'px-3 py-1.5 text-xs'
        }`}
      >
        <span className="inline-flex items-center gap-2 min-w-0">
          <InstagramLogo className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
          <span className="truncate">
            {vertical ? 'VisionLance Instagram' : '@visionlance'}
          </span>
        </span>
        {vertical && (
          <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400 shrink-0">
            @visionlance
          </span>
        )}
      </a>
      <a
        href={VISIONLANCE_YOUTUBE_URL}
        target="_blank"
        rel="noreferrer"
        aria-label="VisionLance and Steward on YouTube @visionlance"
        className={`inline-flex items-center gap-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/80 hover:border-red-400 dark:hover:border-red-500 text-slate-800 dark:text-slate-100 font-semibold transition-colors ${
          vertical
            ? 'w-full px-3 py-2 text-xs justify-between'
            : compact
              ? 'px-2.5 py-1.5 text-[11px]'
              : 'px-3 py-1.5 text-xs'
        }`}
      >
        <span className="inline-flex items-center gap-2 min-w-0">
          <YouTubeLogo className={compact ? 'w-4 h-3.5' : 'w-4 h-4'} />
          <span className="truncate">
            {vertical ? 'VisionLance YouTube' : '@visionlance'}
          </span>
        </span>
        {vertical && (
          <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400 shrink-0">
            @VisionLance
          </span>
        )}
      </a>
    </div>
  );
};

