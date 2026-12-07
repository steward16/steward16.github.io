import React, { useEffect, useState } from 'react';
import type { EffectiveFestivalState } from '../lib/festivals';

interface FestivalAtmosphereProps {
  festival: EffectiveFestivalState;
}

const FALLING_PARTICLES = [
  { left: '2%', delay: '-1.1s', duration: '8.8s', size: 18, drift: '20px', crystal: true },
  { left: '6%', delay: '-4.2s', duration: '11.2s', size: 9, drift: '-22px', crystal: false },
  { left: '10%', delay: '-7.0s', duration: '9.6s', size: 15, drift: '18px', crystal: true },
  { left: '14%', delay: '-2.3s', duration: '12.4s', size: 8, drift: '-16px', crystal: false },
  { left: '19%', delay: '-5.8s', duration: '10.2s', size: 17, drift: '24px', crystal: true },
  { left: '24%', delay: '-0.5s', duration: '13.0s', size: 10, drift: '-20px', crystal: false },
  { left: '28%', delay: '-8.4s', duration: '9.4s', size: 16, drift: '16px', crystal: true },
  { left: '33%', delay: '-3.1s', duration: '11.8s', size: 8, drift: '-24px', crystal: false },
  { left: '38%', delay: '-6.5s', duration: '10.6s', size: 19, drift: '22px', crystal: true },
  { left: '43%', delay: '-1.7s', duration: '12.2s', size: 9, drift: '-18px', crystal: false },
  { left: '48%', delay: '-9.1s', duration: '9.8s', size: 15, drift: '15px', crystal: true },
  { left: '53%', delay: '-4.7s', duration: '11.4s', size: 10, drift: '-20px', crystal: false },
  { left: '58%', delay: '-2.9s', duration: '10.0s', size: 18, drift: '24px', crystal: true },
  { left: '63%', delay: '-7.6s', duration: '12.6s', size: 8, drift: '-15px', crystal: false },
  { left: '68%', delay: '-0.9s', duration: '9.2s', size: 16, drift: '19px', crystal: true },
  { left: '73%', delay: '-5.2s', duration: '11.9s', size: 9, drift: '-22px', crystal: false },
  { left: '78%', delay: '-8.8s', duration: '10.4s', size: 17, drift: '21px', crystal: true },
  { left: '83%', delay: '-3.5s', duration: '12.8s', size: 10, drift: '-17px', crystal: false },
  { left: '88%', delay: '-6.1s', duration: '9.5s', size: 15, drift: '16px', crystal: true },
  { left: '92%', delay: '-1.4s', duration: '11.6s', size: 8, drift: '-19px', crystal: false },
  { left: '96%', delay: '-4.9s', duration: '10.1s', size: 16, drift: '14px', crystal: true },
  { left: '50%', delay: '-2.0s', duration: '13.5s', size: 11, drift: '26px', crystal: false },
];

const FIREWORK_BURSTS = [
  { left: '8%', top: '14%', size: 118, delay: '0s', duration: '3.9s', color: '#F59E0B', core: '#FEF08A' },
  { left: '80%', top: '16%', size: 132, delay: '-1.3s', duration: '4.4s', color: '#FB7185', core: '#FDE047' },
  { left: '22%', top: '36%', size: 100, delay: '-2.5s', duration: '3.7s', color: '#38BDF8', core: '#E0F2FE' },
  { left: '68%', top: '38%', size: 120, delay: '-0.7s', duration: '4.2s', color: '#FBBF24', core: '#FFFBEB' },
  { left: '46%', top: '15%', size: 108, delay: '-3.0s', duration: '4.5s', color: '#F97316', core: '#FEF08A' },
  { left: '86%', top: '54%', size: 96, delay: '-1.9s', duration: '4.0s', color: '#A855F7', core: '#FCE7F3' },
  { left: '14%', top: '62%', size: 94, delay: '-2.8s', duration: '4.3s', color: '#10B981', core: '#FEF08A' },
];

const FIREWORK_EMBERS = [
  { left: '10%', delay: '-0.4s', duration: '7.2s', size: 6, drift: '18px', color: 'bg-amber-400/90' },
  { left: '24%', delay: '-2.1s', duration: '8.0s', size: 5, drift: '-16px', color: 'bg-orange-400/90' },
  { left: '39%', delay: '-4.3s', duration: '7.6s', size: 6, drift: '14px', color: 'bg-yellow-300/95' },
  { left: '55%', delay: '-1.5s', duration: '8.4s', size: 5, drift: '-20px', color: 'bg-rose-400/85' },
  { left: '72%', delay: '-3.6s', duration: '7.0s', size: 6, drift: '20px', color: 'bg-amber-300/95' },
  { left: '88%', delay: '-5.2s', duration: '8.1s', size: 5, drift: '-14px', color: 'bg-cyan-300/85' },
];

export const FestivalAtmosphere: React.FC<FestivalAtmosphereProps> = ({ festival }) => {
  if (!festival.active || festival.theme.particleKind === 'none') return null;

  const kind = festival.theme.particleKind;

  if (kind === 'snow') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[35] overflow-hidden select-none"
      >
        {FALLING_PARTICLES.map((p, idx) =>
          p.crystal ? (
            <svg
              key={idx}
              width={p.size}
              height={p.size}
              viewBox="0 0 24 24"
              fill="none"
              className="steward-snow-particle absolute -top-6 text-sky-500/80 dark:text-white/90"
              style={
                {
                  left: p.left,
                  filter: 'drop-shadow(0 0 3px rgba(255,255,255,0.9))',
                  '--snow-delay': p.delay,
                  '--snow-duration': p.duration,
                  '--snow-drift': p.drift,
                } as React.CSSProperties
              }
            >
              <path
                d="M12 2V22M2 12H22M4.9 4.9L19.1 19.1M19.1 4.9L4.9 19.1"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <circle cx="12" cy="12" r="2.4" fill="currentColor" />
            </svg>
          ) : (
            <span
              key={idx}
              className="steward-snow-particle absolute -top-4 rounded-full bg-white/95 dark:bg-white/90 border border-sky-300/80 dark:border-white/50 shadow-xs"
              style={
                {
                  left: p.left,
                  width: `${p.size}px`,
                  height: `${p.size}px`,
                  '--snow-delay': p.delay,
                  '--snow-duration': p.duration,
                  '--snow-drift': p.drift,
                } as React.CSSProperties
              }
            />
          )
        )}
      </div>
    );
  }

  if (kind === 'fireworks') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[35] overflow-hidden select-none"
      >
        {FIREWORK_BURSTS.map((fw, idx) => (
          <svg
            key={`fw-${idx}`}
            width={fw.size}
            height={fw.size}
            viewBox="0 0 100 100"
            fill="none"
            className="steward-firework-burst absolute"
            style={
              {
                left: fw.left,
                top: fw.top,
                '--fw-delay': fw.delay,
                '--fw-duration': fw.duration,
              } as React.CSSProperties
            }
          >
            {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
              <g key={deg} transform={`rotate(${deg} 50 50)`}>
                <line
                  x1="50"
                  y1="38"
                  x2="50"
                  y2="13"
                  stroke={fw.color}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeDasharray="3 3"
                />
                <circle cx="50" cy="8.5" r="2.6" fill={fw.core} />
              </g>
            ))}
            {[15, 75, 135, 195, 255, 315].map((deg) => (
              <g key={`sub-${deg}`} transform={`rotate(${deg} 50 50)`}>
                <line
                  x1="50"
                  y1="42"
                  x2="50"
                  y2="23"
                  stroke={fw.core}
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
                <circle cx="50" cy="20" r="1.8" fill={fw.color} />
              </g>
            ))}
            <circle cx="50" cy="50" r="4.5" fill={fw.core} opacity="0.95" />
          </svg>
        ))}
        {FIREWORK_EMBERS.map((e, idx) => (
          <span
            key={`ember-${idx}`}
            className={`steward-ember-rise absolute bottom-0 rounded-full ${e.color}`}
            style={
              {
                left: e.left,
                width: `${e.size}px`,
                height: `${e.size}px`,
                '--snow-delay': e.delay,
                '--snow-duration': e.duration,
                '--snow-drift': e.drift,
              } as React.CSSProperties
            }
          />
        ))}
      </div>
    );
  }

  const palette =
    kind === 'petals'
      ? ['bg-amber-500/60 dark:bg-amber-400/70', 'bg-rose-500/60 dark:bg-rose-400/70']
      : kind === 'crescent'
        ? ['bg-emerald-500/55 dark:bg-emerald-300/75', 'bg-amber-400/60 dark:bg-amber-300/75']
        : [
            'bg-fuchsia-500/60 dark:bg-fuchsia-400/70',
            'bg-cyan-500/60 dark:bg-cyan-300/70',
            'bg-amber-500/60 dark:bg-amber-300/70',
          ];

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[35] overflow-hidden select-none"
    >
      {FALLING_PARTICLES.slice(0, 16).map((p, idx) => (
        <span
          key={idx}
          className={`steward-snow-particle absolute -top-4 ${
            kind === 'petals' ? 'rounded-tl-full rounded-br-full' : 'rounded-full'
          } ${palette[idx % palette.length]}`}
          style={
            {
              left: p.left,
              width: `${Math.max(7, Math.min(12, p.size))}px`,
              height: `${Math.max(7, Math.min(12, p.size))}px`,
              '--snow-delay': p.delay,
              '--snow-duration': p.duration,
              '--snow-drift': p.drift,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
};

export const ScrollFestivalFlyer: React.FC<{ festival: EffectiveFestivalState }> = ({
  festival,
}) => {
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    if (!festival.active) return;

    let rafId = 0;
    const computeProgress = (target?: EventTarget | null) => {
      if (
        target instanceof HTMLElement &&
        target !== document.documentElement &&
        target !== document.body &&
        target.scrollHeight > target.clientHeight + 8
      ) {
        const ratio = target.scrollTop / (target.scrollHeight - target.clientHeight);
        return Math.min(1, Math.max(0, ratio));
      }
      const scrollEl = document.scrollingElement || document.documentElement;
      const scrollTop = Math.max(
        window.scrollY || 0,
        scrollEl?.scrollTop || 0,
        document.body?.scrollTop || 0
      );
      const maxScroll = Math.max(
        1,
        (scrollEl?.scrollHeight || document.documentElement.scrollHeight) - window.innerHeight
      );
      return Math.min(1, Math.max(0, scrollTop / maxScroll));
    };

    const onScrollEvent = (ev?: Event) => {
      const target = ev?.target ?? null;
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        setScrollProgress(computeProgress(target));
      });
    };

    setScrollProgress(computeProgress());
    window.addEventListener('scroll', onScrollEvent, { passive: true, capture: true });
    window.addEventListener('resize', onScrollEvent, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScrollEvent, { capture: true });
      window.removeEventListener('resize', onScrollEvent);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [festival.active]);

  if (!festival.active) return null;

  // Sweep from visible left sky (4vw) smoothly across to right sky (calc(92vw - 140px)) along a buoyant sine arc as user scrolls
  const arcY = Math.sin(scrollProgress * Math.PI * 3) * 16;
  const tiltDeg = Math.cos(scrollProgress * Math.PI * 3) * 5;
  const xExpr = `calc(${4 + scrollProgress * 88}vw - ${scrollProgress * 144}px)`;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-24 sm:top-28 z-[38] overflow-hidden h-24 select-none"
    >
      <div
        className="absolute top-1 left-0 will-change-transform"
        style={{
          transform: `translate3d(${xExpr}, ${arcY}px, 0) rotate(${tiltDeg}deg)`,
        }}
      >
        {festival.festivalId === 'christmas' ? (
          <svg
            width="160"
            height="58"
            viewBox="0 0 160 58"
            fill="none"
            className="drop-shadow-lg"
          >
            {/* Golden magic sparkle wind trail */}
            <path d="M2 31H18M5 37H22" stroke="#FBBF24" strokeWidth="1.4" strokeLinecap="round" opacity="0.7" />
            <circle cx="8" cy="34" r="2" fill="#FBBF24" opacity="0.85" />
            <circle cx="16" cy="39" r="1.5" fill="#FDE047" opacity="0.75" />
            <circle cx="22" cy="31" r="1.7" fill="#F59E0B" opacity="0.9" />
            {/* Sleigh golden runners */}
            <path
              d="M24 44C30 49 54 49 62 43C65 40 68 38 66 36"
              stroke="#F59E0B"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path d="M32 45V38M52 45V38" stroke="#D97706" strokeWidth="2" />
            {/* Sleigh body */}
            <path
              d="M24 27C25 36 30 40 42 40H57C61 40 64 36 65 30L56 30C53 33 43 33 36 29L24 27Z"
              fill="#B91C1C"
            />
            <path d="M24 27L36 29C43 33 53 33 56 30L65 30" stroke="#FBBF24" strokeWidth="1.6" />
            {/* Gift sack in sleigh */}
            <ellipse cx="33" cy="27" rx="6" ry="5.5" fill="#15803D" />
            <rect x="35" y="21" width="5" height="5" rx="1" fill="#F59E0B" />
            {/* Santa seated */}
            <circle cx="46" cy="24" r="5" fill="#DC2626" />
            <circle cx="47" cy="17.5" r="4" fill="#FDE68A" />
            {/* Santa beard */}
            <path d="M44 19C45 22 49 22 50.5 19" fill="#FFFFFF" />
            {/* Santa red hat + white pom */}
            <path d="M43 16C44 11 49 10 52 13L43 16Z" fill="#DC2626" />
            <circle cx="52.5" cy="13" r="1.7" fill="#FFFFFF" />
            {/* Golden reins */}
            <path d="M51 24C64 26 82 28 118 24" stroke="#FBBF24" strokeWidth="1.2" strokeDasharray="2 2" />
            {/* Back Reindeer */}
            <g transform="translate(82, 16)">
              <ellipse cx="14" cy="14" rx="9" ry="5" fill="#92400E" />
              <circle cx="23" cy="9" r="3.5" fill="#92400E" />
              <path d="M22 6L20 1M22 6L24 1" stroke="#F59E0B" strokeWidth="1.4" strokeLinecap="round" />
              <path d="M8 18L5 25M12 18L11 25M18 18L21 25" stroke="#78350F" strokeWidth="1.7" strokeLinecap="round" />
            </g>
            {/* Lead Reindeer (Rudolph with glowing red nose) */}
            <g transform="translate(116, 12)">
              <ellipse cx="13" cy="14" rx="9.5" ry="5.2" fill="#B45309" />
              <circle cx="23" cy="9" r="3.8" fill="#B45309" />
              <circle cx="27.5" cy="9.4" r="2.2" fill="#EF4444" />
              <path d="M21 5.5L19 0.5M23 5.5L25 0.5" stroke="#FBBF24" strokeWidth="1.4" strokeLinecap="round" />
              <path d="M7 18L3 25M12 18L10 25M18 18L22 25" stroke="#92400E" strokeWidth="1.8" strokeLinecap="round" />
            </g>
          </svg>
        ) : festival.festivalId === 'dashain' ? (
          /* Flying Dashain Kite (Changa) with tail */
          <svg width="82" height="54" viewBox="0 0 82 54" fill="none" className="drop-shadow-lg">
            <path
              d="M8 38C18 42 26 32 34 36"
              stroke="#F59E0B"
              strokeWidth="1.9"
              strokeDasharray="3 2"
              strokeLinecap="round"
            />
            <path d="M52 6L70 22L52 38L34 22L52 6Z" fill="#E11D48" stroke="#FBBF24" strokeWidth="2" />
            <path d="M52 6V38M34 22H70" stroke="#FDE047" strokeWidth="1.4" />
          </svg>
        ) : festival.festivalId === 'tihar' ? (
          /* Glowing Diwali Sky Lantern (Akash Kandil) + Spark Trail */
          <svg width="74" height="58" viewBox="0 0 74 58" fill="none" className="drop-shadow-lg">
            <circle cx="10" cy="30" r="1.8" fill="#FBBF24" opacity="0.85" />
            <circle cx="18" cy="36" r="1.5" fill="#FB7185" opacity="0.75" />
            <path d="M36 10L48 16L52 34L44 44H32L24 34L28 16L36 10Z" fill="#D97706" stroke="#FEF08A" strokeWidth="1.7" />
            <circle cx="38" cy="28" r="6" fill="#FEF08A" opacity="0.95" />
            <path d="M34 44V52M38 44V54M42 44V52" stroke="#F59E0B" strokeWidth="1.7" strokeLinecap="round" />
          </svg>
        ) : festival.festivalId === 'eid' ? (
          /* Floating Ornate Fanous Lantern */
          <svg width="58" height="58" viewBox="0 0 58 58" fill="none" className="drop-shadow-lg">
            <path d="M29 4V9" stroke="#FBBF24" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M20 14C20 9 38 9 38 14L34 42H24L20 14Z" fill="#059669" stroke="#FDE047" strokeWidth="1.6" />
            <circle cx="29" cy="27" r="5" fill="#FEF08A" opacity="0.95" />
            <path d="M25 42H33" stroke="#F59E0B" strokeWidth="2.4" strokeLinecap="round" />
          </svg>
        ) : (
          /* Festive Rocket Firework / Shooting Star Comet for New Year / Nepali New Year / Holi */
          <svg width="92" height="46" viewBox="0 0 92 46" fill="none" className="drop-shadow-lg">
            <path d="M6 27C22 23 40 21 58 21" stroke="#FBBF24" strokeWidth="2.4" strokeLinecap="round" strokeDasharray="3 3" />
            <path
              d="M68 6L71.8 15.6L82 16.4L74.1 23L76.6 33L68 27.6L59.4 33L61.9 23L54 16.4L64.2 15.6L68 6Z"
              fill={festival.festivalId === 'holi' ? '#D946EF' : '#F59E0B'}
              stroke="#FEF08A"
              strokeWidth="1.5"
            />
          </svg>
        )}
      </div>
    </div>
  );
};

export const FestivalCornerEmblem: React.FC<{ festival: EffectiveFestivalState }> = ({
  festival,
}) => {
  if (!festival.active) return null;

  if (festival.festivalId === 'christmas') {
    return (
      <div className="flex items-center gap-4 px-4 py-3.5 rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-gradient-to-r from-emerald-50/90 via-white to-red-50/80 dark:from-[#0B2218] dark:via-[#0E1A2F] dark:to-[#240D0F]">
        {/* Detailed Christmas Tree + Wrapped Gifts SVG */}
        <svg
          width="48"
          height="52"
          viewBox="0 0 48 52"
          fill="none"
          aria-hidden="true"
          className="shrink-0 steward-float-subtle"
        >
          <path d="M24 5L14 19H20L11 30H18L8 42H40L30 30H37L28 19H34L24 5Z" fill="#15803D" />
          <path d="M24 5L14 19H20L11 30H18L8 42H24V5Z" fill="#166534" />
          <rect x="21" y="42" width="6" height="5" rx="1" fill="#78350F" />
          {/* Star */}
          <path d="M24 1L25.6 4.4L29.3 4.9L26.6 7.5L27.3 11.2L24 9.4L20.7 11.2L21.4 7.5L18.7 4.9L22.4 4.4L24 1Z" fill="#FBBF24" />
          {/* Ornaments & tinsel */}
          <circle cx="20" cy="21" r="2" fill="#DC2626" />
          <circle cx="29" cy="24" r="1.8" fill="#FDE047" />
          <circle cx="17" cy="34" r="2.1" fill="#FBBF24" />
          <circle cx="26" cy="33" r="2" fill="#EF4444" />
          <circle cx="32" cy="38" r="1.8" fill="#FFFFFF" />
          {/* Gift Boxes */}
          <rect x="8" y="43" width="9" height="7" rx="1" fill="#DC2626" />
          <path d="M12.5 43V50M8 46.5H17" stroke="#FDE047" strokeWidth="1.2" />
          <rect x="31" y="44" width="8" height="6" rx="1" fill="#D97706" />
          <path d="M35 44V50M31 47H39" stroke="#FFFFFF" strokeWidth="1.1" />
        </svg>
        <div className="min-w-0 space-y-0.5">
          <p className="text-xs font-bold text-emerald-950 dark:text-emerald-200 truncate">
            {festival.greeting}
          </p>
          <p className="text-[11px] text-slate-700 dark:text-slate-300">
            {festival.discountPercent > 0
              ? `7-day trial included · ${festival.discountPercent}% OFF all NPR plans · Scroll to see Santa fly`
              : '7-day full-featured trial active · Scroll to see Santa fly'}
          </p>
        </div>
      </div>
    );
  }

  const renderEmblemSvg = () => {
    if (festival.festivalId === 'tihar') {
      // Glowing Diyo Oil Lamp + Fireworks Sparkle
      return (
        <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true" className="shrink-0 steward-float-subtle">
          <path d="M24 6C24 6 29 13 29 17.5C29 20.5 26.8 22.5 24 22.5C21.2 22.5 19 20.5 19 17.5C19 13 24 6 24 6Z" fill="#F59E0B" />
          <path d="M24 10C24 10 26.5 14 26.5 17C26.5 18.6 25.4 20 24 20C22.6 20 21.5 18.6 21.5 17C21.5 14 24 10 24 10Z" fill="#FEF08A" />
          <path d="M8 25C10 34 16 38 24 38C32 38 38 34 40 25H8Z" fill="#B45309" stroke="#F59E0B" strokeWidth="1.5" />
          <ellipse cx="24" cy="25" rx="16" ry="3.2" fill="#D97706" />
          <path d="M10 12L12 15M38 12L36 15M6 19H9M39 19H42" stroke="#FBBF24" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    }
    if (festival.festivalId === 'dashain') {
      // Sacred Brass Kalash & Jamara + Kite motif
      return (
        <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true" className="shrink-0 steward-float-subtle">
          <path d="M18 16L14 6M22 15L21 4M26 15L27 4M30 16L34 6" stroke="#16A34A" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="24" cy="30" r="11" fill="#D97706" />
          <rect x="17" y="16" width="14" height="4" rx="1.5" fill="#F59E0B" />
          <circle cx="24" cy="30" r="4" fill="#DC2626" stroke="#FEF08A" strokeWidth="1.2" />
          <rect x="18" y="40" width="12" height="3.5" rx="1" fill="#92400E" />
        </svg>
      );
    }
    if (festival.festivalId === 'eid') {
      // Crescent Moon & Hanging Star
      return (
        <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true" className="shrink-0 steward-float-subtle">
          <path d="M27 8C18.5 8 12 14.7 12 23.2C12 31.7 18.5 38.4 27 38.4C31.2 38.4 34.9 36.6 37.5 33.8C31.6 34.9 25.5 30.8 24.4 24.7C23.3 18.6 27.4 12.6 33.5 11.4C31.6 9.3 29.4 8 27 8Z" fill="#059669" stroke="#FBBF24" strokeWidth="1.5" />
          <path d="M35 14L36.4 17.5L40 18L37.3 20.5L38 24L35 22.3L32 24L32.7 20.5L30 18L33.6 17.5L35 14Z" fill="#FBBF24" />
        </svg>
      );
    }
    if (festival.festivalId === 'holi') {
      // Color Bowls & Gulal Drops
      return (
        <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true" className="shrink-0 steward-float-subtle">
          <circle cx="16" cy="28" r="7" fill="#D946EF" />
          <circle cx="32" cy="28" r="7" fill="#06B6D4" />
          <circle cx="24" cy="20" r="7" fill="#F59E0B" />
          <circle cx="14" cy="13" r="2.2" fill="#06B6D4" />
          <circle cx="35" cy="14" r="2.4" fill="#D946EF" />
          <circle cx="24" cy="36" r="2.2" fill="#10B981" />
        </svg>
      );
    }
    // New Year / Nepali New Year / Custom Starburst
    return (
      <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true" className="shrink-0 steward-float-subtle">
        <path d="M24 4L27.5 17.5L41 21L27.5 24.5L24 38L20.5 24.5L7 21L20.5 17.5L24 4Z" fill="#F59E0B" stroke="#FEF08A" strokeWidth="1.4" />
        <circle cx="13" cy="10" r="2.2" fill="#6366F1" />
        <circle cx="36" cy="33" r="2.5" fill="#EC4899" />
        <circle cx="36" cy="10" r="1.8" fill="#FBBF24" />
      </svg>
    );
  };

  return (
    <div className={`flex items-center gap-3.5 px-4 py-3.5 rounded-xl border ${festival.theme.surfaceAccentClass}`}>
      {renderEmblemSvg()}
      <div className="min-w-0 space-y-0.5">
        <p className={`text-xs font-bold truncate ${festival.theme.kickerTextClass}`}>
          {festival.greeting}
        </p>
        <p className="text-[11px] text-slate-700 dark:text-slate-300">
          {festival.discountPercent > 0
            ? `7-day trial included · ${festival.discountPercent}% OFF all NPR plans`
            : '7-day full-featured trial active for every new school'}
        </p>
      </div>
    </div>
  );
};
