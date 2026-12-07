import React, { useState, useEffect } from 'react';
import {
  Building2,
  UserPlus,
  Mail,
  Lock,
  ArrowRight,
  KeyRound,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
  Eye,
  EyeOff,
  Check,
  MapPin,
  Hash,
  Users,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  auth,
  googleProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  signOut,
} from '../lib/firebase';
import {
  registerNewSchoolWorkspace,
  findPendingInvitesForEmail,
  claimSchoolInvite,
} from '../lib/stewardService';
import { getEffectiveFestivalState } from '../lib/festivals';
import {
  NEPAL_PROVINCES,
  getDistrictsForProvince,
  getCitiesForDistrict,
  formatNepalSchoolAddress,
} from '../lib/nepalLocations';
import type { FestivalConfig, SchoolInvite, UserProfile, UserRole } from '../types/steward';
import { ROLE_LABELS } from '../types/steward';
import { StewardMark, StewardFullLogo } from './StewardLogo';
import {
  FestivalCornerEmblem,
} from './FestivalAtmosphere';

interface AuthOnboardingViewProps {
  firebaseUser: FirebaseUser | null;
  festivalConfig?: FestivalConfig | null;
  onProfileReady: (profile: UserProfile) => void;
  onBackToLanding: () => void;
  initialMode?: 'signin' | 'register_school';
}

interface RolePortalMeta {
  role: Exclude<UserRole, 'super_admin'>;
  hint: string;
  emailPlaceholder: string;
  loginHeadline: string;
  loginSubcopy: string;
  extraFieldLabel: string;
  extraFieldPlaceholder: string;
  extraFieldHelper: string;
  isInviteField?: boolean;
  registerLinkText: string;
  capabilities: string[];
}

const PORTAL_ROLES: RolePortalMeta[] = [
  {
    role: 'school_admin',
    hint: 'Manage school operations, fees, website & subscriptions',
    emailPlaceholder: 'administrator@school.edu.np',
    loginHeadline: 'School Administrator Login',
    loginSubcopy:
      'Sign in to manage students, issue parent/student/staff invitation keys, fees, website publishing, and subscriptions.',
    extraFieldLabel: 'School Code / Subdomain (optional)',
    extraFieldPlaceholder: 'e.g., everest-academy',
    extraFieldHelper:
      'Sign in directly with Google or your school email to access your school workspace, or register a brand-new school after Google sign-in—no invitation key required.',
    isInviteField: false,
    registerLinkText: 'Register a New School with Google',
    capabilities: [
      'Full control of students, teachers, classes, fees, and invites',
      'Website Builder & custom school domain management',
      'Subscription billing & VisionLance support tickets',
    ],
  },
  {
    role: 'principal',
    hint: 'Oversee academics, timetables, exams & staff',
    emailPlaceholder: 'principal@school.edu.np',
    loginHeadline: 'Principal Academic Login',
    loginSubcopy:
      'Access school timetables, examination schedules, report card publishing, and faculty oversight.',
    extraFieldLabel: 'School Invite Code (for first-time join, optional)',
    extraFieldPlaceholder: 'e.g., inv_...',
    extraFieldHelper:
      'First time joining as Principal? Paste the invitation code issued by your School Administrator.',
    isInviteField: true,
    registerLinkText: 'Join your school as Principal with Google & Invite Code',
    capabilities: [
      'Approve exam schedules and publish student report cards',
      'Manage class timetables, staff schedules, and school attendance',
      'Publish campus notices and manage the school website',
    ],
  },
  {
    role: 'teacher',
    hint: 'Attendance, marks entry, homework & review',
    emailPlaceholder: 'teacher@school.edu.np',
    loginHeadline: 'Teacher Classroom Login',
    loginSubcopy:
      'Mark daily attendance, assign homework, grade student submissions, and enter exam marks.',
    extraFieldLabel: 'Teacher Invite Code (optional)',
    extraFieldPlaceholder: 'e.g., inv_...',
    extraFieldHelper:
      'New teachers can join using their verified school email or paste their invitation code here.',
    isInviteField: true,
    registerLinkText: 'Activate Teacher account with Google & Invite Code',
    capabilities: [
      'Mark daily student attendance and enter exam marks',
      'Create homework tasks and grade student submissions',
      'View class timetables and publish student notices',
    ],
  },
  {
    role: 'student',
    hint: 'Timetable, homework submissions & published results',
    emailPlaceholder: 'student@school.edu.np',
    loginHeadline: 'Student Portal Login',
    loginSubcopy:
      'View your class timetable, submit homework online, check published results, and view your school website.',
    extraFieldLabel: 'Student Code / Roll Number or Invite Code (optional)',
    extraFieldPlaceholder: 'e.g., STU-2026-014 or inv_...',
    extraFieldHelper:
      'Students can check daily schedules, submit homework, review published exam marks, and view fee invoices.',
    isInviteField: true,
    registerLinkText: 'Activate Student access via Google & School Invite',
    capabilities: [
      'Check class schedule, attendance, and published results',
      'Submit homework assignments and view teacher feedback',
      'View school fee invoices and watch the official school website',
    ],
  },
  {
    role: 'parent',
    hint: 'Monitor child attendance, results & school fee invoices',
    emailPlaceholder: 'parent.guardian@gmail.com',
    loginHeadline: 'Parent / Guardian Portal Login',
    loginSubcopy:
      'Monitor child attendance & published results, pay school tuition fees online, and watch the school website.',
    extraFieldLabel: "Child's Student Code / Guardian Ref or Invite Code (optional)",
    extraFieldPlaceholder: 'e.g., STU-2026-014 or inv_...',
    extraFieldHelper:
      'Parents can pay open tuition invoices directly to the school, download receipts, and follow campus notices.',
    isInviteField: true,
    registerLinkText: 'Link Parent / Guardian account with Google & School Invite',
    capabilities: [
      'Track child attendance, homework deadlines, and report cards',
      'Pay school fee invoices online and download official receipts',
      'Watch the school website, gallery, and campus notices',
    ],
  },
  {
    role: 'accountant',
    hint: 'Fee structures, invoices, receipts & financial reports',
    emailPlaceholder: 'accounts@school.edu.np',
    loginHeadline: 'School Accountant Login',
    loginSubcopy:
      'Manage fee structures, generate student invoices, verify parent fee receipts, and export ledgers.',
    extraFieldLabel: 'Accountant Invite Code (optional)',
    extraFieldPlaceholder: 'e.g., inv_...',
    extraFieldHelper:
      'First time accessing school billing? Enter the School Accountant invite code from your administrator.',
    isInviteField: true,
    registerLinkText: 'Join Finance Desk with Google & Invite Code',
    capabilities: [
      'Create class-wise fee structures and generate student invoices',
      'Verify parent payments and issue signed receipts',
      'Export school fee collection financial reports',
    ],
  },
  {
    role: 'staff',
    hint: 'School schedules, notices & daily operations',
    emailPlaceholder: 'staff@school.edu.np',
    loginHeadline: 'School Staff Login',
    loginSubcopy:
      'Access campus schedules, operational notices, directory lookups, and daily school coordination.',
    extraFieldLabel: 'Staff Invite Code (optional)',
    extraFieldPlaceholder: 'e.g., inv_...',
    extraFieldHelper:
      'Use your invited staff email or enter the school invitation code provided by administration.',
    isInviteField: true,
    registerLinkText: 'Activate Staff account with Google & Invite Code',
    capabilities: [
      'View school timetables and campus operational notices',
      'Browse student and staff directories',
      'Coordinate daily attendance and school events',
    ],
  },
];

export const AuthOnboardingView: React.FC<AuthOnboardingViewProps> = ({
  firebaseUser,
  festivalConfig,
  onProfileReady,
  onBackToLanding,
  initialMode = 'signin',
}) => {
  const [selectedPortal, setSelectedPortal] =
    useState<Exclude<UserRole, 'super_admin'>>('school_admin');
  const [roleSliderOpen, setRoleSliderOpen] = useState(false);
  const festival = getEffectiveFestivalState(festivalConfig);

  // Clean auth state: standard Sign In, inline Forgot Password, or Google-based Register
  const [authView, setAuthView] = useState<'login' | 'register_google' | 'forgot'>(
    initialMode === 'register_school' ? 'register_google' : 'login'
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [roleReferenceInput, setRoleReferenceInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  // Post-auth workspace setup (when signed in without a Steward profile yet)
  const [setupTab, setSetupTab] = useState<'new_school' | 'claim_invite'>('new_school');
  const [pendingInvites, setPendingInvites] = useState<SchoolInvite[]>([]);
  const [inviteCode, setInviteCode] = useState('');

  // New school registration fields with Nepal Province -> District -> City cascade
  const [ownerName, setOwnerName] = useState(firebaseUser?.displayName || '');
  const [schoolName, setSchoolName] = useState('');
  const [schoolEmail, setSchoolEmail] = useState(firebaseUser?.email || '');
  const [phone, setPhone] = useState('');
  const [province, setProvince] = useState('Bagmati Province');
  const [district, setDistrict] = useState('Kathmandu');
  const [city, setCity] = useState('Kathmandu');
  const [customCity, setCustomCity] = useState('');
  const [streetAddress, setStreetAddress] = useState('');

  useEffect(() => {
    if (firebaseUser?.email) {
      setSchoolEmail((prev) => prev || firebaseUser.email || '');
      setOwnerName((prev) => prev || firebaseUser.displayName || '');
      if (selectedPortal === 'school_admin') {
        setSetupTab('new_school');
        return;
      }
      void findPendingInvitesForEmail(firebaseUser.email).then((invites) => {
        setPendingInvites(invites);
        if (
          invites.length > 0 ||
          inviteCode.trim().startsWith('inv_') ||
          roleReferenceInput.trim().startsWith('inv_')
        ) {
          setSetupTab('claim_invite');
        }
      });
    }
  }, [firebaseUser, selectedPortal, inviteCode, roleReferenceInput]);

  const activeRoleMeta =
    PORTAL_ROLES.find((r) => r.role === selectedPortal) || PORTAL_ROLES[0];

  const availableDistricts = getDistrictsForProvince(province);
  const availableCities = getCitiesForDistrict(province, district);
  const resolvedCity =
    city === '__custom__' ? customCity.trim() || district : city;
  const addressPreview = formatNepalSchoolAddress({
    streetAddress: city === '__custom__' ? '' : streetAddress,
    city: resolvedCity,
    district,
    province,
  });

  const handleSelectRole = (nextRole: Exclude<UserRole, 'super_admin'>) => {
    setSelectedPortal(nextRole);
    setRoleSliderOpen(false);
    setErrorMsg('');
    setInfoMsg('');
    setSetupTab(nextRole === 'school_admin' ? 'new_school' : 'claim_invite');
  };

  const handleRoleRefChange = (val: string) => {
    setRoleReferenceInput(val);
    if (activeRoleMeta.isInviteField && val.trim().startsWith('inv_')) {
      setInviteCode(val.trim());
      setSetupTab('claim_invite');
    }
  };

  const handleGoogleAuth = async () => {
    setErrorMsg('');
    setInfoMsg('');
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
      if (activeRoleMeta.isInviteField && roleReferenceInput.trim().startsWith('inv_')) {
        setInviteCode(roleReferenceInput.trim());
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      if (activeRoleMeta.isInviteField && roleReferenceInput.trim().startsWith('inv_')) {
        setInviteCode(roleReferenceInput.trim());
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('operation-not-allowed')) {
        setErrorMsg(
          'Email/Password sign-in is disabled in Firebase Console. Use "Continue with Google" or enable Email/Password in Firebase Console.'
        );
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    if (!email.trim()) {
      setErrorMsg('Please enter your registered school email address.');
      return;
    }
    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setInfoMsg('Password reset instructions sent to your email address.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not send reset email.');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    if (city === '__custom__' && !customCity.trim()) {
      setErrorMsg('Please enter your municipality or city name.');
      return;
    }
    setErrorMsg('');
    setLoading(true);
    try {
      const { profile } = await registerNewSchoolWorkspace({
        ownerUid: firebaseUser.uid,
        ownerEmail: firebaseUser.email || schoolEmail,
        ownerName: ownerName || firebaseUser.displayName || 'School Administrator',
        schoolName,
        schoolEmail,
        phone,
        city: resolvedCity,
        district,
        province,
        streetAddress: city === '__custom__' ? '' : streetAddress,
        country: 'Nepal',
      });
      onProfileReady(profile);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create school workspace.');
    } finally {
      setLoading(false);
    }
  };

  const handleClaimInvite = async (targetInviteId: string) => {
    if (!firebaseUser || !firebaseUser.email) return;
    setErrorMsg('');
    setLoading(true);
    try {
      const profile = await claimSchoolInvite({
        uid: firebaseUser.uid,
        email: firebaseUser.email,
        displayName: firebaseUser.displayName || firebaseUser.email.split('@')[0],
        inviteId: targetInviteId,
      });
      onProfileReady(profile);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to claim invitation.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!firebaseUser) return;
    try {
      await sendEmailVerification(firebaseUser);
      setInfoMsg('Verification email sent. Refresh after verifying.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not send verification email.');
    }
  };

  return (
    <div className={`min-h-screen ${festival.theme.pageCanvasClass} text-slate-900 dark:text-slate-100 flex flex-col relative`}>
      {festival.active && festival.theme.garlandBarClass && (
        <div className={`h-1 w-full ${festival.theme.garlandBarClass}`} aria-hidden="true" />
      )}
      {festival.active && festival.bannerEnabled && (
        <div
          className={`${festival.theme.bannerBgClass} ${festival.theme.bannerTextClass} border-b ${festival.theme.bannerBorderClass} px-4 sm:px-6 py-2 text-xs relative z-20`}
        >
          <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">
              {festival.theme.symbol} {festival.greeting}
            </span>
            <span className="text-[11px] font-semibold opacity-95">
              {festival.badgeLabel}
            </span>
          </div>
        </div>
      )}

      <header className="border-b border-slate-200/90 dark:border-slate-800 px-4 sm:px-6 py-4 bg-white/95 dark:bg-[#0B172A]/95 backdrop-blur-sm sticky top-0 z-20">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4 sm:gap-6">
          <button
            type="button"
            onClick={onBackToLanding}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0"
          >
            <StewardMark size={30} />
            <span className="text-lg font-bold tracking-tight font-display">Steward</span>
          </button>
          <button
            type="button"
            onClick={onBackToLanding}
            className="text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-cyan-400"
          >
            Return to Home
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start relative z-10">
        {/* Left: Brand Logo, Slide-Bar Role Selector & Role Details */}
        <section className="lg:col-span-5 space-y-6">
          <div className="p-2 rounded-2xl bg-white dark:bg-[#0B172A] border border-slate-200/90 dark:border-slate-800 shadow-[0_4px_20px_rgba(15,23,42,0.05)] w-fit">
            <StewardFullLogo className="w-full max-w-[300px] h-auto" />
          </div>

          <FestivalCornerEmblem festival={festival} />

          <div>
            <p className={`text-xs font-semibold ${festival.theme.kickerTextClass}`}>
              VisionLance Multi-Tenant Portal · Nepal
            </p>
                <h1 className="text-2xl sm:text-3xl font-bold mt-1 text-balance">
                  {firebaseUser ? 'Complete Your Workspace Setup' : 'School Login'}
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                  Select your role below to tailor login options, verification codes, and permissions.
                </p>
              </div>

              {/* Interactive Slide-Bar Role Picker (Refined Light & Dark styling) */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Select Role Portal
                </p>
                <button
                  type="button"
                  onClick={() => setRoleSliderOpen((prev) => !prev)}
                  aria-expanded={roleSliderOpen}
                  className="w-full flex items-center justify-between gap-3 px-4 py-3.5 rounded-xl border border-slate-200/90 dark:border-slate-700 bg-white dark:bg-[#0A1628] text-slate-900 dark:text-white shadow-[0_2px_10px_rgba(15,23,42,0.04)] hover:border-blue-500 dark:hover:border-cyan-500 transition-colors text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <StewardMark size={36} />
                    <div className="min-w-0">
                      <div className="text-sm font-bold truncate text-slate-900 dark:text-white">
                        {ROLE_LABELS[activeRoleMeta.role]}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-300 truncate">
                        {activeRoleMeta.hint}
                      </div>
                    </div>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-blue-600 dark:text-cyan-400 shrink-0 transition-transform duration-200 ${
                      roleSliderOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                <AnimatePresence initial={false}>
                  {roleSliderOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <div className="pt-1 space-y-1.5">
                        {PORTAL_ROLES.map((item) => (
                          <button
                            key={item.role}
                            type="button"
                            onClick={() => handleSelectRole(item.role)}
                            className={`w-full flex items-center gap-3 text-left px-3.5 py-2.5 rounded-lg border transition-colors ${
                              selectedPortal === item.role
                                ? 'bg-blue-50 text-blue-950 border-blue-400 dark:bg-blue-950/70 dark:text-white dark:border-cyan-500 shadow-xs'
                                : 'bg-white dark:bg-[#0E1A2F] border-slate-200/90 dark:border-slate-800 hover:border-blue-400'
                            }`}
                          >
                            <StewardMark size={28} />
                            <div className="min-w-0">
                              <div className="text-sm font-semibold">{ROLE_LABELS[item.role]}</div>
                              <div
                                className={`text-xs mt-0.5 ${
                                  selectedPortal === item.role
                                    ? 'text-blue-700 dark:text-slate-300'
                                    : 'text-slate-500 dark:text-slate-400'
                                }`}
                              >
                                {item.hint}
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Detailed capabilities for selected role */}
                <div className="p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] shadow-xs space-y-2.5 mt-2">
                  <p className="text-xs font-semibold text-blue-700 dark:text-cyan-400">
                    {ROLE_LABELS[activeRoleMeta.role]} Workspace Access
                  </p>
                  <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                    {activeRoleMeta.capabilities.map((cap, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <Check className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400 shrink-0 mt-0.5" />
                        <span>{cap}</span>
                      </li>
                    ))}
                  </ul>
                </div>
          </div>
        </section>

        {/* Right: Clean SaaS Login / Google Register / Onboarding Card */}
        <section
          className={`lg:col-span-7 bg-white dark:bg-[#0E1A2F] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 sm:p-8 space-y-6 shadow-[0_8px_28px_rgba(15,23,42,0.05)] dark:shadow-none ${
            festival.active ? festival.theme.heroGlowClass : ''
          }`}
        >
          {festival.active && (
            <p className={`text-xs font-medium ${festival.theme.kickerTextClass}`}>
              {festival.theme.symbol} {festival.festivalName} · New schools begin with a 7-day trial
              {festival.discountPercent > 0 ? ` and ${festival.discountPercent}% OFF NPR plans.` : '.'}
            </p>
          )}
          {errorMsg && (
            <div className="p-4 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-sm flex items-start gap-3">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}
          {infoMsg && (
            <div className="p-4 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300 text-sm flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{infoMsg}</span>
            </div>
          )}

          {!firebaseUser ? (
            authView === 'register_google' ? (
              /* Register View: Google Account picker directly in place of email/password registration */
              <div className="space-y-6">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-blue-700 dark:text-cyan-400">
                    {ROLE_LABELS[selectedPortal]} Registration
                  </p>
                  <h2 className="text-xl font-bold">
                    Continue with Google ({ROLE_LABELS[selectedPortal]})
                  </h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {selectedPortal === 'school_admin'
                      ? 'Choose your Google email account below to register and launch a new Nepal school workspace.'
                      : `Choose your Google email account below to claim your ${ROLE_LABELS[selectedPortal]} school invitation.`}
                  </p>
                </div>

                <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 space-y-4">
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Email Verification via Google Account
                  </p>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void handleGoogleAuth()}
                    className="w-full py-3.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60 shadow-xs"
                  >
                    <StewardMark size={20} />
                    Choose Google Email &amp; Register
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
                  <span className="text-slate-500 dark:text-slate-400">
                    Already registered on Steward?
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthView('login');
                      setErrorMsg('');
                      setInfoMsg('');
                    }}
                    className="font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
                  >
                    Sign In to Existing Account
                  </button>
                </div>
              </div>
            ) : authView === 'forgot' ? (
              /* Inline Forgot Password Flow */
              <div className="space-y-5">
                <div className="space-y-1">
                  <h2 className="text-xl font-bold">Reset Your Password</h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Enter your school account email to receive a password reset link.
                  </p>
                </div>
                <form onSubmit={handleForgotPasswordSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={activeRoleMeta.emailPlaceholder}
                        className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 px-4 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                  >
                    {loading ? 'Sending Link...' : 'Send Password Reset Link'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>
                <button
                  type="button"
                  onClick={() => {
                    setAuthView('login');
                    setErrorMsg('');
                    setInfoMsg('');
                  }}
                  className="text-xs font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
                >
                  Back to Sign In
                </button>
              </div>
            ) : (
              /* Role-Adaptive School Login Screen */
              <div className="space-y-5">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-blue-700 dark:text-cyan-400">
                    School Login · {ROLE_LABELS[selectedPortal]}
                  </p>
                  <h2 className="text-xl font-bold">{activeRoleMeta.loginHeadline}</h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {activeRoleMeta.loginSubcopy}
                  </p>
                </div>

                {/* Role-specific quick portal context banner */}
                <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-slate-900/80 border border-blue-200/80 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 flex items-start gap-2.5">
                  <Users className="w-4 h-4 text-blue-600 dark:text-cyan-400 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {selectedPortal === 'school_admin'
                        ? 'School Administrator Access'
                        : selectedPortal === 'student' || selectedPortal === 'parent'
                          ? 'Student & Parent Access Ready'
                          : `${ROLE_LABELS[selectedPortal]} Portal Access`}
                    </p>
                    <p>{activeRoleMeta.extraFieldHelper}</p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void handleGoogleAuth()}
                  className="w-full py-3 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60 shadow-xs"
                >
                  <StewardMark size={20} />
                  Continue with Google ({ROLE_LABELS[selectedPortal]})
                </button>

                <div className="relative flex items-center py-1">
                  <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
                  <span className="px-3 text-xs text-slate-400">or sign in with email</span>
                  <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
                </div>

                <form onSubmit={handleSignInSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={activeRoleMeta.emailPlaceholder}
                        className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                      {activeRoleMeta.extraFieldLabel}
                    </label>
                    <div className="relative">
                      <Hash className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                      <input
                        type="text"
                        value={roleReferenceInput}
                        onChange={(e) => handleRoleRefChange(e.target.value)}
                        placeholder={activeRoleMeta.extraFieldPlaceholder}
                        className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setAuthView('forgot');
                          setErrorMsg('');
                          setInfoMsg('');
                        }}
                        className="text-xs font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full pl-9 pr-10 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 px-4 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                  >
                    {loading ? 'Signing In...' : `School Login (${ROLE_LABELS[selectedPortal]})`}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthView('register_google');
                      setErrorMsg('');
                      setInfoMsg('');
                    }}
                    className="font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
                  >
                    {activeRoleMeta.registerLinkText}
                  </button>
                </div>
              </div>
            )
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Signed in as</p>
                  <p className="text-sm font-semibold">{firebaseUser.email}</p>
                </div>
                <div className="flex items-center gap-2">
                  {!firebaseUser.emailVerified && (
                    <button
                      type="button"
                      onClick={handleResendVerification}
                      className="px-3 py-1.5 text-xs font-medium rounded-lg border border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300"
                    >
                      Verify Email
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void signOut(auth)}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Sign Out
                  </button>
                </div>
              </div>

              {selectedPortal !== 'school_admin' ? (
                <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg w-fit">
                  <button
                    type="button"
                    onClick={() => setSetupTab('claim_invite')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md flex items-center gap-1.5 transition-colors ${
                      setupTab === 'claim_invite'
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    Join via School Invite
                  </button>
                  <button
                    type="button"
                    onClick={() => setSetupTab('new_school')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md flex items-center gap-1.5 transition-colors ${
                      setupTab === 'new_school'
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    Register New School
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-sm font-semibold text-blue-700 dark:text-cyan-400">
                  <Building2 className="w-4 h-4" />
                  <span>Register Your New School Workspace</span>
                </div>
              )}

              {(selectedPortal === 'school_admin' || setupTab === 'new_school') ? (
                <form onSubmit={handleCreateSchool} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium mb-1">Administrator Full Name</label>
                      <input
                        type="text"
                        required
                        value={ownerName}
                        onChange={(e) => setOwnerName(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">School Name</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g., Everest Horizon Academy"
                        value={schoolName}
                        onChange={(e) => setSchoolName(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Official School Email</label>
                      <input
                        type="email"
                        required
                        value={schoolEmail}
                        onChange={(e) => setSchoolEmail(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Phone Number</label>
                      <input
                        type="text"
                        required
                        placeholder="+977-1-4000000"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                    </div>

                    {/* Cascading Province -> District -> City Selection (Nepal) */}
                    <div>
                      <label className="block text-xs font-medium mb-1">Province</label>
                      <select
                        required
                        value={province}
                        onChange={(e) => {
                          const nextProv = e.target.value;
                          setProvince(nextProv);
                          const nextDists = getDistrictsForProvince(nextProv);
                          const nextDist = nextDists[0]?.name || '';
                          setDistrict(nextDist);
                          const nextCities = getCitiesForDistrict(nextProv, nextDist);
                          setCity(nextCities[0] || '');
                          setCustomCity('');
                        }}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      >
                        {NEPAL_PROVINCES.map((p) => (
                          <option key={p.name} value={p.name}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">District</label>
                      <select
                        required
                        value={district}
                        onChange={(e) => {
                          const nextDist = e.target.value;
                          setDistrict(nextDist);
                          const nextCities = getCitiesForDistrict(province, nextDist);
                          setCity(nextCities[0] || '');
                          setCustomCity('');
                        }}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      >
                        {availableDistricts.map((d) => (
                          <option key={d.name} value={d.name}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">City / Municipality</label>
                      <select
                        required
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      >
                        {availableCities.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                        <option value="__custom__">Other Municipality / City</option>
                      </select>
                    </div>
                    {city === '__custom__' ? (
                      <div>
                        <label className="block text-xs font-medium mb-1">Custom City / Municipality</label>
                        <input
                          type="text"
                          required
                          placeholder="Enter city or rural municipality"
                          value={customCity}
                          onChange={(e) => setCustomCity(e.target.value)}
                          className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                        />
                      </div>
                    ) : (
                      <div>
                        <label className="block text-xs font-medium mb-1">
                          Ward / Tole / Street (optional)
                        </label>
                        <input
                          type="text"
                          placeholder="e.g., Ward 5, New Baneshwor"
                          value={streetAddress}
                          onChange={(e) => setStreetAddress(e.target.value)}
                          className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                        />
                      </div>
                    )}
                    <div>
                      <label className="block text-xs font-medium mb-1">Country</label>
                      <input
                        type="text"
                        value="Nepal"
                        disabled
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900/60 text-slate-600 dark:text-slate-400"
                      />
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-slate-900/70 border border-blue-200/80 dark:border-slate-800 text-xs flex items-start gap-2.5">
                    <MapPin className="w-4 h-4 text-blue-600 dark:text-cyan-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-white">
                        School Location Details: {addressPreview}
                      </p>
                      <p className="text-slate-600 dark:text-slate-400 mt-0.5">
                        This province, district, and city hierarchy automatically configures your school address and initial school website contact details.
                      </p>
                    </div>
                  </div>

                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    New schools start with a full-featured 7-day trial workspace isolated strictly to your school.
                  </p>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors disabled:opacity-60"
                  >
                    {loading ? 'Provisioning School Workspace...' : 'Create School Workspace'}
                  </button>
                </form>
              ) : (
                <div className="space-y-4">
                  {pendingInvites.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-slate-500">
                        Pending Invitations for {firebaseUser.email}
                      </p>
                      {pendingInvites.map((inv) => (
                        <div
                          key={inv.id}
                          className="p-4 rounded-lg border border-cyan-200 dark:border-cyan-900 bg-cyan-50/50 dark:bg-cyan-950/30 flex items-center justify-between gap-4"
                        >
                          <div>
                            <p className="text-sm font-semibold">{inv.schoolName}</p>
                            <p className="text-xs text-slate-600 dark:text-slate-400">
                              Role: {ROLE_LABELS[inv.role]} · Code: {inv.id}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={loading}
                            onClick={() => void handleClaimInvite(inv.id)}
                            className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold whitespace-nowrap"
                          >
                            Accept &amp; Join
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="space-y-2">
                    <label className="block text-xs font-medium">
                      Enter {ROLE_LABELS[selectedPortal]} Invitation Key
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <div className="relative flex-1">
                        <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                        <input
                          type="text"
                          value={inviteCode}
                          onChange={(e) => setInviteCode(e.target.value)}
                          placeholder="inv_..."
                          className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={loading || !inviteCode.trim()}
                        onClick={() => void handleClaimInvite(inviteCode)}
                        className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-50 whitespace-nowrap"
                      >
                        Join School
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  );
};
