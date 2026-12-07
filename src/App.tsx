import React, { useState, useEffect, useCallback } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { collection, doc, getDoc, getDocs, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  signInWithPopup,
  isAuthorizedSuperAdminEmail,
  signOut,
} from './lib/firebase';
import {
  DEFAULT_SUBSCRIPTION_PLANS,
  ensureSuperAdminBootstrap,
  fetchPublicPlans,
} from './lib/stewardService';
import { DEFAULT_FESTIVAL_CONFIG, getEffectiveFestivalState } from './lib/festivals';
import { FestivalAtmosphere, ScrollFestivalFlyer } from './components/FestivalAtmosphere';
import type {
  UserProfile,
  SubscriptionPlan,
  SchoolWebsite,
  Notice,
  PlatformNotification,
  StaffMember,
  SuperAdminSessionState,
  FestivalConfig,
} from './types/steward';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './components/LandingPage';
import { AuthOnboardingView } from './components/AuthOnboardingView';
import { SchoolWorkspace } from './components/SchoolWorkspace';
import { SuperAdminAuthPage } from './components/SuperAdminAuthPage';
import { SuperAdminDashboard } from './components/SuperAdminDashboard';
import { PublicWebsiteView } from './components/PublicWebsiteView';
import { StewardLoadingScreen } from './components/StewardLogo';
import { LegalSupportView, type LegalSection } from './components/LegalSupportView';

function StewardApp() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('steward_theme') === 'dark';
    } catch {
      return false;
    }
  });

  const [routePath, setRoutePath] = useState<string>(() => window.location.pathname);

  const navigateTo = useCallback((path: string) => {
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setRoutePath(path);
  }, []);

  useEffect(() => {
    const onPop = () => setRoutePath(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    try {
      const currentUrl = `${window.location.origin}${window.location.pathname}`;
      const canonical = document.querySelector('link[rel="canonical"]');
      if (canonical) canonical.setAttribute('href', currentUrl);
      const ogUrl = document.querySelector('meta[property="og:url"]');
      if (ogUrl) ogUrl.setAttribute('content', currentUrl);
    } catch {
      // Ignore DOM metadata sync issues
    }
  }, [routePath]);

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [firebaseSuperAuthorized, setFirebaseSuperAuthorized] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authModalMode, setAuthModalMode] = useState<'none' | 'signin' | 'register_school'>('none');
  const [showLandingOverSetup, setShowLandingOverSetup] = useState(false);

  // Independent Super Admin session held strictly in memory (never browser storage)
  const [gateToken, setGateToken] = useState<string | null>(null);
  const [superAdminSession, setSuperAdminSession] = useState<SuperAdminSessionState | null>(null);
  const [superLogoutReason, setSuperLogoutReason] = useState<string>('');

  const [plans, setPlans] = useState<SubscriptionPlan[]>(DEFAULT_SUBSCRIPTION_PLANS);
  const [publishedWebsites, setPublishedWebsites] = useState<SchoolWebsite[]>([]);
  const [platformNotifications, setPlatformNotifications] = useState<PlatformNotification[]>([]);
  const [festivalConfig, setFestivalConfig] = useState<FestivalConfig>(DEFAULT_FESTIVAL_CONFIG);

  const [publicPreview, setPublicPreview] = useState<{
    website: SchoolWebsite;
    notices: Notice[];
    staff: StaffMember[];
    unavailableReason?: 'suspended' | 'deleted' | null;
  } | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('steward_theme', darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage failures
    }
  }, [darkMode]);

  useEffect(() => {
    void fetchPublicPlans().then(setPlans);
    let active = true;
    const unsubWebsites = onSnapshot(
      query(collection(db, 'websites'), where('published', '==', true), limit(60)),
      async (snap) => {
        const candidates = snap.docs
          .map((d) => d.data() as SchoolWebsite)
          .filter((w) => w.published && !w.suspended);
        const verified = await Promise.all(
          candidates.map(async (site) => {
            try {
              const schSnap = await getDoc(doc(db, 'schools', site.schoolId));
              if (!schSnap.exists()) return null;
              const schStatus = (schSnap.data() as { status?: string }).status;
              return schStatus === 'active' ? site : null;
            } catch {
              // Firestore rules deny public get on non-active/suspended schools
              return null;
            }
          })
        );
        if (!active) return;
        setPublishedWebsites(verified.filter((s): s is SchoolWebsite => s !== null));
      },
      () => {
        if (active) setPublishedWebsites([]);
      }
    );
    const unsubPlatformNotifs = onSnapshot(
      query(collection(db, 'platformNotifications'), orderBy('createdAt', 'desc'), limit(25)),
      (snap) => {
        if (!active) return;
        setPlatformNotifications(snap.docs.map((d) => d.data() as PlatformNotification));
      },
      () => {
        if (active) setPlatformNotifications([]);
      }
    );
    const unsubFestival = onSnapshot(
      doc(db, 'platformConfig', 'festivalConfig'),
      (snap) => {
        if (!active) return;
        if (snap.exists()) {
          setFestivalConfig(snap.data() as FestivalConfig);
        } else {
          setFestivalConfig(DEFAULT_FESTIVAL_CONFIG);
        }
      },
      () => {
        if (active) setFestivalConfig(DEFAULT_FESTIVAL_CONFIG);
      }
    );
    return () => {
      active = false;
      unsubWebsites();
      unsubPlatformNotifs();
      unsubFestival();
    };
  }, []);

  useEffect(() => {
    let active = true;
    const withTimeout = <T,>(promise: Promise<T>, ms: number, label: string): Promise<T> =>
      new Promise<T>((resolve, reject) => {
        const t = window.setTimeout(() => reject(new Error(`${label} timed out`)), ms);
        promise.then(
          (val) => {
            window.clearTimeout(t);
            resolve(val);
          },
          (err) => {
            window.clearTimeout(t);
            reject(err);
          }
        );
      });

    // Guarantee initial loading screen never hangs indefinitely if Firebase/network stalls
    const readyTimer = window.setTimeout(() => {
      if (active) setAuthReady(true);
    }, 2500);

    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!active) return;
      setFirebaseUser(fbUser);
      if (!fbUser) {
        setUserProfile(null);
        setFirebaseSuperAuthorized(false);
        setShowLandingOverSetup(false);
        setAuthReady(true);
        window.clearTimeout(readyTimer);
        return;
      }
      setShowLandingOverSetup(false);

      try {
        let hasSuperAccess = false;
        if (isAuthorizedSuperAdminEmail(fbUser.email) && fbUser.emailVerified) {
          hasSuperAccess = true;
          // Run bootstrap in background so it never blocks UI initialization
          void ensureSuperAdminBootstrap(
            fbUser.uid,
            fbUser.email || '',
            fbUser.displayName || 'VisionLance Super Admin'
          ).catch(() => undefined);
        } else if (fbUser.emailVerified) {
          const saSnap = await withTimeout(
            getDoc(doc(db, 'superAdmins', fbUser.uid)),
            3000,
            'superAdmins lookup'
          );
          hasSuperAccess = saSnap.exists();
        }
        if (!active) return;
        setFirebaseSuperAuthorized(hasSuperAccess);

        const profileSnap = await withTimeout(
          getDoc(doc(db, 'users', fbUser.uid)),
          3000,
          'user profile lookup'
        );
        if (!active) return;
        if (profileSnap.exists()) {
          setUserProfile(profileSnap.data() as UserProfile);
          setAuthModalMode('none');
        } else {
          setUserProfile(null);
        }
      } catch {
        if (!active) return;
        setUserProfile(null);
      } finally {
        if (active) {
          setAuthReady(true);
          window.clearTimeout(readyTimer);
        }
      }
    });
    return () => {
      active = false;
      window.clearTimeout(readyTimer);
      unsub();
    };
  }, []);

  const handleConnectFirebaseForSuperAdmin = async () => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (!isAuthorizedSuperAdminEmail(cred.user.email)) {
        const saSnap = await getDoc(doc(db, 'superAdmins', cred.user.uid));
        if (!saSnap.exists()) {
          await signOut(auth);
        }
      }
    } catch {
      // Handled silently or retried by user
    }
  };

  const openPublicWebsite = async (
    site: SchoolWebsite,
    preloadedNotices?: Notice[],
    preloadedStaff?: StaffMember[]
  ) => {
    let unavailableReason: 'suspended' | 'deleted' | null = site.suspended ? 'suspended' : null;
    if (!unavailableReason) {
      try {
        const schSnap = await getDoc(doc(db, 'schools', site.schoolId));
        if (!schSnap.exists()) {
          unavailableReason = 'deleted';
        } else if ((schSnap.data() as { status?: string }).status !== 'active') {
          unavailableReason = 'suspended';
        }
      } catch {
        unavailableReason = 'suspended';
      }
    }

    let siteNotices = preloadedNotices || [];
    if (!preloadedNotices && !unavailableReason) {
      try {
        const nSnap = await getDocs(
          query(
            collection(db, 'notices'),
            where('schoolId', '==', site.schoolId),
            where('publishedToWebsite', '==', true)
          )
        );
        siteNotices = nSnap.docs.map((d) => d.data() as Notice);
      } catch {
        siteNotices = [];
      }
    }
    setPublicPreview({
      website: site,
      notices: siteNotices,
      staff: preloadedStaff || [],
      unavailableReason,
    });
  };

  if (publicPreview) {
    return (
      <PublicWebsiteView
        website={publicPreview.website}
        notices={publicPreview.notices}
        staff={publicPreview.staff}
        unavailableReason={publicPreview.unavailableReason}
        onClose={() => setPublicPreview(null)}
      />
    );
  }

  const normalizedRoute = routePath.replace(/\/+$/, '') || '/';
  const legalSection: LegalSection | null =
    normalizedRoute === '/privacy' || normalizedRoute.endsWith('/privacy')
      ? 'privacy'
      : normalizedRoute === '/terms' || normalizedRoute.endsWith('/terms')
        ? 'terms'
        : normalizedRoute === '/support' || normalizedRoute.endsWith('/support')
          ? 'support'
          : null;

  const effectiveFestival = getEffectiveFestivalState(festivalConfig);

  const renderStewardView = () => {
    if (legalSection) {
      return (
        <LegalSupportView
          initialSection={legalSection}
          festivalConfig={festivalConfig}
          darkMode={darkMode}
          onToggleTheme={() => setDarkMode((d) => !d)}
          onChangeSection={(sec) => {
            navigateTo(`/${sec}`);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onBackToHome={() => {
            navigateTo('/');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      );
    }

    // Dedicated independent /superadmin route (strictly separated from school dashboards)
    if (routePath.startsWith('/superadmin')) {
      if (superAdminSession) {
        return (
          <SuperAdminDashboard
            session={superAdminSession}
            firebaseConnected={firebaseSuperAuthorized}
            firebaseUserEmail={firebaseUser?.email}
            onConnectFirebase={handleConnectFirebaseForSuperAdmin}
            darkMode={darkMode}
            onToggleTheme={() => setDarkMode((d) => !d)}
            onPreviewSite={(site) => void openPublicWebsite(site)}
            onLogout={(reason) => {
              setSuperAdminSession(null);
              setGateToken(null);
              setSuperLogoutReason(
                reason === 'inactivity_timeout'
                  ? 'Signed out automatically due to inactivity.'
                  : reason === 'session_expired'
                    ? 'Super Admin session expired. Please sign in again.'
                    : ''
              );
            }}
          />
        );
      }
      return (
        <SuperAdminAuthPage
          initialGateToken={gateToken}
          onAuthenticated={(sess) => {
            setSuperLogoutReason('');
            setSuperAdminSession(sess);
          }}
          onBackToSite={() => {
            setGateToken(null);
            setSuperLogoutReason('');
            setAuthModalMode('none');
            setShowLandingOverSetup(true);
            navigateTo('/');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      );
    }

    if (!authReady) {
      return (
        <StewardLoadingScreen
          message="Initializing Steward..."
          fallbackLabel="Continue to Home"
          onFallbackAction={() => {
            setShowLandingOverSetup(true);
            setAuthReady(true);
          }}
        />
      );
    }

    // Authenticated School User with active workspace (never opens Super Admin dashboard from here)
    if (firebaseUser && userProfile && userProfile.schoolId && userProfile.role !== 'super_admin') {
      if (userProfile.status !== 'active') {
        return (
          <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#071120] p-6">
            <div className="max-w-md w-full bg-white dark:bg-[#0E1A2F] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
              <h2 className="text-lg font-bold">Account {userProfile.status}</h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Your school account is currently marked as {userProfile.status}. Please contact your School Administrator.
              </p>
              <button
                type="button"
                onClick={() => void signOut(auth)}
                className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold"
              >
                Sign Out
              </button>
            </div>
          </div>
        );
      }

      return (
        <SchoolWorkspace
          currentUser={userProfile}
          platformNotifications={platformNotifications}
          festivalConfig={festivalConfig}
          darkMode={darkMode}
          onToggleTheme={() => setDarkMode((d) => !d)}
          onPreviewWebsite={(site, n, s) => void openPublicWebsite(site, n, s)}
          onResetWorkspace={() => {
            setUserProfile(null);
            setAuthModalMode('none');
            setShowLandingOverSetup(true);
            navigateTo('/');
          }}
        />
      );
    }

    // Signed in without a school workspace yet OR explicit Auth screen
    if (authModalMode !== 'none' || (firebaseUser && !showLandingOverSetup)) {
      return (
        <AuthOnboardingView
          firebaseUser={firebaseUser}
          festivalConfig={festivalConfig}
          initialMode={authModalMode === 'register_school' ? 'register_school' : 'signin'}
          onProfileReady={(profile) => {
            setUserProfile(profile);
            setAuthModalMode('none');
            setShowLandingOverSetup(false);
          }}
          onBackToLanding={() => {
            setAuthModalMode('none');
            setShowLandingOverSetup(true);
            navigateTo('/');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      );
    }

    return (
      <>
        {superLogoutReason && (
          <div className="bg-amber-950 text-amber-200 text-xs px-4 py-2 text-center">
            {superLogoutReason}
          </div>
        )}
        <LandingPage
          plans={plans}
          publishedWebsites={publishedWebsites}
          platformNotifications={platformNotifications}
          festivalConfig={festivalConfig}
          darkMode={darkMode}
          pendingSetupEmail={firebaseUser && !userProfile ? firebaseUser.email : null}
          onToggleTheme={() => setDarkMode((d) => !d)}
          onOpenAuth={(mode) => {
            setShowLandingOverSetup(false);
            setAuthModalMode(mode);
          }}
          onOpenSuperAdmin={() => navigateTo('/superadmin')}
          onOpenPublicSite={(site) => void openPublicWebsite(site)}
          onOpenLegal={(section) => {
            navigateTo(`/${section}`);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      </>
    );
  };

  return (
    <>
      {authReady && (
        <>
          <FestivalAtmosphere festival={effectiveFestival} />
          <ScrollFestivalFlyer festival={effectiveFestival} />
        </>
      )}
      {renderStewardView()}
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StewardApp />
    </ErrorBoundary>
  );
}
