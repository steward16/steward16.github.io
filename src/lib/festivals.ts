import type { FestivalConfig, FestivalPresetId } from '../types/steward';

export type FestivalParticleKind =
  | 'snow'
  | 'fireworks'
  | 'petals'
  | 'crescent'
  | 'confetti'
  | 'none';

export interface FestivalTheme {
  id: Exclude<FestivalPresetId, 'auto' | 'custom'>;
  name: string;
  shortTag: string;
  greeting: string;
  bannerText: string;
  accentLabel: string;
  defaultDiscountPercent: number;
  bannerBgClass: string;
  bannerBorderClass: string;
  bannerTextClass: string;
  pillClass: string;
  heroGlowClass: string;
  cardAccentClass: string;
  ctaAccentClass: string;
  pageCanvasClass: string;
  garlandBarClass: string;
  kickerTextClass: string;
  surfaceAccentClass: string;
  particleKind: FestivalParticleKind;
  symbol: string;
}

export const FESTIVAL_THEMES: Record<
  Exclude<FestivalPresetId, 'auto' | 'custom'>,
  FestivalTheme
> = {
  none: {
    id: 'none',
    name: 'Standard',
    shortTag: 'Standard',
    greeting: '',
    bannerText: '',
    accentLabel: '',
    defaultDiscountPercent: 0,
    bannerBgClass: '',
    bannerBorderClass: '',
    bannerTextClass: '',
    pillClass: '',
    heroGlowClass: '',
    cardAccentClass: '',
    ctaAccentClass: 'bg-blue-600 hover:bg-blue-700 text-white',
    pageCanvasClass:
      'bg-[#F4F7FB] bg-[radial-gradient(ellipse_at_top_right,_rgba(14,165,233,0.08),_transparent_50%)] dark:bg-[#071120] dark:bg-none',
    garlandBarClass: '',
    kickerTextClass: 'text-cyan-700 dark:text-cyan-400',
    surfaceAccentClass: '',
    particleKind: 'none',
    symbol: '',
  },
  dashain: {
    id: 'dashain',
    name: 'Vijaya Dashami (Dashain)',
    shortTag: 'Dashain Special',
    greeting: 'Happy Dashain from VisionLance & Steward',
    bannerText: 'Subha Vijaya Dashami — Celebrate the festive season with special school subscription savings.',
    accentLabel: 'Dashain Offer',
    defaultDiscountPercent: 25,
    bannerBgClass: 'bg-gradient-to-r from-rose-950 via-red-900 to-amber-900',
    bannerBorderClass: 'border-amber-400/40',
    bannerTextClass: 'text-amber-50',
    pillClass: 'bg-amber-400/20 text-amber-200 border border-amber-300/40',
    heroGlowClass: 'ring-1 ring-amber-400/30',
    cardAccentClass: 'border-rose-400/70 dark:border-amber-500/60',
    ctaAccentClass: 'bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white',
    pageCanvasClass:
      'bg-[#FDF7F4] bg-[radial-gradient(ellipse_at_top_right,_rgba(225,29,72,0.09),_transparent_52%),radial-gradient(ellipse_at_bottom_left,_rgba(245,158,11,0.08),_transparent_52%)] dark:bg-[#140A0E] dark:bg-[radial-gradient(ellipse_at_top_right,_rgba(225,29,72,0.16),_transparent_52%)]',
    garlandBarClass: 'bg-gradient-to-r from-rose-600 via-amber-500 to-rose-600',
    kickerTextClass: 'text-rose-700 dark:text-amber-300',
    surfaceAccentClass:
      'border-rose-200 bg-rose-50/70 dark:border-rose-800/60 dark:bg-rose-950/35',
    particleKind: 'petals',
    symbol: '🪔',
  },
  tihar: {
    id: 'tihar',
    name: 'Tihar / Deepawali (Diwali)',
    shortTag: 'Festival of Lights',
    greeting: 'Happy Tihar & Deepawali',
    bannerText: 'Subha Deepawali — Light up campus administration with Tihar subscription savings.',
    accentLabel: 'Tihar Offer',
    defaultDiscountPercent: 20,
    bannerBgClass: 'bg-gradient-to-r from-amber-950 via-orange-900 to-yellow-900',
    bannerBorderClass: 'border-amber-400/40',
    bannerTextClass: 'text-amber-50',
    pillClass: 'bg-amber-300/20 text-amber-100 border border-amber-300/40',
    heroGlowClass: 'ring-1 ring-amber-400/35',
    cardAccentClass: 'border-amber-500/70 dark:border-amber-400/60',
    ctaAccentClass: 'bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700 text-white',
    pageCanvasClass:
      'bg-[#FEF9EE] bg-[radial-gradient(ellipse_at_top_right,_rgba(245,158,11,0.12),_transparent_52%),radial-gradient(ellipse_at_bottom_left,_rgba(234,88,12,0.08),_transparent_52%)] dark:bg-[#120D05] dark:bg-[radial-gradient(ellipse_at_top_right,_rgba(245,158,11,0.18),_transparent_55%)]',
    garlandBarClass: 'bg-gradient-to-r from-amber-500 via-orange-500 to-yellow-400',
    kickerTextClass: 'text-amber-700 dark:text-amber-300',
    surfaceAccentClass:
      'border-amber-200 bg-amber-50/75 dark:border-amber-800/60 dark:bg-amber-950/35',
    particleKind: 'fireworks',
    symbol: '✨',
  },
  eid: {
    id: 'eid',
    name: 'Eid Mubarak',
    shortTag: 'Eid Mubarak',
    greeting: 'Eid Mubarak from Steward by VisionLance',
    bannerText: 'Eid Mubarak — Enjoy special Eid subscription pricing in NPR for your school workspace.',
    accentLabel: 'Eid Offer',
    defaultDiscountPercent: 20,
    bannerBgClass: 'bg-gradient-to-r from-emerald-950 via-teal-900 to-cyan-950',
    bannerBorderClass: 'border-emerald-400/40',
    bannerTextClass: 'text-emerald-50',
    pillClass: 'bg-emerald-400/20 text-emerald-100 border border-emerald-300/40',
    heroGlowClass: 'ring-1 ring-emerald-400/30',
    cardAccentClass: 'border-emerald-500/70 dark:border-emerald-400/60',
    ctaAccentClass: 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white',
    pageCanvasClass:
      'bg-[#F2FBF7] bg-[radial-gradient(ellipse_at_top_right,_rgba(16,185,129,0.11),_transparent_52%),radial-gradient(ellipse_at_bottom_left,_rgba(245,158,11,0.08),_transparent_50%)] dark:bg-[#061511] dark:bg-[radial-gradient(ellipse_at_top_right,_rgba(16,185,129,0.16),_transparent_52%)]',
    garlandBarClass: 'bg-gradient-to-r from-emerald-600 via-amber-400 to-teal-600',
    kickerTextClass: 'text-emerald-700 dark:text-emerald-300',
    surfaceAccentClass:
      'border-emerald-200 bg-emerald-50/75 dark:border-emerald-800/60 dark:bg-emerald-950/35',
    particleKind: 'crescent',
    symbol: '🌙',
  },
  christmas: {
    id: 'christmas',
    name: 'Christmas Season',
    shortTag: 'Christmas Special',
    greeting: 'Merry Christmas from Steward',
    bannerText: 'Season’s Greetings — Start your 7-day trial and unlock Christmas subscription savings in NPR.',
    accentLabel: 'Christmas Offer',
    defaultDiscountPercent: 20,
    bannerBgClass: 'bg-gradient-to-r from-red-950 via-emerald-950 to-red-950',
    bannerBorderClass: 'border-emerald-400/40',
    bannerTextClass: 'text-emerald-50',
    pillClass: 'bg-red-500/25 text-amber-100 border border-amber-300/40',
    heroGlowClass: 'ring-1 ring-emerald-400/35',
    cardAccentClass: 'border-emerald-500/70 dark:border-red-400/60',
    ctaAccentClass: 'bg-gradient-to-r from-emerald-700 to-red-700 hover:from-emerald-800 hover:to-red-800 text-white',
    pageCanvasClass:
      'bg-[#F5FAF7] bg-[radial-gradient(ellipse_at_top_right,_rgba(22,163,74,0.11),_transparent_50%),radial-gradient(ellipse_at_bottom_left,_rgba(220,38,38,0.08),_transparent_52%)] dark:bg-[#071510] dark:bg-[radial-gradient(ellipse_at_top_right,_rgba(22,163,74,0.16),_transparent_52%),radial-gradient(ellipse_at_bottom_left,_rgba(185,28,28,0.12),_transparent_52%)]',
    garlandBarClass: 'bg-gradient-to-r from-red-600 via-emerald-500 to-amber-400',
    kickerTextClass: 'text-emerald-700 dark:text-emerald-300',
    surfaceAccentClass:
      'border-emerald-200 bg-emerald-50/75 dark:border-emerald-800/60 dark:bg-emerald-950/35',
    particleKind: 'snow',
    symbol: '❄️',
  },
  new_year: {
    id: 'new_year',
    name: 'New Year',
    shortTag: 'New Year Edition',
    greeting: 'Happy New Year',
    bannerText: 'Happy New Year — Begin the new academic term with Steward New Year subscription savings.',
    accentLabel: 'New Year Offer',
    defaultDiscountPercent: 20,
    bannerBgClass: 'bg-gradient-to-r from-slate-950 via-indigo-950 to-amber-950',
    bannerBorderClass: 'border-amber-300/40',
    bannerTextClass: 'text-amber-50',
    pillClass: 'bg-amber-400/20 text-amber-100 border border-amber-300/40',
    heroGlowClass: 'ring-1 ring-amber-300/30',
    cardAccentClass: 'border-indigo-500/70 dark:border-amber-400/60',
    ctaAccentClass: 'bg-gradient-to-r from-indigo-600 to-amber-600 hover:from-indigo-700 hover:to-amber-700 text-white',
    pageCanvasClass:
      'bg-[#F5F7FC] bg-[radial-gradient(ellipse_at_top_right,_rgba(99,102,241,0.10),_transparent_52%),radial-gradient(ellipse_at_bottom_left,_rgba(245,158,11,0.08),_transparent_50%)] dark:bg-[#080E1E] dark:bg-[radial-gradient(ellipse_at_top_right,_rgba(245,158,11,0.14),_transparent_52%)]',
    garlandBarClass: 'bg-gradient-to-r from-indigo-500 via-amber-400 to-indigo-500',
    kickerTextClass: 'text-indigo-700 dark:text-amber-300',
    surfaceAccentClass:
      'border-indigo-200 bg-indigo-50/75 dark:border-indigo-800/60 dark:bg-indigo-950/35',
    particleKind: 'fireworks',
    symbol: '🎆',
  },
  nepali_new_year: {
    id: 'nepali_new_year',
    name: 'Nepali New Year (Baisakh 1)',
    shortTag: 'Nawa Barsha',
    greeting: 'Nawa Barsha Ko Subhakamana',
    bannerText: 'Happy Nepali New Year — Upgrade your school ERP with Nawa Barsha subscription savings.',
    accentLabel: 'Nawa Barsha Offer',
    defaultDiscountPercent: 20,
    bannerBgClass: 'bg-gradient-to-r from-blue-950 via-rose-950 to-amber-950',
    bannerBorderClass: 'border-rose-400/40',
    bannerTextClass: 'text-rose-50',
    pillClass: 'bg-rose-400/20 text-amber-100 border border-amber-300/40',
    heroGlowClass: 'ring-1 ring-rose-400/30',
    cardAccentClass: 'border-rose-500/70 dark:border-rose-400/60',
    ctaAccentClass: 'bg-gradient-to-r from-rose-600 to-blue-700 hover:from-rose-700 hover:to-blue-800 text-white',
    pageCanvasClass:
      'bg-[#F9F6FA] bg-[radial-gradient(ellipse_at_top_right,_rgba(225,29,72,0.09),_transparent_52%),radial-gradient(ellipse_at_bottom_left,_rgba(37,99,235,0.08),_transparent_50%)] dark:bg-[#110B18] dark:bg-[radial-gradient(ellipse_at_top_right,_rgba(225,29,72,0.15),_transparent_52%)]',
    garlandBarClass: 'bg-gradient-to-r from-blue-600 via-rose-500 to-amber-400',
    kickerTextClass: 'text-rose-700 dark:text-rose-300',
    surfaceAccentClass:
      'border-rose-200 bg-rose-50/70 dark:border-rose-800/60 dark:bg-rose-950/35',
    particleKind: 'fireworks',
    symbol: '🇳🇵',
  },
  holi: {
    id: 'holi',
    name: 'Holi / Fagu Purnima',
    shortTag: 'Holi Celebration',
    greeting: 'Happy Holi & Fagu Purnima',
    bannerText: 'Happy Holi — Celebrate colors of learning with special Holi subscription savings in NPR.',
    accentLabel: 'Holi Offer',
    defaultDiscountPercent: 15,
    bannerBgClass: 'bg-gradient-to-r from-fuchsia-950 via-violet-900 to-cyan-950',
    bannerBorderClass: 'border-fuchsia-400/40',
    bannerTextClass: 'text-fuchsia-50',
    pillClass: 'bg-fuchsia-400/20 text-fuchsia-100 border border-fuchsia-300/40',
    heroGlowClass: 'ring-1 ring-fuchsia-400/30',
    cardAccentClass: 'border-fuchsia-500/70 dark:border-cyan-400/60',
    ctaAccentClass: 'bg-gradient-to-r from-fuchsia-600 to-cyan-600 hover:from-fuchsia-700 hover:to-cyan-700 text-white',
    pageCanvasClass:
      'bg-[#FAF5FC] bg-[radial-gradient(ellipse_at_top_right,_rgba(217,70,239,0.09),_transparent_52%),radial-gradient(ellipse_at_bottom_left,_rgba(6,182,212,0.09),_transparent_50%)] dark:bg-[#120A1C] dark:bg-[radial-gradient(ellipse_at_top_right,_rgba(217,70,239,0.15),_transparent_52%)]',
    garlandBarClass: 'bg-gradient-to-r from-fuchsia-500 via-amber-400 to-cyan-400',
    kickerTextClass: 'text-fuchsia-700 dark:text-fuchsia-300',
    surfaceAccentClass:
      'border-fuchsia-200 bg-fuchsia-50/70 dark:border-fuchsia-800/60 dark:bg-fuchsia-950/35',
    particleKind: 'confetti',
    symbol: '🎨',
  },
};

export function detectSeasonalFestival(date = new Date()): Exclude<FestivalPresetId, 'auto' | 'custom'> {
  const month = date.getMonth() + 1; // 1-12
  const day = date.getDate();

  // New Year window: Dec 30 - Jan 3
  if ((month === 12 && day >= 30) || (month === 1 && day <= 3)) {
    return 'new_year';
  }
  // Holi window: Mar 3 - Mar 5
  if (month === 3 && day >= 3 && day <= 5) {
    return 'holi';
  }
  // Nepali New Year (Baisakh 1): Apr 13 - Apr 15
  if (month === 4 && day >= 13 && day <= 15) {
    return 'nepali_new_year';
  }
  // Dashain window: Oct 16 - Oct 23
  if (month === 10 && day >= 16 && day <= 23) {
    return 'dashain';
  }
  // Tihar / Deepawali window: Nov 5 - Nov 10
  if (month === 11 && day >= 5 && day <= 10) {
    return 'tihar';
  }
  // Christmas seasonal window: Dec 1 - Dec 27
  if (month === 12 && day <= 27) {
    return 'christmas';
  }
  return 'none';
}

export const DEFAULT_FESTIVAL_CONFIG: FestivalConfig = {
  id: 'festivalConfig',
  mode: 'auto',
  preset: 'auto',
  customName: '',
  customGreeting: '',
  customBadge: '',
  discountPercent: 20,
  bannerEnabled: true,
  updatedAt: new Date().toISOString(),
};

export interface EffectiveFestivalState {
  active: boolean;
  theme: FestivalTheme;
  festivalId: string;
  festivalName: string;
  greeting: string;
  bannerText: string;
  badgeLabel: string;
  discountPercent: number;
  bannerEnabled: boolean;
}

export function clampFestivalDiscount(raw: number | undefined): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(50, Math.round(n));
}

export function getEffectiveFestivalState(
  config: FestivalConfig | null | undefined,
  now = new Date()
): EffectiveFestivalState {
  const cfg = config || DEFAULT_FESTIVAL_CONFIG;
  if (cfg.mode === 'off' || cfg.preset === 'none') {
    return {
      active: false,
      theme: FESTIVAL_THEMES.none,
      festivalId: 'none',
      festivalName: 'Standard',
      greeting: '',
      bannerText: '',
      badgeLabel: '',
      discountPercent: 0,
      bannerEnabled: false,
    };
  }

  let resolvedKey: Exclude<FestivalPresetId, 'auto' | 'custom'> = 'none';
  if (cfg.mode === 'auto' || cfg.preset === 'auto') {
    resolvedKey = detectSeasonalFestival(now);
  } else if (cfg.preset === 'custom') {
    resolvedKey = 'new_year';
  } else {
    resolvedKey = cfg.preset;
  }

  if (resolvedKey === 'none') {
    return {
      active: false,
      theme: FESTIVAL_THEMES.none,
      festivalId: 'none',
      festivalName: 'Standard',
      greeting: '',
      bannerText: '',
      badgeLabel: '',
      discountPercent: 0,
      bannerEnabled: false,
    };
  }

  const theme = FESTIVAL_THEMES[resolvedKey];
  const discountPercent = clampFestivalDiscount(
    cfg.mode === 'auto' && (!config || config.discountPercent === undefined)
      ? theme.defaultDiscountPercent
      : cfg.discountPercent
  );

  const isCustom = cfg.preset === 'custom';
  const festivalName = (isCustom && cfg.customName?.trim()) || theme.name;
  const greeting = (isCustom && cfg.customGreeting?.trim()) || theme.greeting;
  const badgeLabel =
    (isCustom && cfg.customBadge?.trim()) ||
    (discountPercent > 0 ? `${theme.shortTag} · ${discountPercent}% OFF` : theme.shortTag);
  const bannerText =
    (isCustom && cfg.customGreeting?.trim()
      ? `${cfg.customGreeting.trim()}${discountPercent > 0 ? ` — Save ${discountPercent}% on Steward NPR subscriptions.` : ''}`
      : theme.bannerText);

  return {
    active: true,
    theme,
    festivalId: isCustom ? 'custom' : resolvedKey,
    festivalName,
    greeting,
    bannerText,
    badgeLabel,
    discountPercent,
    bannerEnabled: cfg.bannerEnabled !== false,
  };
}

export function computeFestivalPricing(
  baseAmountNpr: number,
  discountPercent: number
): {
  baseAmountNpr: number;
  discountPercent: number;
  discountAmountNpr: number;
  finalAmountNpr: number;
} {
  const safeBase = Math.max(0, Math.round(Number(baseAmountNpr) || 0));
  const safePct = clampFestivalDiscount(discountPercent);
  const finalAmountNpr = Math.max(0, Math.round((safeBase * (100 - safePct)) / 100));
  return {
    baseAmountNpr: safeBase,
    discountPercent: safePct,
    discountAmountNpr: safeBase - finalAmountNpr,
    finalAmountNpr,
  };
}
