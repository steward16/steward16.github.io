import React, { useState } from 'react';
import {
  ArrowRight,
  Globe,
  CreditCard,
  GraduationCap,
  Shield,
  Moon,
  Sun,
  Check,
  ExternalLink,
  Menu,
  X,
  Building2,
  Users,
  BookOpen,
  Wallet,
  Briefcase,
  UserCheck,
  ShieldCheck,
  KeyRound,
  Mail,
  Bell,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type {
  SubscriptionPlan,
  SchoolWebsite,
  UserRole,
  PlatformNotification,
  FestivalConfig,
} from '../types/steward';
import { CONFIGURED_BASE_DOMAIN } from '../lib/firebase';
import { computeFestivalPricing, getEffectiveFestivalState } from '../lib/festivals';
import { StewardMark, StewardFullLogo } from './StewardLogo';
import { VisionLanceSocialLinks } from './SocialLinks';
import {
  FestivalCornerEmblem,
} from './FestivalAtmosphere';
import type { LegalSection } from './LegalSupportView';

interface LandingPageProps {
  plans: SubscriptionPlan[];
  publishedWebsites: SchoolWebsite[];
  platformNotifications: PlatformNotification[];
  festivalConfig?: FestivalConfig | null;
  darkMode: boolean;
  pendingSetupEmail?: string | null;
  onToggleTheme: () => void;
  onOpenAuth: (mode: 'signin' | 'register_school') => void;
  onOpenSuperAdmin: () => void;
  onOpenPublicSite: (site: SchoolWebsite) => void;
  onOpenLegal: (section: LegalSection) => void;
}

interface RoleShowcaseItem {
  role: Exclude<UserRole, 'super_admin'>;
  title: string;
  tagline: string;
  icon: React.ReactNode;
  capabilities: string[];
}

const ROLE_SHOWCASE: RoleShowcaseItem[] = [
  {
    role: 'school_admin',
    title: 'School Administrator',
    tagline: 'Full institutional control across operations, billing, and school website',
    icon: <Building2 className="w-4 h-4" />,
    capabilities: [
      'Enroll students, manage classes, subjects, and academic years',
      'Invite principals, teachers, accountants, parents, and students',
      'Build & publish the school website with custom branding and domain',
      'Manage Steward subscriptions, invoices, and VisionLance support tickets',
    ],
  },
  {
    role: 'principal',
    title: 'Principal',
    tagline: 'Academic leadership across timetables, examinations, and faculty oversight',
    icon: <ShieldCheck className="w-4 h-4" />,
    capabilities: [
      'Oversee class schedules, teacher workloads, and conflict-free timetables',
      'Schedule school-wide examinations and approve report card publishing',
      'Monitor daily student and staff attendance metrics in real time',
      'Publish campus notices and manage school website announcements',
    ],
  },
  {
    role: 'teacher',
    title: 'Teacher',
    tagline: 'Streamlined daily classroom attendance, homework, and exam grading',
    icon: <BookOpen className="w-4 h-4" />,
    capabilities: [
      'Record daily student attendance in seconds by class and section',
      'Post subject homework with deadlines and review student submissions',
      'Enter subject exam marks with automatic GPA and grade calculation',
      'View personal teaching timetable and publish classroom notices',
    ],
  },
  {
    role: 'student',
    title: 'Student',
    tagline: 'Clear daily schedule, homework workspace, published results, and school access',
    icon: <GraduationCap className="w-4 h-4" />,
    capabilities: [
      'Check daily class timetable, upcoming exams, and school calendar',
      'Submit homework assignments online and read teacher feedback',
      'View published examination results, GPA, and attendance summary',
      'Watch the official school website and pay school fee invoices',
    ],
  },
  {
    role: 'parent',
    title: 'Parent / Guardian',
    tagline: 'Transparent visibility into attendance, grades, school website, and fees',
    icon: <Users className="w-4 h-4" />,
    capabilities: [
      'Monitor child attendance records and published exam report cards',
      'Pay school tuition invoices via bank, QR, eSewa, or card and download receipts',
      'Watch the live school website, gallery, and published campus notices',
      'Stay updated with homework deadlines and school-wide announcements',
    ],
  },
  {
    role: 'accountant',
    title: 'School Accountant',
    tagline: 'Structured fee plans, student invoicing, and verified financial receipts',
    icon: <Wallet className="w-4 h-4" />,
    capabilities: [
      'Configure class-wise tuition, exam, transport, and admission fee structures',
      'Generate individual or bulk student invoices with automated tracking',
      'Verify parent fee payments and issue signed official receipts',
      'Export CSV financial collection reports and monitor pending balances',
    ],
  },
  {
    role: 'staff',
    title: 'School Staff',
    tagline: 'Coordinated school schedules, directory access, and campus notices',
    icon: <Briefcase className="w-4 h-4" />,
    capabilities: [
      'View school-wide timetables and daily academic schedules',
      'Coordinate campus notices and operational announcements',
      'Access student and staff directory lookup based on school permissions',
      'Track daily campus attendance logs and upcoming school events',
    ],
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  plans,
  publishedWebsites,
  platformNotifications,
  festivalConfig,
  darkMode,
  pendingSetupEmail,
  onToggleTheme,
  onOpenAuth,
  onOpenSuperAdmin,
  onOpenPublicSite,
  onOpenLegal,
}) => {
  const [billing, setBilling] = useState<'monthly' | 'annual'>('monthly');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeRole, setActiveRole] = useState<Exclude<UserRole, 'super_admin'>>('principal');
  const [showNotifs, setShowNotifs] = useState(false);
  const festival = getEffectiveFestivalState(festivalConfig);
  const [lastSeenAt, setLastSeenAt] = useState<string>(() => {
    try {
      return localStorage.getItem('steward_notif_seen_at') || '';
    } catch {
      return '';
    }
  });

  const unreadCount = platformNotifications.filter(
    (n) => !lastSeenAt || n.createdAt > lastSeenAt
  ).length;

  const handleToggleNotifs = () => {
    const nextOpen = !showNotifs;
    setShowNotifs(nextOpen);
    if (nextOpen && platformNotifications.length > 0) {
      const latest = platformNotifications[0].createdAt;
      setLastSeenAt(latest);
      try {
        localStorage.setItem('steward_notif_seen_at', latest);
      } catch {
        // Ignore storage restrictions
      }
    }
  };

  const selectedRoleItem =
    ROLE_SHOWCASE.find((r) => r.role === activeRole) || ROLE_SHOWCASE[0];

  const jumpToSection = (id: string) => {
    setDrawerOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div id="top" className={`min-h-screen ${festival.theme.pageCanvasClass} text-slate-900 dark:text-slate-100 relative`}>
      {festival.active && festival.theme.garlandBarClass && (
        <div className={`h-1 w-full ${festival.theme.garlandBarClass}`} aria-hidden="true" />
      )}
      {festival.active && festival.bannerEnabled && (
        <div
          className={`${festival.theme.bannerBgClass} ${festival.theme.bannerTextClass} border-b ${festival.theme.bannerBorderClass} px-4 sm:px-6 py-2.5 text-xs relative z-20`}
        >
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span aria-hidden="true">{festival.theme.symbol}</span>
              <span className="font-bold">{festival.greeting}</span>
              <span className="hidden sm:inline opacity-90">— {festival.bannerText}</span>
            </div>
            <button
              type="button"
              onClick={() => jumpToSection('plans')}
              className="text-[11px] font-bold underline underline-offset-4 hover:opacity-90 shrink-0 whitespace-nowrap"
            >
              {festival.badgeLabel}
            </button>
          </div>
        </div>
      )}

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/90 dark:border-slate-800/90 bg-white/95 dark:bg-[#071120]/95 backdrop-blur-sm px-4 sm:px-6 py-3.5">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3 sm:gap-6">
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open platform menu"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>
            <a href="#top" className="flex items-center gap-2.5 whitespace-nowrap">
              <StewardMark size={30} />
              <span className="text-lg font-bold tracking-tight font-display">Steward</span>
            </a>
          </div>

          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#modules" className="hover:text-blue-600 dark:hover:text-cyan-400 transition-colors whitespace-nowrap">
              Modules
            </a>
            <a href="#roles" className="hover:text-blue-600 dark:hover:text-cyan-400 transition-colors whitespace-nowrap">
              Role Portals
            </a>
            <a href="#about" className="hover:text-blue-600 dark:hover:text-cyan-400 transition-colors whitespace-nowrap">
              About
            </a>
            <a href="#plans" className="hover:text-blue-600 dark:hover:text-cyan-400 transition-colors whitespace-nowrap">
              Pricing
            </a>
            <a href="#school-sites" className="hover:text-blue-600 dark:hover:text-cyan-400 transition-colors whitespace-nowrap">
              School Websites
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0 relative">
            <button
              type="button"
              onClick={handleToggleNotifs}
              aria-label="Steward Admin Notifications"
              title="Official Steward Admin Notifications"
              className="relative p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 flex items-center justify-center text-[10px] font-bold bg-cyan-600 text-white rounded-full">
                  {unreadCount}
                </span>
              )}
            </button>

            {showNotifs && (
              <div className="fixed sm:absolute right-4 sm:right-0 top-16 sm:top-12 w-[calc(100vw-2rem)] sm:w-96 bg-white dark:bg-[#0E1A2F] border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl p-4 space-y-3 z-50">
                <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                  <div>
                    <p className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Bell className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                      Steward Notifications
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Official messages transferred by Steward Admin only
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowNotifs(false)}
                    aria-label="Close notifications"
                    className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {platformNotifications.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                    No Steward Admin notifications yet.
                  </p>
                ) : (
                  <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                    {platformNotifications.map((item) => (
                      <div
                        key={item.id}
                        className="p-3 rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 space-y-1 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900 dark:text-white">{item.title}</span>
                          <span className="text-[10px] font-semibold uppercase tracking-wide text-cyan-700 dark:text-cyan-400 shrink-0">
                            {item.category}
                          </span>
                        </div>
                        <p className="text-slate-600 dark:text-slate-300 whitespace-pre-line leading-relaxed">
                          {item.message}
                        </p>
                        <p className="text-[10px] text-slate-400 pt-0.5">
                          {item.senderName} · {new Date(item.createdAt).toLocaleString()}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle light or dark theme"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('register_school')}
              className="hidden sm:inline-flex px-3.5 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
            >
              Register
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('signin')}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shadow-xs"
            >
              {pendingSetupEmail ? 'Complete Setup' : 'School Login'}
            </button>
          </div>
        </div>
      </header>

      {/* Three-Line Slide-Out Navigation Drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <div className="fixed inset-0 z-50 flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrawerOpen(false)}
              className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: -320 }}
              animate={{ x: 0 }}
              exit={{ x: -320 }}
              transition={{ duration: 0.2 }}
              className="relative z-10 w-80 max-w-[85vw] h-full overflow-y-auto bg-white dark:bg-[#0A1628] text-slate-800 dark:text-slate-100 border-r border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-6 p-6 shadow-xl"
            >
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <StewardMark size={30} />
                    <div>
                      <p className="font-bold text-base font-display text-slate-900 dark:text-white">
                        Steward
                      </p>
                      <p className="text-[11px] text-cyan-700 dark:text-cyan-400 font-medium">
                        VisionLance · Nepal
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    aria-label="Close navigation menu"
                    className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-1 text-sm">
                  {[
                    { id: 'modules', label: 'Platform Modules' },
                    { id: 'roles', label: 'Role Portals Explorer' },
                    { id: 'architecture', label: 'Security & Architecture' },
                    { id: 'about', label: 'About Steward & VisionLance' },
                    { id: 'plans', label: 'Subscription Packages' },
                    { id: 'school-sites', label: 'Published School Websites' },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => jumpToSection(item.id)}
                      className="w-full text-left px-3.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-200 font-medium transition-colors"
                    >
                      {item.label}
                    </button>
                  ))}
                  <div className="pt-2 mt-2 border-t border-slate-200 dark:border-slate-800 space-y-1">
                    {(
                      [
                        { id: 'support', label: 'Support Contact' },
                        { id: 'privacy', label: 'Privacy Policy' },
                        { id: 'terms', label: 'Terms of Service' },
                      ] as const
                    ).map((legal) => (
                      <button
                        key={legal.id}
                        type="button"
                        onClick={() => {
                          setDrawerOpen(false);
                          onOpenLegal(legal.id);
                        }}
                        className="w-full text-left px-3.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800/80 text-slate-600 dark:text-slate-300 text-xs font-medium transition-colors"
                      >
                        {legal.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      onOpenAuth('signin');
                    }}
                    className="w-full py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                  >
                    School Login
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      onOpenAuth('register_school');
                    }}
                    className="w-full py-2.5 px-4 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold"
                  >
                    Register School via Google
                  </button>
                </div>
              </div>

              <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-3 text-xs shrink-0">
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Steward &amp; VisionLance Social Media
                  </p>
                  <VisionLanceSocialLinks compact vertical />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    onOpenSuperAdmin();
                  }}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-cyan-500 text-cyan-700 dark:text-cyan-400 font-semibold"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  Admin Portal
                </button>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 text-center">
                  VisionLance · Founder: Grish Bhat
                </p>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-16 sm:space-y-20">
        {/* Hero Split */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <p className={`text-xs font-medium ${festival.theme.kickerTextClass}`}>
              VisionLance Education Cloud · Nepal
              {festival.active && (
                <>
                  {' · '}
                  <span className="font-semibold">
                    {festival.theme.symbol} {festival.badgeLabel}
                  </span>
                </>
              )}
            </p>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-balance leading-[1.12]">
              Smarter Schools. Simpler Management.
            </h1>
            <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
              Steward unifies daily attendance, examinations, homework, school fee collection, parent communication, and a visual school website builder inside isolated multi-tenant workspaces across Nepal.
            </p>
            <FestivalCornerEmblem festival={festival} />
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onOpenAuth('register_school')}
                className={`inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
                  festival.active ? festival.theme.ctaAccentClass : 'bg-blue-600 hover:bg-blue-700 text-white'
                }`}
              >
                Register Your School
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('signin')}
                className="px-5 py-3 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-900 text-sm font-semibold transition-colors whitespace-nowrap"
              >
                School Login
              </button>
            </div>
          </div>

          <div
            className={`lg:col-span-6 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 min-h-[260px] sm:min-h-[320px] ${
              festival.active ? festival.theme.heroGlowClass : ''
            }`}
          >
            <img
              src="/src/assets/images/hero_steward_campus_1796262908213.jpg"
              alt="Modern Nepali school campus powered by Steward"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </section>

        {/* Full-Width 4-Column Capability Strip */}
        <section id="modules" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 border-y border-slate-200 dark:border-slate-800 py-8">
          <div className="space-y-2">
            <Shield className="w-5 h-5 text-blue-600 dark:text-cyan-400" />
            <h2 className="font-semibold text-base">Tenant-Isolated Data</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Database-enforced school boundaries prevent cross-school data access across every school role.
            </p>
          </div>
          <div className="space-y-2">
            <GraduationCap className="w-5 h-5 text-blue-600 dark:text-cyan-400" />
            <h2 className="font-semibold text-base">Academics &amp; Exams</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Daily attendance, conflict-checked timetables, homework grading, and configurable GPA report cards.
            </p>
          </div>
          <div className="space-y-2">
            <CreditCard className="w-5 h-5 text-blue-600 dark:text-cyan-400" />
            <h2 className="font-semibold text-base">Strict Payment Separation</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Parent tuition fees settle directly to each school&apos;s own merchant arrangement, separate from VisionLance.
            </p>
          </div>
          <div className="space-y-2">
            <Globe className="w-5 h-5 text-blue-600 dark:text-cyan-400" />
            <h2 className="font-semibold text-base">Visual Website Builder</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Design and publish multi-page school portals with live preview, custom sections, galleries, and notices.
            </p>
          </div>
        </section>

        {/* Interactive Role Portals Explorer */}
        <section id="roles" className="space-y-6">
          <div>
            <p className="text-xs font-semibold text-cyan-700 dark:text-cyan-400">
              Purpose-Built Workspaces
            </p>
            <h2 className="text-2xl font-bold mt-1">Explore Every School Role Portal</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Select a role below to inspect its dedicated tools, permissions, and daily workflow inside Steward.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 space-y-2">
              {ROLE_SHOWCASE.map((item) => {
                const isSelected = item.role === activeRole;
                return (
                  <button
                    key={item.role}
                    type="button"
                    onClick={() => setActiveRole(item.role)}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border text-left transition-colors ${
                      isSelected
                        ? 'bg-blue-50 text-blue-950 border-blue-400 shadow-xs dark:bg-[#0A1628] dark:text-white dark:border-cyan-500'
                        : 'bg-white dark:bg-[#0E1A2F] border-slate-200/90 dark:border-slate-800 hover:border-blue-400'
                    }`}
                  >
                    <div
                      className={`p-2 rounded-lg shrink-0 ${
                        isSelected
                          ? 'bg-blue-600 text-white dark:bg-cyan-500/20 dark:text-cyan-400'
                          : 'bg-slate-100 dark:bg-slate-800 text-blue-600 dark:text-cyan-400'
                      }`}
                    >
                      {item.icon}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">{item.title}</p>
                      <p
                        className={`text-xs truncate ${
                          isSelected ? 'text-blue-700 dark:text-slate-300' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {item.tagline}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-7 p-6 sm:p-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] space-y-6">
              <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-2 text-xs font-semibold text-cyan-700 dark:text-cyan-400">
                    <UserCheck className="w-4 h-4" />
                    Dedicated Role Workspace
                  </div>
                  <h3 className="text-xl font-bold">{selectedRoleItem.title}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    {selectedRoleItem.tagline}
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Included Portal Capabilities
                </p>
                <ul className="space-y-3">
                  {selectedRoleItem.capabilities.map((cap, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-sm">
                      <Check className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0 mt-0.5" />
                      <span>{cap}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-2 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => onOpenAuth('signin')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                >
                  Sign In to {selectedRoleItem.title} Portal
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Architecture & Security */}
        <section id="architecture" className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900">
            <img
              src="/src/assets/images/website_template_library_1796262908168.jpg"
              alt="Collaborative school learning environment"
              referrerPolicy="no-referrer"
              className="w-full h-64 object-cover"
            />
          </div>
          <div className="lg:col-span-7 space-y-4">
            <h2 className="text-2xl font-bold">Built for Real School Administration in Nepal</h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Every role—School Administrator, Principal, Teacher, Student, Parent, Accountant, and Staff—receives an isolated tenant workspace enforced by Firestore security rules and server-side verification.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 text-sm">
              <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F]">
                <p className="font-semibold">eSewa Manual QR Verification</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Duplicate transaction ID locks and Super Admin verification before activating school subscriptions.
                </p>
              </div>
              <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F]">
                <p className="font-semibold">Signed Card &amp; Receipt Security</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Server-to-server HMAC verification with cryptographic school fee receipt codes.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* About Steward & VisionLance Section */}
        <section
          id="about"
          className="p-6 sm:p-10 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
        >
          <div className="lg:col-span-7 space-y-4">
            <p className="text-xs font-semibold text-cyan-700 dark:text-cyan-400">
              About Steward &amp; VisionLance
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold">
              Your Vision. Our Creation.
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Steward is developed and operated by VisionLance, led by Founder Grish Bhat, to give schools across Nepal a unified digital backbone—eliminating fragmented spreadsheets, paper registers, and disconnected parent notices.
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Every institution receives its own independent workspace, NPR billing clarity, direct school-to-parent fee collection channels, and a custom website builder so schools can focus on teaching while Steward handles operations.
            </p>
            <div className="space-y-3 pt-2">
              <div className="flex flex-wrap items-center gap-5 text-xs text-slate-500 dark:text-slate-400">
                <a
                  href="mailto:visionlance16@gmail.com"
                  className="inline-flex items-center gap-1.5 font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
                >
                  <Mail className="w-3.5 h-3.5" />
                  visionlance16@gmail.com
                </a>
                <a
                  href="https://visionlance.github.io/"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  visionlance.github.io
                </a>
                <button
                  type="button"
                  onClick={() => onOpenLegal('support')}
                  className="inline-flex items-center gap-1.5 font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
                >
                  Support Contact
                </button>
              </div>
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Official VisionLance &amp; Steward Channels
                </p>
                <VisionLanceSocialLinks />
              </div>
            </div>
          </div>
          <div className="lg:col-span-5 flex flex-col items-center justify-center bg-slate-100/90 dark:bg-[#0A1628] rounded-xl p-8 border border-slate-200 dark:border-slate-800">
            <StewardFullLogo className="w-full max-w-[260px] h-auto shadow-sm" />
            <p className="text-xs text-slate-600 dark:text-slate-400 text-center mt-4">
              Steward — Smarter Schools. Simpler Management.
            </p>
          </div>
        </section>

        {/* Dynamic Subscription Pricing */}
        <section id="plans" className="space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-baseline gap-2.5">
                <h2 className="text-2xl font-bold">Subscription Plans</h2>
                {festival.active && festival.discountPercent > 0 && (
                  <span className={`text-xs font-semibold ${festival.theme.kickerTextClass}`}>
                    · {festival.theme.symbol} {festival.festivalName}: {festival.discountPercent}% OFF NPR Plans
                  </span>
                )}
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Every new school begins with a 7-day trial. Plan pricing and limits are dynamically configured in NPR.
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-900 rounded-lg">
              <button
                type="button"
                onClick={() => setBilling('monthly')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                  billing === 'monthly'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Monthly Billing
              </button>
              <button
                type="button"
                onClick={() => setBilling('annual')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                  billing === 'annual'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Annual Billing
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {plans.filter((p) => p.active).map((plan) => {
              const basePrice = billing === 'monthly' ? plan.monthlyPriceNpr : plan.annualPriceNpr;
              const pricing = computeFestivalPricing(
                basePrice,
                festival.active ? festival.discountPercent : 0
              );
              const isEnt = plan.code === 'enterprise';
              return (
                <div
                  key={plan.id}
                  className={`p-6 rounded-xl border flex flex-col justify-between space-y-6 ${
                    isEnt
                      ? `bg-white ${festival.active ? festival.theme.cardAccentClass : 'border-blue-500 ring-1 ring-blue-500/20'} shadow-[0_10px_28px_rgba(37,99,235,0.08)] dark:bg-[#0A1628] dark:text-white dark:ring-0`
                      : `bg-white dark:bg-[#0E1A2F] ${festival.active ? festival.theme.cardAccentClass : 'border-slate-200/90 dark:border-slate-800'} shadow-xs`
                  }`}
                >
                  <div className="space-y-4">
                    <div>
                      <h3 className="text-lg font-bold">{plan.name}</h3>
                      <p
                        className={`text-xs mt-1 ${
                          isEnt ? 'text-slate-600 dark:text-slate-300' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {plan.tagline}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="text-3xl font-bold font-mono tabular-nums">
                          NPR {pricing.finalAmountNpr.toLocaleString()}
                        </span>
                        {pricing.discountPercent > 0 && (
                          <span className="text-sm font-mono line-through text-slate-400">
                            NPR {basePrice.toLocaleString()}
                          </span>
                        )}
                        <span
                          className={`text-xs ${
                            isEnt ? 'text-slate-500 dark:text-slate-300' : 'text-slate-500'
                          }`}
                        >
                          /{billing === 'monthly' ? 'month' : 'year'}
                        </span>
                      </div>
                      {pricing.discountPercent > 0 && (
                        <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                          Save NPR {pricing.discountAmountNpr.toLocaleString()} ({pricing.discountPercent}% {festival.festivalName})
                        </p>
                      )}
                    </div>
                    <p
                      className={`text-xs font-mono ${
                        isEnt ? 'text-blue-700 dark:text-cyan-300' : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      Up to {plan.maxStudents.toLocaleString()} students · {plan.maxTeachers} staff
                    </p>
                    <ul className="space-y-2.5 text-sm pt-2">
                      {plan.features.map((feat, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <Check className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0 mt-0.5" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenAuth('register_school')}
                    className={`w-full py-2.5 px-4 rounded-lg text-sm font-semibold transition-colors ${
                      festival.active
                        ? festival.theme.ctaAccentClass
                        : isEnt
                          ? 'bg-blue-600 hover:bg-blue-700 text-white dark:bg-cyan-500 dark:hover:bg-cyan-400 dark:text-slate-950'
                          : 'bg-blue-600 hover:bg-blue-700 text-white'
                    }`}
                  >
                    Start 7-Day Trial · {plan.name}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Pilot School Onboarding Steps */}
          <div className="p-5 sm:p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold">Pilot School Onboarding in 4 Simple Steps</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Launch an isolated Nepal school portal in minutes with zero upfront payment required during the 7-day trial.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenLegal('support')}
                className="text-xs font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
              >
                Need onboarding help? Contact Support
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              {[
                {
                  step: '01',
                  title: 'Register with Google',
                  desc: 'Sign in with your verified school Google email to provision an isolated workspace.',
                },
                {
                  step: '02',
                  title: 'Use 7-Day Full Trial',
                  desc: 'Configure classes, attendance, fee structures, exams, and school website right away.',
                },
                {
                  step: '03',
                  title: 'Invite Staff & Families',
                  desc: 'Generate email-locked invitation keys for Principals, Teachers, Accountants, Parents, and Students.',
                },
                {
                  step: '04',
                  title: 'Verify NPR Plan via eSewa QR',
                  desc: 'Submit your eSewa Transaction ID & receipt screenshot for manual Super Admin activation.',
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="p-3.5 rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 space-y-1"
                >
                  <span className="font-mono font-bold text-cyan-700 dark:text-cyan-400">
                    Step {item.step}
                  </span>
                  <p className="font-semibold text-slate-900 dark:text-white">{item.title}</p>
                  <p className="text-slate-600 dark:text-slate-400 leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Published School Websites Showcase */}
        <section id="school-sites" className="space-y-6 border-t border-slate-200 dark:border-slate-800 pt-12">
          <div>
            <h2 className="text-2xl font-bold">Published School Websites</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Schools on Steward publish independent public portals under configurable subdomains.
            </p>
          </div>
          {publishedWebsites.length === 0 ? (
            <div className="p-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] text-sm text-slate-500 dark:text-slate-400">
              No school websites have been published yet. Register a school or publish from the School Website Builder to see live sites here.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {publishedWebsites.map((site) => (
                <div
                  key={site.schoolId}
                  className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] flex flex-col justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <p className="text-xs font-mono text-cyan-700 dark:text-cyan-400">
                      {site.customDomain || `${site.slug}.${CONFIGURED_BASE_DOMAIN}`}
                    </p>
                    <h3 className="font-semibold text-base">{site.schoolName}</h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-2">
                      {site.tagline || site.heroSubtitle}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenPublicSite(site)}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 dark:text-cyan-400 hover:underline w-fit"
                  >
                    Visit School Website
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0A1628] py-10 px-6 mt-12">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-4">
            <StewardFullLogo className="w-28 h-auto shrink-0" />
            <div className="space-y-1">
              <p className="font-semibold text-slate-900 dark:text-slate-100">
                Steward — Smarter Schools. Simpler Management.
              </p>
              <p>
                Developed &amp; operated by VisionLance · Your Vision. Our Creation. · Founder: Grish Bhat
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <VisionLanceSocialLinks compact />
            <a href="mailto:visionlance16@gmail.com" className="hover:text-blue-600 dark:hover:text-cyan-400">
              visionlance16@gmail.com
            </a>
            <a
              href="https://visionlance.github.io/"
              target="_blank"
              rel="noreferrer"
              className="hover:text-blue-600 dark:hover:text-cyan-400"
            >
              visionlance.github.io
            </a>
            <button
              type="button"
              onClick={() => onOpenLegal('privacy')}
              className="hover:text-blue-600 dark:hover:text-cyan-400 font-medium"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('terms')}
              className="hover:text-blue-600 dark:hover:text-cyan-400 font-medium"
            >
              Terms
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('support')}
              className="hover:text-blue-600 dark:hover:text-cyan-400 font-medium"
            >
              Support Contact
            </button>
            <button
              type="button"
              onClick={onOpenSuperAdmin}
              className="text-slate-500 hover:text-cyan-500 font-semibold"
            >
              Admin Portal
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
