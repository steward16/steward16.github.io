import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  runTransaction,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  Building2,
  CreditCard,
  CheckCircle2,
  XCircle,
  Settings,
  LifeBuoy,
  ShieldAlert,
  LayoutDashboard,
  Layers,
  LogOut,
  Moon,
  Sun,
  Menu,
  X,
  Send,
  Eye,
  Users,
  UserCog,
  Plus,
  Trash2,
  Clock,
  ShieldCheck,
  Copy,
  RefreshCw,
  AlertTriangle,
  KeyRound,
  Bell,
  Sparkles,
} from 'lucide-react';
import {
  db,
  auth,
  handleFirestoreError,
  OperationType,
  CONFIGURED_BASE_DOMAIN,
  isAuthorizedSuperAdminEmail,
} from '../lib/firebase';
import {
  DEFAULT_GRADING_SCALE,
  DEFAULT_SUBSCRIPTION_PLANS,
  deleteAccountByAdmin,
  deleteSchoolAndWorkspace,
  fetchPublicPlans,
  fileToDataUrl,
  logAudit,
  makeId,
  normalizeTransactionId,
  safeDeleteDoc,
  seedPilotDemoSchool,
  slugify,
} from '../lib/stewardService';
import {
  FESTIVAL_THEMES,
  DEFAULT_FESTIVAL_CONFIG,
  getEffectiveFestivalState,
  clampFestivalDiscount,
} from '../lib/festivals';
import {
  NEPAL_PROVINCES,
  getDistrictsForProvince,
  getCitiesForDistrict,
  formatNepalSchoolAddress,
} from '../lib/nepalLocations';
import type {
  UserProfile,
  School,
  SchoolInvite,
  SchoolSubscription,
  SubscriptionPlan,
  SubscriptionOrder,
  SubscriptionPayment,
  StewardPaymentProviderConfig,
  SupportTicket,
  SupportMessage,
  AuditLog,
  SchoolWebsite,
  GatewayStatusResponse,
  Student,
  StaffMember,
  SuperAdminSessionState,
  BackendSuperAdminAccount,
  PlatformSettings,
  PlatformNotification,
  SecurityEvent,
  FestivalConfig,
  FestivalPresetId,
} from '../types/steward';
import { StewardMark } from './StewardLogo';

interface SuperAdminDashboardProps {
  session: SuperAdminSessionState;
  firebaseConnected: boolean;
  firebaseUserEmail?: string | null;
  onConnectFirebase: () => Promise<void>;
  darkMode: boolean;
  onToggleTheme: () => void;
  onPreviewSite: (site: SchoolWebsite) => void;
  onLogout: (reason?: string) => void;
}

type AdminTab =
  | 'overview'
  | 'schools'
  | 'school_admins'
  | 'payments'
  | 'plans'
  | 'payment_settings'
  | 'platform_settings'
  | 'notifications'
  | 'support'
  | 'audit';

export const SuperAdminDashboard: React.FC<SuperAdminDashboardProps> = ({
  session,
  firebaseConnected,
  firebaseUserEmail,
  onConnectFirebase,
  darkMode,
  onToggleTheme,
  onPreviewSite,
  onLogout,
}) => {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Firestore multi-tenant live data (populated when Firebase admin auth is connected)
  const [schools, setSchools] = useState<School[]>([]);
  const [subscriptions, setSubscriptions] = useState<SchoolSubscription[]>([]);
  const [plans, setPlans] = useState<SubscriptionPlan[]>(DEFAULT_SUBSCRIPTION_PLANS);
  const [orders, setOrders] = useState<SubscriptionOrder[]>([]);
  const [payments, setPayments] = useState<SubscriptionPayment[]>([]);
  const [providerConfig, setProviderConfig] = useState<StewardPaymentProviderConfig>({
    esewaQrEnabled: true,
    esewaAccountName: 'VisionLance — Steward Subscriptions',
    esewaInstructions:
      'Scan the eSewa QR code using your eSewa app, enter the exact NPR order amount, include your School Name in remarks, then enter the eSewa Transaction ID and upload your payment screenshot for Super Admin verification.',
    esewaQrImageDataUrl: '/assets/aistudio/IMG_20261202_190043_f000d38b.png',
    cardGatewayEnabled: false,
    cardGatewayName: 'Nepal Card Payment Gateway',
    cardGatewayMode: 'unconfigured',
    currency: 'NPR',
    updatedAt: '',
  });
  const [websites, setWebsites] = useState<SchoolWebsite[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [ticketMessages, setTicketMessages] = useState<SupportMessage[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [schoolInvites, setSchoolInvites] = useState<SchoolInvite[]>([]);
  const [allStudents, setAllStudents] = useState<Student[]>([]);
  const [allTeachers, setAllTeachers] = useState<StaffMember[]>([]);
  const [platformNotifications, setPlatformNotifications] = useState<PlatformNotification[]>([]);
  const [gatewayStatus, setGatewayStatus] = useState<GatewayStatusResponse | null>(null);

  // Backend Super Admin state
  const [superAdmins, setSuperAdmins] = useState<BackendSuperAdminAccount[]>([]);
  const [platformSettings, setPlatformSettings] = useState<PlatformSettings>({
    platformName: 'Steward by VisionLance',
    supportEmail: 'visionlance16@gmail.com',
    defaultCountry: 'Nepal',
    defaultTrialDays: 7,
    requireSchoolApproval: false,
    inactivityTimeoutMinutes: session.inactivityTimeoutMinutes || 15,
    baseDomain: CONFIGURED_BASE_DOMAIN,
    updatedAt: '',
  });
  const [securityEvents, setSecurityEvents] = useState<SecurityEvent[]>([]);
  const [festivalConfig, setFestivalConfig] = useState<FestivalConfig>(DEFAULT_FESTIVAL_CONFIG);
  const [savingFestival, setSavingFestival] = useState(false);
  const [seedingDemo, setSeedingDemo] = useState(false);

  // UI controls & filters
  const [schoolFilter, setSchoolFilter] = useState<'all' | 'pending' | 'active' | 'suspended'>('all');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<
    'all' | 'pending_verification' | 'approved' | 'rejected'
  >('all');
  const [schoolAdminSearch, setSchoolAdminSearch] = useState('');
  const [accountViewScope, setAccountViewScope] = useState<'admins' | 'all'>('admins');
  const [selectedSchool, setSelectedSchool] = useState<School | null>(null);
  const [deleteSchoolTarget, setDeleteSchoolTarget] = useState<School | null>(null);
  const [deleteSchoolConfirmText, setDeleteSchoolConfirmText] = useState('');
  const [deletingSchool, setDeletingSchool] = useState(false);
  const [deleteUserTarget, setDeleteUserTarget] = useState<UserProfile | null>(null);
  const [deleteUserConfirmText, setDeleteUserConfirmText] = useState('');
  const [deletingUser, setDeletingUser] = useState(false);
  const [proofModal, setProofModal] = useState<SubscriptionPayment | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [confirmedEsewaReceipt, setConfirmedEsewaReceipt] = useState(false);
  const [proofReviewSubmitting, setProofReviewSubmitting] = useState(false);
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  // Manual school add form (cascading Nepal Province -> District -> City)
  const [showAddSchool, setShowAddSchool] = useState(false);
  const [newSchoolName, setNewSchoolName] = useState('');
  const [newSchoolEmail, setNewSchoolEmail] = useState('');
  const [newSchoolProvince, setNewSchoolProvince] = useState('Bagmati Province');
  const [newSchoolDistrict, setNewSchoolDistrict] = useState('Kathmandu');
  const [newSchoolCity, setNewSchoolCity] = useState('Kathmandu');
  const [newSchoolCustomCity, setNewSchoolCustomCity] = useState('');
  const [newSchoolStreet, setNewSchoolStreet] = useState('');
  const [newSchoolPhone, setNewSchoolPhone] = useState('');

  // Custom subscription duration in School Inspector
  const [assignPlanId, setAssignPlanId] = useState('plan_enterprise');
  const [assignDays, setAssignDays] = useState(30);

  // New Package Creator
  const [showAddPlan, setShowAddPlan] = useState(false);
  const [newPlanName, setNewPlanName] = useState('');
  const [newPlanCode, setNewPlanCode] = useState('');
  const [newPlanTagline, setNewPlanTagline] = useState('');
  const [newPlanMonthly, setNewPlanMonthly] = useState(2500);
  const [newPlanAnnual, setNewPlanAnnual] = useState(25000);
  const [newPlanStudents, setNewPlanStudents] = useState(800);
  const [newPlanTeachers, setNewPlanTeachers] = useState(60);
  const [newPlanWebsite, setNewPlanWebsite] = useState(true);
  const [newPlanExams, setNewPlanExams] = useState(true);
  const [newPlanFees, setNewPlanFees] = useState(true);
  const [newPlanParent, setNewPlanParent] = useState(true);
  const [newPlanFeaturesText, setNewPlanFeaturesText] = useState(
    'Student & staff management\nAttendance & timetables\nExams & fee collection'
  );

  // Authorize additional Super Admin
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [issuedSubAdminKey, setIssuedSubAdminKey] = useState('');

  // School Administration Invitation Key form
  const [inviteSchoolId, setInviteSchoolId] = useState('');
  const [inviteAdminName, setInviteAdminName] = useState('');
  const [inviteAdminEmail, setInviteAdminEmail] = useState('');
  const [inviteAdminRole, setInviteAdminRole] = useState<'school_admin' | 'principal'>('school_admin');
  const [copiedInviteId, setCopiedInviteId] = useState('');

  // Support reply
  const [replyMap, setReplyMap] = useState<Record<string, string>>({});

  // Steward Admin Notification Transfer composer
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMessage, setNotifMessage] = useState('');
  const [notifCategory, setNotifCategory] = useState<PlatformNotification['category']>('announcement');
  const [notifScope, setNotifScope] = useState<'public_bell' | 'school_inbox' | 'both'>('public_bell');
  const [notifTargetSchoolId, setNotifTargetSchoolId] = useState('');
  const [sendingNotif, setSendingNotif] = useState(false);

  // Inactivity timer
  const timeoutMinutes = Math.max(2, platformSettings.inactivityTimeoutMinutes || session.inactivityTimeoutMinutes || 15);
  const timeoutMs = timeoutMinutes * 60_000;
  const lastActivityRef = useRef<number>(Date.now());
  const [secondsLeft, setSecondsLeft] = useState<number>(Math.floor(timeoutMs / 1000));

  const actorUid = auth.currentUser?.uid || session.admin.id;
  const actorEmail = session.admin.email;

  const performSecureLogout = useCallback(
    async (reason = 'manual_logout') => {
      try {
        await fetch('/api/superadmin/logout', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.token}`,
          },
          body: JSON.stringify({ reason }),
        });
      } catch {
        // Proceed with client logout regardless
      }
      onLogout(reason);
    },
    [onLogout, session.token]
  );

  // Activity tracking & automatic logout on inactivity
  useEffect(() => {
    lastActivityRef.current = Date.now();
    const markActive = () => {
      lastActivityRef.current = Date.now();
    };
    const events: (keyof WindowEventMap)[] = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, markActive, { passive: true }));

    const interval = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((lastActivityRef.current + timeoutMs - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining <= 0) {
        window.clearInterval(interval);
        void performSecureLogout('inactivity_timeout');
      }
    }, 1000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, markActive));
      window.clearInterval(interval);
    };
  }, [timeoutMs, performSecureLogout]);

  const fetchBackendSuperData = useCallback(async () => {
    const headers = { Authorization: `Bearer ${session.token}` };
    try {
      const [adminsRes, settingsRes, eventsRes] = await Promise.all([
        fetch('/api/superadmin/admins', { headers }),
        fetch('/api/superadmin/platform-settings', { headers }),
        fetch('/api/superadmin/security-events', { headers }),
      ]);
      if (adminsRes.status === 401 || settingsRes.status === 401) {
        onLogout('session_expired');
        return;
      }
      if (adminsRes.ok) {
        const d = (await adminsRes.json()) as { admins: BackendSuperAdminAccount[] };
        setSuperAdmins(d.admins || []);
      }
      if (settingsRes.ok) {
        const d = (await settingsRes.json()) as { settings: PlatformSettings };
        if (d.settings) setPlatformSettings(d.settings);
      }
      if (eventsRes.ok) {
        const d = (await eventsRes.json()) as { events: SecurityEvent[] };
        setSecurityEvents(d.events || []);
      }
    } catch {
      // Non-fatal network warning
    }
  }, [session.token, onLogout]);

  useEffect(() => {
    void fetchBackendSuperData();
    void fetch('/api/payments/gateway-status')
      .then((r) => r.json())
      .then((d: GatewayStatusResponse) => setGatewayStatus(d))
      .catch(() => setGatewayStatus(null));
  }, [fetchBackendSuperData]);

  // Firestore listeners (mounted only when Firebase authorized Super Admin is connected)
  useEffect(() => {
    if (!firebaseConnected) {
      void fetchPublicPlans().then(setPlans);
      return;
    }

    const unsubs = [
      onSnapshot(
        collection(db, 'schools'),
        (s) => setSchools(s.docs.map((d) => d.data() as School)),
        (e) => handleFirestoreError(e, OperationType.LIST, 'schools')
      ),
      onSnapshot(
        collection(db, 'subscriptions'),
        (s) => setSubscriptions(s.docs.map((d) => d.data() as SchoolSubscription)),
        (e) => handleFirestoreError(e, OperationType.LIST, 'subscriptions')
      ),
      onSnapshot(
        collection(db, 'subscriptionPlans'),
        (s) => {
          if (!s.empty) {
            const list = s.docs.map((d) => d.data() as SubscriptionPlan);
            setPlans(list.sort((a, b) => a.monthlyPriceNpr - b.monthlyPriceNpr));
          }
        },
        (e) => handleFirestoreError(e, OperationType.LIST, 'subscriptionPlans')
      ),
      onSnapshot(
        collection(db, 'subscriptionOrders'),
        (s) => setOrders(s.docs.map((d) => d.data() as SubscriptionOrder)),
        (e) => handleFirestoreError(e, OperationType.LIST, 'subscriptionOrders')
      ),
      onSnapshot(
        collection(db, 'subscriptionPayments'),
        (s) =>
          setPayments(
            s.docs
              .map((d) => d.data() as SubscriptionPayment)
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          ),
        (e) => handleFirestoreError(e, OperationType.LIST, 'subscriptionPayments')
      ),
      onSnapshot(
        doc(db, 'paymentProviders', 'stewardConfig'),
        (s) => {
          if (s.exists()) setProviderConfig(s.data() as StewardPaymentProviderConfig);
        },
        (e) => handleFirestoreError(e, OperationType.GET, 'paymentProviders/stewardConfig')
      ),
      onSnapshot(
        doc(db, 'platformConfig', 'festivalConfig'),
        (s) => {
          if (s.exists()) setFestivalConfig(s.data() as FestivalConfig);
        },
        () => undefined
      ),
      onSnapshot(
        collection(db, 'websites'),
        (s) => setWebsites(s.docs.map((d) => d.data() as SchoolWebsite)),
        (e) => handleFirestoreError(e, OperationType.LIST, 'websites')
      ),
      onSnapshot(
        collection(db, 'supportTickets'),
        (s) =>
          setTickets(
            s.docs
              .map((d) => d.data() as SupportTicket)
              .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
          ),
        (e) => handleFirestoreError(e, OperationType.LIST, 'supportTickets')
      ),
      onSnapshot(
        collection(db, 'supportMessages'),
        (s) => setTicketMessages(s.docs.map((d) => d.data() as SupportMessage)),
        (e) => handleFirestoreError(e, OperationType.LIST, 'supportMessages')
      ),
      onSnapshot(
        collection(db, 'auditLogs'),
        (s) =>
          setAuditLogs(
            s.docs
              .map((d) => d.data() as AuditLog)
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          ),
        (e) => handleFirestoreError(e, OperationType.LIST, 'auditLogs')
      ),
      onSnapshot(
        collection(db, 'users'),
        (s) => setAllUsers(s.docs.map((d) => d.data() as UserProfile)),
        (e) => handleFirestoreError(e, OperationType.LIST, 'users')
      ),
      onSnapshot(
        collection(db, 'students'),
        (s) => setAllStudents(s.docs.map((d) => d.data() as Student)),
        (e) => handleFirestoreError(e, OperationType.LIST, 'students')
      ),
      onSnapshot(
        collection(db, 'teachers'),
        (s) => setAllTeachers(s.docs.map((d) => d.data() as StaffMember)),
        (e) => handleFirestoreError(e, OperationType.LIST, 'teachers')
      ),
      onSnapshot(
        collection(db, 'schoolInvites'),
        (s) =>
          setSchoolInvites(
            s.docs
              .map((d) => d.data() as SchoolInvite)
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          ),
        (e) => handleFirestoreError(e, OperationType.LIST, 'schoolInvites')
      ),
      onSnapshot(
        collection(db, 'platformNotifications'),
        (s) =>
          setPlatformNotifications(
            s.docs
              .map((d) => d.data() as PlatformNotification)
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          ),
        (e) => handleFirestoreError(e, OperationType.LIST, 'platformNotifications')
      ),
    ];

    return () => unsubs.forEach((u) => u());
  }, [firebaseConnected]);

  const totalRevenue = payments
    .filter((p) => p.status === 'approved')
    .reduce((a, b) => a + b.amountNpr, 0);
  const currentMonth = new Date().toISOString().slice(0, 7);
  const monthlyRevenue = payments
    .filter((p) => p.status === 'approved' && p.createdAt.startsWith(currentMonth))
    .reduce((a, b) => a + b.amountNpr, 0);
  const pendingPayments = payments.filter((p) => p.status === 'pending_verification');
  const activeSubs = subscriptions.filter((s) => s.status === 'active' || s.status === 'trial');
  const expiredSubs = subscriptions.filter(
    (s) => s.status === 'expired' || s.status === 'suspended' || s.status === 'cancelled'
  );
  const pendingSchoolsCount = schools.filter((s) => s.status === 'pending').length;

  const schoolAdmins = allUsers.filter(
    (u) =>
      (u.role === 'school_admin' || u.role === 'principal') &&
      (!schoolAdminSearch.trim() ||
        u.email.toLowerCase().includes(schoolAdminSearch.toLowerCase()) ||
        u.displayName.toLowerCase().includes(schoolAdminSearch.toLowerCase()) ||
        (u.schoolName || '').toLowerCase().includes(schoolAdminSearch.toLowerCase()))
  );

  const filteredAllAccounts = allUsers.filter(
    (u) =>
      !schoolAdminSearch.trim() ||
      u.email.toLowerCase().includes(schoolAdminSearch.toLowerCase()) ||
      u.displayName.toLowerCase().includes(schoolAdminSearch.toLowerCase()) ||
      (u.schoolName || '').toLowerCase().includes(schoolAdminSearch.toLowerCase()) ||
      u.role.toLowerCase().includes(schoolAdminSearch.toLowerCase())
  );

  const displayedAccounts = accountViewScope === 'admins' ? schoolAdmins : filteredAllAccounts;

  const requireDbWrite = (): boolean => {
    if (!firebaseConnected) {
      setActionError('Connect your Authorized Google Cloud Account above to write changes to the school database.');
      return false;
    }
    return true;
  };

  const normalizeTx = (val: string) => normalizeTransactionId(val);

  const getPaymentVerificationMeta = (p: SubscriptionPayment) => {
    const order = orders.find((o) => o.id === p.orderId);
    const plan = plans.find((pl) => pl.id === (order?.planId || p.planId));
    const authoritativeOrderAmount = order ? order.amountNpr : p.expectedAmountNpr ?? p.amountNpr;
    const rawPlanPrice =
      plan && (order?.billingCycle || p.billingCycle) === 'annual'
        ? plan.annualPriceNpr
        : plan?.monthlyPriceNpr;
    const discountPct = Number(order?.discountPercent ?? p.discountPercent ?? 0);
    const expectedDiscountedPlanPrice =
      rawPlanPrice !== undefined
        ? Math.round((rawPlanPrice * (100 - Math.min(50, Math.max(0, discountPct)))) / 100)
        : undefined;
    const expectedAmount = authoritativeOrderAmount;
    const submittedAmount = p.submittedAmountNpr ?? p.amountNpr;
    const hasAmountMismatch =
      submittedAmount !== expectedAmount ||
      (p.expectedAmountNpr !== undefined && p.expectedAmountNpr !== expectedAmount) ||
      (expectedDiscountedPlanPrice !== undefined &&
        Math.abs(expectedDiscountedPlanPrice - expectedAmount) > 1);

    const normTx = normalizeTx(p.transactionId);
    const matchingApprovedElsewhere = payments.some(
      (other) => other.id !== p.id && other.status === 'approved' && normalizeTx(other.transactionId) === normTx
    );
    const matchingPendingElsewhere = payments.some(
      (other) =>
        other.id !== p.id &&
        other.status === 'pending_verification' &&
        normalizeTx(other.transactionId) === normTx
    );
    const isDuplicateTx = matchingApprovedElsewhere || matchingPendingElsewhere;

    return {
      order,
      plan,
      expectedAmount,
      submittedAmount,
      discountPercent: discountPct,
      festivalName: order?.festivalName || p.festivalName,
      hasAmountMismatch,
      normTx,
      matchingApprovedElsewhere,
      isDuplicateTx,
    };
  };

  const handleApprovePayment = async (payment: SubscriptionPayment) => {
    if (!requireDbWrite()) return;
    setActionError('');
    setActionSuccess('');

    if (payment.method === 'esewa_manual_qr' && !confirmedEsewaReceipt) {
      setActionError(
        'You must confirm that the actual payment was received in VisionLance’s official eSewa account before approving.'
      );
      return;
    }

    const cleanActorUid = auth.currentUser?.uid;
    if (!cleanActorUid) {
      setActionError('Connect your Authorized Google Cloud Account above to approve payments.');
      return;
    }

    setProofReviewSubmitting(true);
    try {
      const result = await runTransaction(db, async (tx) => {
        const paymentRef = doc(db, 'subscriptionPayments', payment.id);
        const paymentSnap = await tx.get(paymentRef);
        if (!paymentSnap.exists()) {
          throw new Error('Payment record could not be found in Firestore.');
        }
        const freshPayment = paymentSnap.data() as SubscriptionPayment;
        if (freshPayment.status !== 'pending_verification') {
          throw new Error(`Payment has already been ${freshPayment.status.replace('_', ' ')}. Duplicate approval blocked.`);
        }

        const orderRef = doc(db, 'subscriptionOrders', freshPayment.orderId);
        const orderSnap = await tx.get(orderRef);
        if (!orderSnap.exists()) {
          throw new Error('Authoritative subscription order not found. Approval blocked.');
        }
        const freshOrder = orderSnap.data() as SubscriptionOrder;
        if (freshOrder.schoolId !== freshPayment.schoolId || freshOrder.planId !== freshPayment.planId) {
          throw new Error('Payment order mismatch detected between schoolId or planId. Approval blocked.');
        }
        if (freshOrder.status === 'paid') {
          throw new Error('This subscription order has already been marked paid.');
        }

        const planRef = doc(db, 'subscriptionPlans', freshOrder.planId);
        const planSnap = await tx.get(planRef);
        const fallbackPlan =
          plans.find((p) => p.id === freshOrder.planId) ||
          DEFAULT_SUBSCRIPTION_PLANS.find((p) => p.id === freshOrder.planId) ||
          plans[0];
        const authoritativePlan = planSnap.exists()
          ? (planSnap.data() as SubscriptionPlan)
          : fallbackPlan;

        // Authoritative expected amount strictly from order / plan records + verified festival discount
        const rawPlanPrice = authoritativePlan
          ? freshOrder.billingCycle === 'annual'
            ? authoritativePlan.annualPriceNpr
            : authoritativePlan.monthlyPriceNpr
          : freshOrder.amountNpr;
        const appliedDiscount = Math.min(50, Math.max(0, Number(freshOrder.discountPercent) || 0));
        const expectedPlanPrice = Math.round((rawPlanPrice * (100 - appliedDiscount)) / 100);
        if (planSnap.exists() && Math.abs(freshOrder.amountNpr - expectedPlanPrice) > 1) {
          throw new Error(
            `Order amount (NPR ${freshOrder.amountNpr}) does not match authoritative plan price (NPR ${expectedPlanPrice}).`
          );
        }

        const normalizedTx = normalizeTx(freshPayment.transactionId);
        if (normalizedTx.length < 3) {
          throw new Error('Transaction ID is invalid.');
        }
        const txDocRef = doc(db, 'usedTransactionIds', normalizedTx);
        const existingTxSnap = await tx.get(txDocRef);
        const pendingTxRef = doc(db, 'pendingTransactionIds', normalizedTx);
        const pendingTxSnap = await tx.get(pendingTxRef);
        if (existingTxSnap.exists()) {
          throw new Error(
            `Duplicate Transaction ID detected (${freshPayment.transactionId}). This transaction ID has already been approved.`
          );
        }

        const now = new Date().toISOString();
        const durationDays = freshOrder.billingCycle === 'annual' ? 365 : 30;
        const expiresAt = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000).toISOString();
        const receiptNumber = `VL-${Date.now().toString().slice(-6)}`;
        const auditId = makeId('audit');

        tx.set(txDocRef, {
          transactionId: freshPayment.transactionId,
          paymentId: freshPayment.id,
          schoolId: freshOrder.schoolId,
          approvedByUid: cleanActorUid,
          approvedAt: now,
        });
        if (pendingTxSnap.exists()) {
          tx.delete(pendingTxRef);
        }

        tx.update(paymentRef, {
          status: 'approved',
          receiptNumber,
          esewaReceiptConfirmed: true,
          reviewedByUid: cleanActorUid,
          reviewedByEmail: actorEmail,
          reviewNote:
            reviewNote.trim() || 'Confirmed actual receipt in VisionLance official eSewa account.',
          reviewedAt: now,
        });

        tx.update(orderRef, {
          status: 'paid',
          updatedAt: now,
        });

        tx.set(doc(db, 'subscriptions', freshOrder.schoolId), {
          schoolId: freshOrder.schoolId,
          planId: freshOrder.planId,
          planCode: authoritativePlan?.code || freshOrder.planCode,
          planName: authoritativePlan?.name || freshOrder.planName,
          billingCycle: freshOrder.billingCycle,
          status: 'active',
          startDate: now,
          expiresAt,
          maxStudents: authoritativePlan?.maxStudents || 5000,
          maxTeachers: authoritativePlan?.maxTeachers || 400,
          websiteBuilderEnabled: authoritativePlan?.websiteBuilderEnabled ?? true,
          examModuleEnabled: authoritativePlan?.examModuleEnabled ?? true,
          feeModuleEnabled: authoritativePlan?.feeModuleEnabled ?? true,
          parentPortalEnabled: authoritativePlan?.parentPortalEnabled ?? true,
          autoRenew: false,
          updatedAt: now,
        });

        tx.set(doc(db, 'auditLogs', auditId), {
          id: auditId,
          actorUid: cleanActorUid,
          actorEmail,
          actorRole: 'super_admin',
          schoolId: freshOrder.schoolId,
          action: 'SUBSCRIPTION_PAYMENT_APPROVED',
          targetType: 'subscriptionPayment',
          targetId: freshPayment.id,
          details: `Approved NPR ${freshOrder.amountNpr} (submitted: NPR ${freshPayment.submittedAmountNpr ?? freshPayment.amountNpr}, TX: ${freshPayment.transactionId}, Order: ${freshOrder.id}) for ${freshPayment.schoolName}. VisionLance eSewa receipt confirmed. Receipt ${receiptNumber}. Note: ${reviewNote.trim() || 'None'}.`.slice(
            0,
            1900
          ),
          createdAt: now,
        });

        return {
          schoolName: freshPayment.schoolName,
          planName: authoritativePlan?.name || freshOrder.planName,
          receiptNumber,
        };
      });

      setProofModal(null);
      setReviewNote('');
      setConfirmedEsewaReceipt(false);
      setActionSuccess(
        `Payment approved (Receipt ${result.receiptNumber}) and ${result.schoolName} activated on ${result.planName}.`
      );
    } catch (err) {
      if (err instanceof Error && !err.message.includes('Missing or insufficient permissions')) {
        setActionError(err.message);
      } else {
        handleFirestoreError(err, OperationType.WRITE, `subscriptionPayments/${payment.id}`);
      }
    } finally {
      setProofReviewSubmitting(false);
    }
  };

  const handleRejectPayment = async (payment: SubscriptionPayment) => {
    if (!requireDbWrite()) return;
    setActionError('');
    setActionSuccess('');
    const cleanActorUid = auth.currentUser?.uid;
    if (!cleanActorUid) {
      setActionError('Connect your Authorized Google Cloud Account above to reject payments.');
      return;
    }

    setProofReviewSubmitting(true);
    try {
      await runTransaction(db, async (tx) => {
        const paymentRef = doc(db, 'subscriptionPayments', payment.id);
        const paymentSnap = await tx.get(paymentRef);
        if (!paymentSnap.exists()) {
          throw new Error('Payment record could not be found.');
        }
        const freshPayment = paymentSnap.data() as SubscriptionPayment;
        if (freshPayment.status !== 'pending_verification') {
          throw new Error(`Payment has already been ${freshPayment.status.replace('_', ' ')}.`);
        }

        const orderRef = doc(db, 'subscriptionOrders', freshPayment.orderId);
        const orderSnap = await tx.get(orderRef);
        const normalizedTx = normalizeTx(freshPayment.transactionId);
        const pendingTxRef =
          normalizedTx.length >= 3 ? doc(db, 'pendingTransactionIds', normalizedTx) : null;
        const pendingTxSnap = pendingTxRef ? await tx.get(pendingTxRef) : null;

        const now = new Date().toISOString();
        const reason =
          reviewNote.trim() ||
          'Payment could not be confirmed in VisionLance eSewa settlement records.';
        const auditId = makeId('audit');

        tx.update(paymentRef, {
          status: 'rejected',
          esewaReceiptConfirmed: false,
          reviewedByUid: cleanActorUid,
          reviewedByEmail: actorEmail,
          reviewNote: reason,
          reviewedAt: now,
        });

        if (orderSnap.exists()) {
          tx.update(orderRef, {
            status: 'rejected',
            updatedAt: now,
          });
        }

        if (pendingTxRef && pendingTxSnap?.exists()) {
          tx.delete(pendingTxRef);
        }

        tx.set(doc(db, 'auditLogs', auditId), {
          id: auditId,
          actorUid: cleanActorUid,
          actorEmail,
          actorRole: 'super_admin',
          schoolId: freshPayment.schoolId,
          action: 'SUBSCRIPTION_PAYMENT_REJECTED',
          targetType: 'subscriptionPayment',
          targetId: freshPayment.id,
          details: `Rejected TX ${freshPayment.transactionId} (Expected NPR ${freshPayment.expectedAmountNpr ?? freshPayment.amountNpr}) for ${freshPayment.schoolName}. Reason: ${reason}`.slice(
            0,
            1900
          ),
          createdAt: now,
        });
      });

      setProofModal(null);
      setReviewNote('');
      setConfirmedEsewaReceipt(false);
      setActionSuccess(`Payment ${payment.transactionId} rejected and logged in audit trail.`);
    } catch (err) {
      if (err instanceof Error && !err.message.includes('Missing or insufficient permissions')) {
        setActionError(err.message);
      } else {
        handleFirestoreError(err, OperationType.UPDATE, `subscriptionPayments/${payment.id}`);
      }
    } finally {
      setProofReviewSubmitting(false);
    }
  };

  const handleSetSchoolStatus = async (school: School, nextStatus: School['status']) => {
    if (!requireDbWrite()) return;
    setActionError('');
    const now = new Date().toISOString();
    try {
      await updateDoc(doc(db, 'schools', school.id), {
        status: nextStatus,
        updatedAt: now,
      });

      const websiteRef = doc(db, 'websites', school.id);
      const websiteSnap = await getDoc(websiteRef);
      let websiteNote = '';
      if (websiteSnap.exists()) {
        if (nextStatus !== 'active') {
          await updateDoc(websiteRef, {
            published: false,
            suspended: true,
            updatedAt: now,
          });
          websiteNote = ' School website has also been suspended and unpublished.';
        } else {
          await updateDoc(websiteRef, {
            suspended: false,
            updatedAt: now,
          });
          websiteNote = ' School website builder unlocked.';
        }
      }

      await logAudit({
        actorUid,
        actorEmail,
        actorRole: 'super_admin',
        schoolId: school.id,
        action: 'SCHOOL_STATUS_UPDATED',
        targetType: 'school',
        targetId: school.id,
        details: `Updated ${school.name} status to ${nextStatus}.${websiteNote}`,
      });
      setActionSuccess(`Updated ${school.name} status to ${nextStatus}.${websiteNote}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `schools/${school.id}`);
    }
  };

  const handleToggleSchoolAdminAccount = async (adminUser: UserProfile) => {
    if (!requireDbWrite()) return;
    const nextStatus = adminUser.status === 'active' ? 'inactive' : 'active';
    try {
      await updateDoc(doc(db, 'users', adminUser.uid), {
        status: nextStatus,
        updatedAt: new Date().toISOString(),
      });
      await logAudit({
        actorUid,
        actorEmail,
        actorRole: 'super_admin',
        schoolId: adminUser.schoolId,
        action: 'SCHOOL_ADMIN_ACCOUNT_UPDATED',
        targetType: 'user',
        targetId: adminUser.uid,
        details: `Set ${adminUser.email} (${adminUser.schoolName || 'School'}) status to ${nextStatus}.`,
      });
      setActionSuccess(`Updated account status for ${adminUser.email} to ${nextStatus}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${adminUser.uid}`);
    }
  };

  const handleConfirmDeleteSchool = async () => {
    if (!deleteSchoolTarget || !requireDbWrite()) return;
    if (deleteSchoolConfirmText.trim() !== deleteSchoolTarget.name.trim()) {
      setActionError(`Type "${deleteSchoolTarget.name}" exactly to confirm deletion.`);
      return;
    }
    setActionError('');
    setActionSuccess('');
    setDeletingSchool(true);
    try {
      const target = deleteSchoolTarget;
      const res = await deleteSchoolAndWorkspace({
        school: target,
        actorUid,
        actorEmail,
        actorRole: 'super_admin',
        removeActorProfile: false,
      });
      if (selectedSchool?.id === target.id) {
        setSelectedSchool(null);
      }
      setDeleteSchoolTarget(null);
      setDeleteSchoolConfirmText('');
      setActionSuccess(
        `Permanently deleted "${target.name}" and ${res.deletedDocsCount} associated workspace records.`
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to delete school.');
    } finally {
      setDeletingSchool(false);
    }
  };

  const handleConfirmDeleteUserAccount = async () => {
    if (!deleteUserTarget || !requireDbWrite()) return;
    if (
      deleteUserTarget.role === 'super_admin' ||
      isAuthorizedSuperAdminEmail(deleteUserTarget.email)
    ) {
      setActionError('Steward Admin accounts are protected and cannot be deleted.');
      setDeleteUserTarget(null);
      return;
    }
    if (deleteUserConfirmText.trim().toUpperCase() !== 'DELETE') {
      setActionError('Type DELETE to confirm permanent account deletion.');
      return;
    }
    setActionError('');
    setActionSuccess('');
    setDeletingUser(true);
    try {
      const target = deleteUserTarget;
      await deleteAccountByAdmin({
        targetUser: target,
        actorUid,
        actorEmail,
        actorRole: 'super_admin',
      });
      setDeleteUserTarget(null);
      setDeleteUserConfirmText('');
      setActionSuccess(`Deleted account ${target.displayName} (${target.email}).`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to delete user account.');
    } finally {
      setDeletingUser(false);
    }
  };

  const handleAssignPlan = async (
    school: School,
    plan: SubscriptionPlan,
    status: SchoolSubscription['status'],
    days: number
  ) => {
    if (!requireDbWrite()) return;
    const now = new Date().toISOString();
    const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
    const payload: SchoolSubscription = {
      schoolId: school.id,
      planId: plan.id,
      planCode: plan.code,
      planName: status === 'trial' ? `${plan.name} (Granted Trial)` : plan.name,
      billingCycle: status === 'trial' ? 'trial' : days >= 360 ? 'annual' : 'monthly',
      status,
      startDate: now,
      expiresAt,
      maxStudents: plan.maxStudents,
      maxTeachers: plan.maxTeachers,
      websiteBuilderEnabled: plan.websiteBuilderEnabled,
      examModuleEnabled: plan.examModuleEnabled,
      feeModuleEnabled: plan.feeModuleEnabled,
      parentPortalEnabled: plan.parentPortalEnabled,
      autoRenew: false,
      updatedAt: now,
    };
    try {
      await setDoc(doc(db, 'subscriptions', school.id), payload);
      await logAudit({
        actorUid,
        actorEmail,
        actorRole: 'super_admin',
        schoolId: school.id,
        action: 'SUBSCRIPTION_ASSIGNED',
        targetType: 'subscription',
        targetId: school.id,
        details: `Assigned ${plan.name} (${status}, ${days} days) to ${school.name}.`,
      });
      setActionSuccess(`Updated subscription for ${school.name} (${plan.name}, ${status}).`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `subscriptions/${school.id}`);
    }
  };

  const handleExtendOrCancelSub = async (
    school: School,
    mode: 'extend' | 'cancel',
    extraDays = 30
  ) => {
    if (!requireDbWrite()) return;
    const current = subscriptions.find((s) => s.schoolId === school.id);
    if (!current) {
      setActionError('Assign a package to this school first before extending or cancelling.');
      return;
    }
    const now = new Date().toISOString();
    const baseMs = Math.max(Date.now(), new Date(current.expiresAt).getTime());
    const nextExpiry =
      mode === 'extend'
        ? new Date(baseMs + extraDays * 24 * 60 * 60 * 1000).toISOString()
        : now;
    const nextStatus: SchoolSubscription['status'] = mode === 'extend' ? 'active' : 'cancelled';

    try {
      await updateDoc(doc(db, 'subscriptions', school.id), {
        status: nextStatus,
        expiresAt: nextExpiry,
        updatedAt: now,
      });
      if (mode === 'cancel') {
        const websiteRef = doc(db, 'websites', school.id);
        const websiteSnap = await getDoc(websiteRef);
        if (websiteSnap.exists() && websiteSnap.data()?.published === true) {
          await updateDoc(websiteRef, {
            published: false,
            updatedAt: now,
          });
        }
      }
      await logAudit({
        actorUid,
        actorEmail,
        actorRole: 'super_admin',
        schoolId: school.id,
        action: mode === 'extend' ? 'SUBSCRIPTION_EXTENDED' : 'SUBSCRIPTION_CANCELLED',
        targetType: 'subscription',
        targetId: school.id,
        details:
          mode === 'extend'
            ? `Extended ${school.name} subscription by ${extraDays} days.`
            : `Cancelled ${school.name} subscription and unpublished public website.`,
      });
      setActionSuccess(
        mode === 'extend'
          ? `Extended ${school.name} subscription by ${extraDays} days.`
          : `Cancelled subscription and unpublished website for ${school.name}.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `subscriptions/${school.id}`);
    }
  };

  const handleSavePlan = async (plan: SubscriptionPlan) => {
    if (!requireDbWrite()) return;
    try {
      await setDoc(doc(db, 'subscriptionPlans', plan.id), {
        ...plan,
        updatedAt: new Date().toISOString(),
      });
      await logAudit({
        actorUid,
        actorEmail,
        actorRole: 'super_admin',
        action: 'SUBSCRIPTION_PLAN_UPDATED',
        targetType: 'subscriptionPlan',
        targetId: plan.id,
        details: `Updated ${plan.name}: NPR ${plan.monthlyPriceNpr}/mo, NPR ${plan.annualPriceNpr}/yr.`,
      });
      setActionSuccess(`Saved ${plan.name} package configuration.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `subscriptionPlans/${plan.id}`);
    }
  };

  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireDbWrite()) return;
    if (!newPlanName.trim()) return;
    const cleanCode = (newPlanCode.trim() || slugify(newPlanName))
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '_');
    const id = `plan_${cleanCode}_${Date.now().toString().slice(-4)}`;
    const features = newPlanFeaturesText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    const payload: SubscriptionPlan = {
      id,
      code: cleanCode,
      name: newPlanName.trim(),
      tagline: newPlanTagline.trim() || `Custom package for ${newPlanName.trim()} schools`,
      monthlyPriceNpr: Number(newPlanMonthly) || 0,
      annualPriceNpr: Number(newPlanAnnual) || 0,
      maxStudents: Math.max(1, Number(newPlanStudents) || 500),
      maxTeachers: Math.max(1, Number(newPlanTeachers) || 50),
      websiteBuilderEnabled: newPlanWebsite,
      examModuleEnabled: newPlanExams,
      feeModuleEnabled: newPlanFees,
      parentPortalEnabled: newPlanParent,
      features: features.length > 0 ? features : ['Full core operations'],
      active: true,
      updatedAt: new Date().toISOString(),
    };
    try {
      await setDoc(doc(db, 'subscriptionPlans', id), payload);
      await logAudit({
        actorUid,
        actorEmail,
        actorRole: 'super_admin',
        action: 'SUBSCRIPTION_PLAN_CREATED',
        targetType: 'subscriptionPlan',
        targetId: id,
        details: `Added new subscription package ${payload.name} (NPR ${payload.monthlyPriceNpr}/mo).`,
      });
      setNewPlanName('');
      setNewPlanCode('');
      setNewPlanTagline('');
      setShowAddPlan(false);
      setActionSuccess(`Added new subscription package "${payload.name}".`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `subscriptionPlans/${id}`);
    }
  };

  const handleDeletePlan = async (plan: SubscriptionPlan) => {
    if (!requireDbWrite()) return;
    await safeDeleteDoc('subscriptionPlans', plan.id);
    setPlans((prev) => prev.filter((p) => p.id !== plan.id));
    await logAudit({
      actorUid,
      actorEmail,
      actorRole: 'super_admin',
      action: 'SUBSCRIPTION_PLAN_DELETED',
      targetType: 'subscriptionPlan',
      targetId: plan.id,
      details: `Deleted subscription package ${plan.name}.`,
    });
    setActionSuccess(`Deleted subscription package "${plan.name}".`);
  };

  const handleSaveProviderConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireDbWrite()) return;
    const payload: StewardPaymentProviderConfig = {
      ...providerConfig,
      esewaQrImageDataUrl:
        providerConfig.esewaQrImageDataUrl || '/assets/aistudio/IMG_20261202_190043_f000d38b.png',
      currency: 'NPR',
      updatedAt: new Date().toISOString(),
      updatedBy: actorUid,
    };
    try {
      await setDoc(doc(db, 'paymentProviders', 'stewardConfig'), payload);
      await logAudit({
        actorUid,
        actorEmail,
        actorRole: 'super_admin',
        action: 'PAYMENT_SETTINGS_UPDATED',
        targetType: 'paymentProvider',
        targetId: 'stewardConfig',
        details: `Updated Steward Payment Settings (eSewa QR: ${payload.esewaQrEnabled}, Card: ${payload.cardGatewayEnabled}).`,
      });
      setActionSuccess('Steward payment provider settings saved.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'paymentProviders/stewardConfig');
    }
  };

  const handleCreateSchoolByAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireDbWrite()) return;
    if (!newSchoolName.trim() || !newSchoolEmail.trim()) return;
    setActionError('');
    setActionSuccess('');
    const now = new Date().toISOString();
    const schoolId = makeId('sch');
    const slug = `${slugify(newSchoolName)}-${schoolId.slice(-4)}`;
    const trialDays = platformSettings.defaultTrialDays || 7;
    const trialExpiry = new Date(Date.now() + trialDays * 24 * 60 * 60 * 1000).toISOString();
    const inviteId = makeId('inv');
    const cleanEmail = newSchoolEmail.trim().toLowerCase();
    const resolvedCity =
      newSchoolCity === '__custom__' ? newSchoolCustomCity.trim() || newSchoolDistrict : newSchoolCity;
    const formattedAddress = formatNepalSchoolAddress({
      streetAddress: newSchoolStreet,
      city: resolvedCity,
      district: newSchoolDistrict,
      province: newSchoolProvince,
    });

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'schools', schoolId), {
        id: schoolId,
        name: newSchoolName.trim(),
        slug,
        tagline: 'Committed to Academic Excellence',
        email: cleanEmail,
        phone: newSchoolPhone.trim(),
        address: formattedAddress,
        city: resolvedCity,
        country: 'Nepal',
        ownerUid: actorUid,
        status: 'active',
        gradingScale: DEFAULT_GRADING_SCALE,
        createdAt: now,
        updatedAt: now,
      });
      batch.set(doc(db, 'subscriptions', schoolId), {
        schoolId,
        planId: 'plan_enterprise',
        planCode: 'enterprise',
        planName: `Enterprise (${trialDays}-Day Trial)`,
        billingCycle: 'trial',
        status: 'trial',
        startDate: now,
        expiresAt: trialExpiry,
        maxStudents: 5000,
        maxTeachers: 400,
        websiteBuilderEnabled: true,
        examModuleEnabled: true,
        feeModuleEnabled: true,
        parentPortalEnabled: true,
        autoRenew: false,
        updatedAt: now,
      });
      batch.set(doc(db, 'schoolPaymentSettings', schoolId), {
        schoolId,
        esewaEnabled: false,
        esewaDisplayName: newSchoolName.trim(),
        khaltiEnabled: false,
        khaltiMerchantName: newSchoolName.trim(),
        cardEnabled: false,
        bankTransferEnabled: true,
        bankDetails: `${newSchoolName.trim()} Tuition Account — Configure official bank details here.`,
        manualQrEnabled: false,
        manualQrInstructions: 'Scan the school QR and submit your fee receipt reference.',
        updatedAt: now,
      });
      batch.set(doc(db, 'websites', schoolId), {
        schoolId,
        slug,
        template: 'himalayan_crest',
        published: false,
        schoolName: newSchoolName.trim(),
        tagline: 'Committed to Academic Excellence',
        primaryColor: '#0A1628',
        accentColor: '#0891B2',
        heroTitle: `Welcome to ${newSchoolName.trim()}`,
        heroSubtitle: 'Shaping thoughtful learners through disciplined academics and mentorship.',
        heroImageUrl: '/src/assets/images/hero_steward_campus_1796262908213.jpg',
        aboutTitle: `About ${newSchoolName.trim()}`,
        aboutBody: `${newSchoolName.trim()} serves students and families in ${resolvedCity}, ${newSchoolDistrict} District (${newSchoolProvince}) with structured academics and transparent parent communication.`,
        principalName: 'Principal',
        principalTitle: 'Principal & Academic Head',
        principalMessage: 'Welcome to our school community.',
        admissionsInfo: 'Admissions are open for the upcoming academic session.',
        contactEmail: cleanEmail,
        contactPhone: newSchoolPhone.trim(),
        contactAddress: formattedAddress,
        facilities: [],
        galleryImages: [],
        newsEvents: [],
        updatedAt: now,
      });
      batch.set(doc(db, 'schoolInvites', inviteId), {
        id: inviteId,
        schoolId,
        schoolName: newSchoolName.trim(),
        email: cleanEmail,
        fullName: `${newSchoolName.trim()} Administrator`,
        role: 'school_admin',
        status: 'pending',
        createdByUid: actorUid,
        createdAt: now,
      });
      await batch.commit();

      await logAudit({
        actorUid,
        actorEmail,
        actorRole: 'super_admin',
        schoolId,
        action: 'SCHOOL_CREATED_BY_SUPER_ADMIN',
        targetType: 'school',
        targetId: schoolId,
        details: `Provisioned ${newSchoolName.trim()} (${formattedAddress}) and issued School Admin invite ${inviteId} for ${cleanEmail}.`,
      });

      setNewSchoolName('');
      setNewSchoolEmail('');
      setNewSchoolPhone('');
      setNewSchoolStreet('');
      setNewSchoolCustomCity('');
      setShowAddSchool(false);
      setActionSuccess(`School created (${formattedAddress}). Admin invite code ${inviteId} issued for ${cleanEmail}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `schools/${schoolId}`);
    }
  };

  const handleIssueSchoolAdminInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireDbWrite()) return;
    const targetSchoolId = inviteSchoolId || schools[0]?.id || '';
    const targetSchool = schools.find((s) => s.id === targetSchoolId);
    const cleanEmail = inviteAdminEmail.trim().toLowerCase();
    if (!targetSchool || !cleanEmail || !inviteAdminName.trim()) {
      setActionError('Select a school and provide the administrator name and email.');
      return;
    }
    const inviteId = makeId('inv');
    const now = new Date().toISOString();
    const record: SchoolInvite = {
      id: inviteId,
      schoolId: targetSchool.id,
      schoolName: targetSchool.name,
      email: cleanEmail,
      fullName: inviteAdminName.trim(),
      role: inviteAdminRole,
      status: 'pending',
      createdByUid: actorUid,
      createdAt: now,
    };
    try {
      await setDoc(doc(db, 'schoolInvites', inviteId), record);
      await logAudit({
        actorUid,
        actorEmail,
        actorRole: 'super_admin',
        schoolId: targetSchool.id,
        action: 'ADMIN_INVITE_KEY_ISSUED',
        targetType: 'schoolInvite',
        targetId: inviteId,
        details: `Issued ${inviteAdminRole} invitation key ${inviteId} for ${cleanEmail} (${targetSchool.name}).`,
      });
      setInviteAdminName('');
      setInviteAdminEmail('');
      setActionError('');
      setActionSuccess(
        `Administration invitation key ${inviteId} generated for ${cleanEmail} (${targetSchool.name}).`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `schoolInvites/${inviteId}`);
    }
  };

  const handleSavePlatformSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError('');
    setActionSuccess('');
    try {
      const res = await fetch('/api/superadmin/platform-settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.token}`,
        },
        body: JSON.stringify(platformSettings),
      });
      const data = (await res.json()) as { settings?: PlatformSettings; error?: string };
      if (!res.ok || !data.settings) {
        setActionError(data.error || 'Could not save platform settings.');
        return;
      }
      setPlatformSettings(data.settings);
      await fetchBackendSuperData();
      setActionSuccess('Platform settings saved and applied.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to save platform settings.');
    }
  };

  const handleSaveFestivalConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireDbWrite()) return;
    setActionError('');
    setActionSuccess('');
    setSavingFestival(true);
    const now = new Date().toISOString();
    const payload: FestivalConfig = {
      id: 'festivalConfig',
      mode: festivalConfig.mode,
      preset: festivalConfig.preset,
      customName: (festivalConfig.customName || '').trim().slice(0, 80),
      customGreeting: (festivalConfig.customGreeting || '').trim().slice(0, 160),
      customBadge: (festivalConfig.customBadge || '').trim().slice(0, 60),
      discountPercent: clampFestivalDiscount(festivalConfig.discountPercent),
      bannerEnabled: festivalConfig.bannerEnabled,
      updatedAt: now,
      updatedByUid: actorUid,
    };
    try {
      await setDoc(doc(db, 'platformConfig', 'festivalConfig'), payload);
      setFestivalConfig(payload);
      await logAudit({
        actorUid,
        actorEmail,
        actorRole: 'super_admin',
        action: 'FESTIVAL_CONFIG_UPDATED',
        targetType: 'platformConfig',
        targetId: 'festivalConfig',
        details: `Updated festival mode="${payload.mode}", preset="${payload.preset}", discount=${payload.discountPercent}%.`,
      });
      setActionSuccess('Festival theme & NPR subscription discount saved live across Steward.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'platformConfig/festivalConfig');
    } finally {
      setSavingFestival(false);
    }
  };

  const handleSeedPilotDemo = async () => {
    if (!requireDbWrite()) return;
    setActionError('');
    setActionSuccess('');
    setSeedingDemo(true);
    try {
      const res = await seedPilotDemoSchool({ actorUid, actorEmail });
      setActionSuccess(
        `Pilot Demo School "${res.schoolName}" (${res.slug}) seeded with synthetic sample classes, students, exams, invoices, and published website.`
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not seed Pilot Demo School.');
    } finally {
      setSeedingDemo(false);
    }
  };

  const handleAuthorizeNewSuperAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError('');
    setActionSuccess('');
    setIssuedSubAdminKey('');
    try {
      const res = await fetch('/api/superadmin/admins', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.token}`,
        },
        body: JSON.stringify({
          name: newAdminName.trim(),
          email: newAdminEmail.trim(),
          password: newAdminPassword,
        }),
      });
      const data = (await res.json()) as {
        admin?: BackendSuperAdminAccount;
        recoveryKey?: string;
        error?: string;
      };
      if (!res.ok || !data.admin) {
        setActionError(data.error || 'Could not authorize Super Admin.');
        return;
      }
      setNewAdminName('');
      setNewAdminEmail('');
      setNewAdminPassword('');
      if (data.recoveryKey) setIssuedSubAdminKey(data.recoveryKey);
      await fetchBackendSuperData();
      setActionSuccess(`Authorized additional Super Admin: ${data.admin.email}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Authorization request failed.');
    }
  };

  const handleToggleBackendAdmin = async (admin: BackendSuperAdminAccount) => {
    setActionError('');
    const nextStatus = admin.status === 'active' ? 'suspended' : 'active';
    try {
      const res = await fetch(`/api/superadmin/admins/${admin.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.token}`,
        },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setActionError(data.error || 'Failed to update Super Admin status.');
        return;
      }
      await fetchBackendSuperData();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleTransferNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireDbWrite()) return;
    setActionError('');
    setActionSuccess('');
    const title = notifTitle.trim();
    const message = notifMessage.trim();
    if (!title || !message) {
      setActionError('Please enter both a notification title and message.');
      return;
    }
    if ((notifScope === 'school_inbox' || notifScope === 'both') && !notifTargetSchoolId) {
      setActionError('Please choose a target school for direct school inbox delivery.');
      return;
    }
    setSendingNotif(true);
    const now = new Date().toISOString();
    try {
      let deliveredSchoolCount = 0;
      if (notifScope === 'public_bell' || notifScope === 'both') {
        const pnId = makeId('pnot');
        const payload: PlatformNotification = {
          id: pnId,
          title,
          message,
          category: notifCategory,
          senderUid: actorUid,
          senderName: 'Steward Admin',
          createdAt: now,
        };
        await setDoc(doc(db, 'platformNotifications', pnId), payload);
      }

      if (notifScope === 'school_inbox' || notifScope === 'both') {
        const recipients = allUsers.filter(
          (u) => u.schoolId === notifTargetSchoolId && u.status === 'active'
        );
        if (recipients.length > 0) {
          const batch = writeBatch(db);
          recipients.forEach((u) => {
            const nid = makeId('not');
            batch.set(doc(db, 'notifications', nid), {
              id: nid,
              schoolId: notifTargetSchoolId,
              recipientUid: u.uid,
              recipientRole: u.role,
              title,
              message,
              type: 'system',
              read: false,
              createdAt: now,
            });
          });
          await batch.commit();
          deliveredSchoolCount = recipients.length;
        }
      }

      await logAudit({
        actorUid,
        actorEmail,
        actorRole: 'super_admin',
        schoolId: notifTargetSchoolId || undefined,
        action: 'STEWARD_NOTIFICATION_TRANSFERRED',
        targetType: 'platformNotification',
        targetId: notifTargetSchoolId || 'all',
        details: `Steward Admin transferred message "${title}" (${notifCategory}, scope: ${notifScope}${deliveredSchoolCount ? `, direct recipients: ${deliveredSchoolCount}` : ''}).`,
      });

      setNotifTitle('');
      setNotifMessage('');
      setActionSuccess(
        notifScope === 'public_bell'
          ? 'Message transferred live to the Steward Notification Bell.'
          : notifScope === 'school_inbox'
            ? `Message transferred directly to ${deliveredSchoolCount} active user(s) in the selected school.`
            : `Message transferred to the Steward Notification Bell and ${deliveredSchoolCount} user(s) in the selected school.`
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to transfer notification.');
    } finally {
      setSendingNotif(false);
    }
  };

  const handleDeletePlatformNotification = async (id: string) => {
    if (!requireDbWrite()) return;
    setActionError('');
    setActionSuccess('');
    try {
      await safeDeleteDoc('platformNotifications', id);
      await logAudit({
        actorUid,
        actorEmail,
        actorRole: 'super_admin',
        action: 'STEWARD_NOTIFICATION_DELETED',
        targetType: 'platformNotification',
        targetId: id,
        details: `Deleted Steward platform notification ${id}.`,
      });
      setActionSuccess('Notification removed from Steward Notification Bell.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to delete notification.');
    }
  };

  const filteredSchools = schools.filter((sch) =>
    schoolFilter === 'all' ? true : sch.status === schoolFilter
  );

  const navItems: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'Platform Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
    {
      id: 'schools',
      label: `Schools (${schools.length}${pendingSchoolsCount ? ` · ${pendingSchoolsCount} pending` : ''})`,
      icon: <Building2 className="w-4 h-4" />,
    },
    {
      id: 'school_admins',
      label: `Admins & Accounts (${allUsers.length})`,
      icon: <Users className="w-4 h-4" />,
    },
    {
      id: 'payments',
      label: `QR & Card Payments (${pendingPayments.length})`,
      icon: <CreditCard className="w-4 h-4" />,
    },
    { id: 'plans', label: `Packages (${plans.length})`, icon: <Layers className="w-4 h-4" /> },
    { id: 'payment_settings', label: 'Payment Settings', icon: <Settings className="w-4 h-4" /> },
    { id: 'platform_settings', label: 'Platform & Admins', icon: <UserCog className="w-4 h-4" /> },
    {
      id: 'notifications',
      label: `Notifications (${platformNotifications.length})`,
      icon: <Bell className="w-4 h-4" />,
    },
    {
      id: 'support',
      label: `Support (${tickets.filter((t) => t.status === 'open').length})`,
      icon: <LifeBuoy className="w-4 h-4" />,
    },
    { id: 'audit', label: 'Activity & Security Logs', icon: <ShieldAlert className="w-4 h-4" /> },
  ];

  const formatCountdown = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const adminEffectiveFest = getEffectiveFestivalState(festivalConfig);

  return (
    <div className={`min-h-screen ${adminEffectiveFest.theme.pageCanvasClass} text-slate-900 dark:text-slate-100 flex`}>
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}
      {/* Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-64 bg-white dark:bg-[#0A1628] text-slate-800 dark:text-slate-100 border-r border-slate-200 dark:border-slate-800 flex flex-col justify-between transition-transform shadow-sm lg:shadow-none ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="p-5 space-y-5 overflow-y-auto">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <StewardMark size={28} />
              <div>
                <p className="font-bold text-sm tracking-tight font-display text-slate-900 dark:text-white">
                  Steward
                </p>
                <p className="text-[11px] text-cyan-700 dark:text-cyan-400 font-medium">
                  VisionLance Super Admin
                </p>
              </div>
            </div>
            <button type="button" onClick={() => setMobileMenuOpen(false)} className="lg:hidden">
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-xs font-medium transition-colors ${
                  tab === item.id
                    ? 'bg-blue-50 text-blue-700 border border-blue-200/80 dark:bg-blue-600 dark:text-white dark:border-transparent font-semibold'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70'
                }`}
              >
                {item.icon}
                <span className="truncate">{item.label}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3 text-xs">
          <div>
            <p className="font-semibold truncate text-slate-900 dark:text-white">{session.admin.name}</p>
            <p className="text-slate-500 dark:text-slate-400 truncate">{session.admin.email}</p>
            <p className="text-[11px] text-cyan-700 dark:text-cyan-400 font-mono mt-1 inline-flex items-center gap-1">
              <Clock className="w-3 h-3" />
              Auto-logout: {formatCountdown(secondsLeft)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void performSecureLogout('manual_logout')}
            className="w-full flex items-center justify-center gap-2 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 font-semibold transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {adminEffectiveFest.active && adminEffectiveFest.theme.garlandBarClass && (
          <div className={`h-1 w-full ${adminEffectiveFest.theme.garlandBarClass}`} aria-hidden="true" />
        )}
        <header className="sticky top-0 z-20 bg-white/95 dark:bg-[#0B172A]/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800 px-6 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 rounded-lg border border-slate-300 dark:border-slate-700"
            >
              <Menu className="w-4 h-4" />
            </button>
            <span className="text-sm font-semibold truncate">
              {platformSettings.platformName} · {navItems.find((n) => n.id === tab)?.label}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void fetchBackendSuperData()}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-transparent hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title="Refresh security & platform state"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-transparent hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label="Toggle theme"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="p-6 max-w-7xl w-full mx-auto space-y-6">
          {secondsLeft <= 60 && (
            <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 flex flex-wrap items-center justify-between gap-3 text-xs">
              <span className="font-semibold text-amber-800 dark:text-amber-300">
                Inactivity lock in {secondsLeft}s. Click Keep Session Active to remain signed in.
              </span>
              <button
                type="button"
                onClick={() => {
                  lastActivityRef.current = Date.now();
                  setSecondsLeft(Math.floor(timeoutMs / 1000));
                }}
                className="px-3.5 py-1.5 rounded-lg bg-amber-600 text-white font-semibold"
              >
                Keep Session Active
              </button>
            </div>
          )}

          {!firebaseConnected && (
            <div className="p-4 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="space-y-0.5">
                <p className="font-semibold text-blue-900 dark:text-blue-200">
                  Connect Authorized Google Cloud Account for Live School Database Sync
                </p>
                <p className="text-blue-700 dark:text-blue-300">
                  {firebaseUserEmail
                    ? `Current Google sign-in (${firebaseUserEmail}) is not authorized in Firestore rules. Switch to an authorized VisionLance Google Admin account.`
                    : 'Backend Super Admin session is active. Sign in with your authorized VisionLance Google account to manage live school workspaces, packages, and QR payments.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void onConnectFirebase()}
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold whitespace-nowrap"
              >
                Connect Google Database
              </button>
            </div>
          )}

          {actionError && (
            <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-sm">
              {actionError}
            </div>
          )}
          {actionSuccess && (
            <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300 text-sm">
              {actionSuccess}
            </div>
          )}

          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F]">
                  <p className="text-xs text-slate-500">Total Registered Schools</p>
                  <p className="text-2xl font-bold font-mono tabular-nums mt-1">{schools.length}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {pendingSchoolsCount} pending · {schools.filter((s) => s.status === 'active').length} active
                  </p>
                </div>
                <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F]">
                  <p className="text-xs text-slate-500">Total Students Enrolled</p>
                  <p className="text-2xl font-bold font-mono tabular-nums mt-1">{allStudents.length}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">Across all active school tenants</p>
                </div>
                <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F]">
                  <p className="text-xs text-slate-500">Teachers & School Users</p>
                  <p className="text-2xl font-bold font-mono tabular-nums mt-1">
                    {allTeachers.length} / {allUsers.length}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {allTeachers.length} staff records · {allUsers.length} portal accounts
                  </p>
                </div>
                <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F]">
                  <p className="text-xs text-slate-500">Subscriptions & Revenue</p>
                  <p className="text-2xl font-bold font-mono tabular-nums mt-1">
                    NPR {totalRevenue.toLocaleString()}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {activeSubs.length} active/trial · {pendingPayments.length} QR pending · NPR{' '}
                    {monthlyRevenue.toLocaleString()} this mo
                  </p>
                </div>
              </div>

              <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-semibold text-base">Package Distribution Across Schools</h2>
                  <span className="text-xs text-slate-500 font-mono">
                    {expiredSubs.length} expired/cancelled
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {plans.map((pl) => {
                    const count = subscriptions.filter((s) => s.planCode === pl.code || s.planId === pl.id).length;
                    const pct =
                      subscriptions.length > 0 ? Math.round((count / subscriptions.length) * 100) : 0;
                    return (
                      <div key={pl.id} className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2">
                        <div className="flex justify-between text-xs font-semibold">
                          <span>{pl.name}</span>
                          <span className="font-mono">
                            {count} schools ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div className="h-full bg-cyan-600 rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'schools' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-bold mr-2">Schools & Approval</h2>
                  {(['all', 'pending', 'active', 'suspended'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setSchoolFilter(f)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize ${
                        schoolFilter === f
                          ? 'bg-blue-600 text-white'
                          : 'bg-white dark:bg-[#0E1A2F] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={seedingDemo}
                    onClick={() => void handleSeedPilotDemo()}
                    className="px-4 py-2 rounded-lg border border-cyan-600/40 bg-cyan-50 dark:bg-cyan-950/40 text-cyan-800 dark:text-cyan-300 text-xs font-semibold hover:bg-cyan-100 dark:hover:bg-cyan-900/40 disabled:opacity-50"
                  >
                    {seedingDemo ? 'Seeding Demo...' : 'Seed Pilot Demo School (Fictional Data)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddSchool(!showAddSchool)}
                    className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold"
                  >
                    Add School Manually
                  </button>
                </div>
              </div>

              {showAddSchool && (
                <form
                  onSubmit={handleCreateSchoolByAdmin}
                  className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] space-y-3 shadow-xs"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <input
                      type="text"
                      required
                      placeholder="School Name"
                      value={newSchoolName}
                      onChange={(e) => setNewSchoolName(e.target.value)}
                      className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                    <input
                      type="email"
                      required
                      placeholder="Official School Email"
                      value={newSchoolEmail}
                      onChange={(e) => setNewSchoolEmail(e.target.value)}
                      className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                    <input
                      type="text"
                      placeholder="Phone (+977-...)"
                      value={newSchoolPhone}
                      onChange={(e) => setNewSchoolPhone(e.target.value)}
                      className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                    <select
                      value={newSchoolProvince}
                      onChange={(e) => {
                        const prov = e.target.value;
                        setNewSchoolProvince(prov);
                        const dists = getDistrictsForProvince(prov);
                        const nextDist = dists[0]?.name || '';
                        setNewSchoolDistrict(nextDist);
                        const nextCities = getCitiesForDistrict(prov, nextDist);
                        setNewSchoolCity(nextCities[0] || '');
                        setNewSchoolCustomCity('');
                      }}
                      className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      {NEPAL_PROVINCES.map((p) => (
                        <option key={p.name} value={p.name}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={newSchoolDistrict}
                      onChange={(e) => {
                        const dist = e.target.value;
                        setNewSchoolDistrict(dist);
                        const nextCities = getCitiesForDistrict(newSchoolProvince, dist);
                        setNewSchoolCity(nextCities[0] || '');
                        setNewSchoolCustomCity('');
                      }}
                      className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      {getDistrictsForProvince(newSchoolProvince).map((d) => (
                        <option key={d.name} value={d.name}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={newSchoolCity}
                      onChange={(e) => setNewSchoolCity(e.target.value)}
                      className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      {getCitiesForDistrict(newSchoolProvince, newSchoolDistrict).map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                      <option value="__custom__">Other Municipality / City</option>
                    </select>
                    <input
                      type="text"
                      placeholder={
                        newSchoolCity === '__custom__' ? 'Enter City / Municipality' : 'Ward / Street (optional)'
                      }
                      value={newSchoolCity === '__custom__' ? newSchoolCustomCity : newSchoolStreet}
                      onChange={(e) =>
                        newSchoolCity === '__custom__'
                          ? setNewSchoolCustomCity(e.target.value)
                          : setNewSchoolStreet(e.target.value)
                      }
                      className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] text-slate-500">
                      Address preview:{' '}
                      {formatNepalSchoolAddress({
                        streetAddress: newSchoolCity === '__custom__' ? '' : newSchoolStreet,
                        city:
                          newSchoolCity === '__custom__'
                            ? newSchoolCustomCity || newSchoolDistrict
                            : newSchoolCity,
                        district: newSchoolDistrict,
                        province: newSchoolProvince,
                      })}
                    </span>
                    <button
                      type="submit"
                      className="px-5 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold"
                    >
                      Provision School
                    </button>
                  </div>
                </form>
              )}

              <div className="bg-white dark:bg-[#0E1A2F] border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                    <tr>
                      <th className="py-3 px-4 font-semibold">School</th>
                      <th className="py-3 px-4 font-semibold">Subscription</th>
                      <th className="py-3 px-4 font-semibold">Expires</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                      <th className="py-3 px-4 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {filteredSchools.map((sch) => {
                      const sub = subscriptions.find((s) => s.schoolId === sch.id);
                      return (
                        <tr key={sch.id}>
                          <td className="py-3 px-4">
                            <div className="font-semibold">{sch.name}</div>
                            <div className="text-xs text-slate-500">
                              {sch.email} · {sch.city || 'Nepal'}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-xs">
                            <div>{sub?.planName || 'None'}</div>
                            <div className="capitalize text-cyan-600 font-semibold">
                              {sub?.status || 'none'}
                            </div>
                          </td>
                          <td className="py-3 px-4 font-mono text-xs">
                            {sub?.expiresAt.slice(0, 10) || '—'}
                          </td>
                          <td className="py-3 px-4 text-xs capitalize font-semibold">
                            <span
                              className={
                                sch.status === 'active'
                                  ? 'text-emerald-600'
                                  : sch.status === 'pending'
                                    ? 'text-amber-600'
                                    : 'text-rose-600'
                              }
                            >
                              {sch.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                            {sch.status === 'pending' && (
                              <button
                                type="button"
                                onClick={() => void handleSetSchoolStatus(sch, 'active')}
                                className="text-xs font-semibold text-emerald-600 hover:underline"
                              >
                                Approve
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setSelectedSchool(sch)}
                              className="text-xs font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
                            >
                              Manage Sub
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void handleSetSchoolStatus(
                                  sch,
                                  sch.status === 'active' ? 'suspended' : 'active'
                                )
                              }
                              className="text-xs font-semibold text-amber-600 hover:underline"
                            >
                              {sch.status === 'active' ? 'Suspend' : 'Activate'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setActionError('');
                                setDeleteSchoolConfirmText('');
                                setDeleteSchoolTarget(sch);
                              }}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:underline"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Delete
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'school_admins' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold">School Administrator Accounts &amp; Invitation Keys</h2>
                  <p className="text-xs text-slate-500">
                    Issue official School Administrator / Principal invitation keys and manage active administrator accounts.
                  </p>
                </div>
                <input
                  type="text"
                  value={schoolAdminSearch}
                  onChange={(e) => setSchoolAdminSearch(e.target.value)}
                  placeholder="Search by email, name, or school..."
                  className="px-3.5 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E1A2F] w-64"
                />
              </div>

              {/* Issue Administration Invitation Key */}
              <form
                onSubmit={handleIssueSchoolAdminInvite}
                className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] space-y-4 shadow-xs"
              >
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-blue-600 dark:text-cyan-400" />
                  <h3 className="font-semibold text-sm">Issue Administration Invitation Key</h3>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Generate an invitation key (<code className="font-mono">inv_...</code>) so a School Administrator or Principal can sign in on the School Login screen and claim access to their assigned school.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-medium mb-1">School</label>
                    <select
                      required
                      value={inviteSchoolId || schools[0]?.id || ''}
                      onChange={(e) => setInviteSchoolId(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      {schools.length === 0 && <option value="">No schools available</option>}
                      {schools.map((sch) => (
                        <option key={sch.id} value={sch.id}>
                          {sch.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Role</label>
                    <select
                      value={inviteAdminRole}
                      onChange={(e) => setInviteAdminRole(e.target.value as 'school_admin' | 'principal')}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      <option value="school_admin">School Administrator</option>
                      <option value="principal">Principal</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Full Name</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g., Sita Sharma"
                      value={inviteAdminName}
                      onChange={(e) => setInviteAdminName(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Google / Login Email</label>
                    <input
                      type="email"
                      required
                      placeholder="admin@school.edu.np"
                      value={inviteAdminEmail}
                      onChange={(e) => setInviteAdminEmail(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={schools.length === 0}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    Generate Admin Invitation Key
                  </button>
                </div>
              </form>

              {/* Issued Administration Invitation Keys */}
              <div className="bg-white dark:bg-[#0E1A2F] border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto shadow-xs">
                <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <h3 className="text-sm font-semibold">Administration Invitation Keys</h3>
                  <span className="text-xs text-slate-500">
                    {schoolInvites.filter((i) => i.role === 'school_admin' || i.role === 'principal').length} issued
                  </span>
                </div>
                <table className="w-full text-sm text-left">
                  <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 bg-slate-50/70 dark:bg-slate-900/40">
                    <tr>
                      <th className="py-2.5 px-4 font-semibold">Invitation Key</th>
                      <th className="py-2.5 px-4 font-semibold">Recipient</th>
                      <th className="py-2.5 px-4 font-semibold">School &amp; Role</th>
                      <th className="py-2.5 px-4 font-semibold">Status</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {schoolInvites
                      .filter((i) => i.role === 'school_admin' || i.role === 'principal')
                      .map((inv) => (
                        <tr key={inv.id}>
                          <td className="py-2.5 px-4 font-mono text-xs font-semibold text-blue-700 dark:text-cyan-400">
                            {inv.id}
                          </td>
                          <td className="py-2.5 px-4">
                            <div className="font-medium text-xs">{inv.fullName}</div>
                            <div className="text-xs text-slate-500 font-mono">{inv.email}</div>
                          </td>
                          <td className="py-2.5 px-4 text-xs">
                            <div className="font-medium">{inv.schoolName}</div>
                            <div className="text-slate-500 capitalize">{inv.role.replace('_', ' ')}</div>
                          </td>
                          <td className="py-2.5 px-4 text-xs capitalize font-semibold">
                            <span
                              className={
                                inv.status === 'pending'
                                  ? 'text-amber-600'
                                  : inv.status === 'claimed'
                                    ? 'text-emerald-600'
                                    : 'text-slate-500'
                              }
                            >
                              {inv.status}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-right space-x-3 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                void navigator.clipboard.writeText(inv.id);
                                setCopiedInviteId(inv.id);
                                setTimeout(() => setCopiedInviteId(''), 2000);
                              }}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
                            >
                              <Copy className="w-3 h-3" />
                              {copiedInviteId === inv.id ? 'Copied' : 'Copy Key'}
                            </button>
                            {inv.status === 'pending' && (
                              <button
                                type="button"
                                onClick={() => void safeDeleteDoc('schoolInvites', inv.id)}
                                className="text-xs font-semibold text-rose-600 hover:underline"
                              >
                                Revoke
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    {schoolInvites.filter((i) => i.role === 'school_admin' || i.role === 'principal').length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-6 px-4 text-center text-xs text-slate-500">
                          No School Administrator invitation keys issued yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="bg-white dark:bg-[#0E1A2F] border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto shadow-xs">
                <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold">Platform &amp; School User Accounts</h3>
                    <p className="text-[11px] text-slate-500">
                      Suspend or delete any school user account. Steward Admin accounts are permanently protected.
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setAccountViewScope('admins')}
                      className={`px-3 py-1 rounded-lg font-semibold ${
                        accountViewScope === 'admins'
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      School Admins ({schoolAdmins.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setAccountViewScope('all')}
                      className={`px-3 py-1 rounded-lg font-semibold ${
                        accountViewScope === 'all'
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      All Accounts ({filteredAllAccounts.length})
                    </button>
                  </div>
                </div>
                <table className="w-full text-sm text-left">
                  <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                    <tr>
                      <th className="py-3 px-4 font-semibold">Account</th>
                      <th className="py-3 px-4 font-semibold">School</th>
                      <th className="py-3 px-4 font-semibold">Role</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                      <th className="py-3 px-4 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {displayedAccounts.map((u) => {
                      const isStewardAdmin =
                        u.role === 'super_admin' || isAuthorizedSuperAdminEmail(u.email);
                      return (
                        <tr key={u.uid}>
                          <td className="py-3 px-4">
                            <div className="font-semibold">{u.displayName}</div>
                            <div className="text-xs text-slate-500 font-mono">{u.email}</div>
                          </td>
                          <td className="py-3 px-4 text-xs">{u.schoolName || u.schoolId || 'Platform'}</td>
                          <td className="py-3 px-4 text-xs capitalize">{u.role.replace('_', ' ')}</td>
                          <td className="py-3 px-4 text-xs capitalize font-semibold">
                            <span className={u.status === 'active' ? 'text-emerald-600' : 'text-rose-600'}>
                              {u.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right space-x-3 whitespace-nowrap">
                            {isStewardAdmin ? (
                              <span className="inline-flex items-center gap-1 text-xs text-slate-400 font-medium">
                                <ShieldCheck className="w-3.5 h-3.5 text-cyan-600" />
                                Steward Admin (Protected)
                              </span>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => void handleToggleSchoolAdminAccount(u)}
                                  className="text-xs font-semibold text-amber-600 hover:underline"
                                >
                                  {u.status === 'active' ? 'Suspend' : 'Activate'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActionError('');
                                    setDeleteUserConfirmText('');
                                    setDeleteUserTarget(u);
                                  }}
                                  className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:underline"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  Delete Account
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                    {displayedAccounts.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-6 px-4 text-center text-xs text-slate-500">
                          No matching user accounts found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'payments' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold">Manual QR &amp; Card Subscription Payments</h2>
                  <p className="text-xs text-slate-500">
                    Verify actual settlement in VisionLance&apos;s eSewa account against authoritative order amounts before activating any school subscription.
                  </p>
                </div>
                <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  {(
                    [
                      { id: 'all', label: `All (${payments.length})` },
                      { id: 'pending_verification', label: `Pending (${pendingPayments.length})` },
                      {
                        id: 'approved',
                        label: `Approved (${payments.filter((p) => p.status === 'approved').length})`,
                      },
                      {
                        id: 'rejected',
                        label: `Rejected (${payments.filter((p) => p.status === 'rejected').length})`,
                      },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setPaymentStatusFilter(f.id)}
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                        paymentStatusFilter === f.id
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-white dark:bg-[#0E1A2F] border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto shadow-xs">
                <table className="w-full text-sm text-left">
                  <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 bg-slate-50/70 dark:bg-slate-900/40">
                    <tr>
                      <th className="py-3 px-4 font-semibold">School &amp; Selected Plan</th>
                      <th className="py-3 px-4 font-semibold">Expected vs Submitted</th>
                      <th className="py-3 px-4 font-semibold">Transaction ID &amp; Date</th>
                      <th className="py-3 px-4 font-semibold">Screenshot</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                      <th className="py-3 px-4 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {payments
                      .filter((p) =>
                        paymentStatusFilter === 'all' ? true : p.status === paymentStatusFilter
                      )
                      .map((p) => {
                        const meta = getPaymentVerificationMeta(p);
                        const statusLabel =
                          p.status === 'pending_verification'
                            ? 'Pending'
                            : p.status === 'approved'
                              ? 'Approved'
                              : 'Rejected';
                        return (
                          <tr
                            key={p.id}
                            className={
                              meta.hasAmountMismatch && p.status === 'pending_verification'
                                ? 'bg-amber-50/50 dark:bg-amber-950/20'
                                : ''
                            }
                          >
                            <td className="py-3 px-4">
                              <div className="font-semibold">{p.schoolName}</div>
                              <div className="text-xs text-slate-600 dark:text-slate-400">
                                {p.planName} ({p.billingCycle})
                              </div>
                              <div className="text-[11px] font-mono text-slate-400">{p.orderId}</div>
                            </td>
                            <td className="py-3 px-4 font-mono tabular-nums text-xs space-y-0.5">
                              <div className="font-semibold text-slate-900 dark:text-slate-100">
                                Expected: NPR {meta.expectedAmount.toLocaleString()}
                              </div>
                              {typeof p.submittedAmountNpr === 'number' && (
                                <div
                                  className={
                                    meta.hasAmountMismatch
                                      ? 'text-rose-600 dark:text-rose-400 font-semibold'
                                      : 'text-slate-500'
                                  }
                                >
                                  Submitted: NPR {meta.submittedAmount.toLocaleString()}
                                </div>
                              )}
                              {meta.hasAmountMismatch && (
                                <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[10px] font-sans font-semibold">
                                  <AlertTriangle className="w-3 h-3" />
                                  Amount Mismatch
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-4 text-xs space-y-0.5">
                              <div>{p.method === 'esewa_manual_qr' ? 'eSewa Manual QR' : 'Card Gateway'}</div>
                              <div className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                                {p.transactionId}
                              </div>
                              <div className="text-[11px] text-slate-400 font-mono">
                                {p.createdAt.slice(0, 16).replace('T', ' ')}
                              </div>
                              {meta.isDuplicateTx && (
                                <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[10px] font-semibold">
                                  <AlertTriangle className="w-3 h-3" />
                                  {meta.matchingApprovedElsewhere
                                    ? 'Duplicate TX (Already Approved)'
                                    : 'Duplicate TX Pending'}
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              {p.proofImageDataUrl ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setProofModal(p);
                                    setReviewNote('');
                                    setConfirmedEsewaReceipt(false);
                                  }}
                                  className="block rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 hover:border-cyan-500"
                                >
                                  <img
                                    src={p.proofImageDataUrl}
                                    alt={`Proof for ${p.schoolName}`}
                                    className="w-12 h-12 object-cover"
                                  />
                                </button>
                              ) : (
                                <span className="text-xs text-slate-400">No screenshot</span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-xs font-semibold">
                              <span
                                className={`inline-block px-2 py-0.5 rounded ${
                                  p.status === 'approved'
                                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                                    : p.status === 'rejected'
                                      ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                                      : 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                                }`}
                              >
                                {statusLabel}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => {
                                  setProofModal(p);
                                  setReviewNote('');
                                  setConfirmedEsewaReceipt(false);
                                }}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                {p.status === 'pending_verification' ? 'Verify Payment' : 'Audit Details'}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'plans' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold">Subscription Packages</h2>
                  <p className="text-xs text-slate-500">
                    Add, edit, toggle, or delete subscription packages offered to schools.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddPlan((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold"
                >
                  <Plus className="w-4 h-4" />
                  Add Subscription Package
                </button>
              </div>

              {showAddPlan && (
                <form
                  onSubmit={handleCreatePlan}
                  className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] space-y-4"
                >
                  <h3 className="font-semibold text-sm">Create New Package</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div>
                      <label className="block font-medium mb-1">Package Name</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g., Campus Plus"
                        value={newPlanName}
                        onChange={(e) => setNewPlanName(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block font-medium mb-1">Package Code (slug)</label>
                      <input
                        type="text"
                        placeholder="campus_plus"
                        value={newPlanCode}
                        onChange={(e) => setNewPlanCode(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-medium mb-1">Tagline</label>
                      <input
                        type="text"
                        placeholder="Short description"
                        value={newPlanTagline}
                        onChange={(e) => setNewPlanTagline(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block font-medium mb-1">Monthly Price (NPR)</label>
                      <input
                        type="number"
                        required
                        value={newPlanMonthly}
                        onChange={(e) => setNewPlanMonthly(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-medium mb-1">Annual Price (NPR)</label>
                      <input
                        type="number"
                        required
                        value={newPlanAnnual}
                        onChange={(e) => setNewPlanAnnual(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block font-medium mb-1">Max Students</label>
                        <input
                          type="number"
                          value={newPlanStudents}
                          onChange={(e) => setNewPlanStudents(Number(e.target.value))}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                        />
                      </div>
                      <div>
                        <label className="block font-medium mb-1">Max Staff</label>
                        <input
                          type="number"
                          value={newPlanTeachers}
                          onChange={(e) => setNewPlanTeachers(Number(e.target.value))}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                        />
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-4 text-xs">
                    <label className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={newPlanWebsite}
                        onChange={(e) => setNewPlanWebsite(e.target.checked)}
                      />
                      Website Builder
                    </label>
                    <label className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={newPlanExams}
                        onChange={(e) => setNewPlanExams(e.target.checked)}
                      />
                      Exams Module
                    </label>
                    <label className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={newPlanFees}
                        onChange={(e) => setNewPlanFees(e.target.checked)}
                      />
                      Fee Module
                    </label>
                    <label className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={newPlanParent}
                        onChange={(e) => setNewPlanParent(e.target.checked)}
                      />
                      Parent Portal
                    </label>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Package Features (one per line)</label>
                    <textarea
                      rows={3}
                      value={newPlanFeaturesText}
                      onChange={(e) => setNewPlanFeaturesText(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-cyan-600 text-white text-xs font-semibold"
                  >
                    Save New Package
                  </button>
                </form>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {plans.map((plan) => (
                  <div
                    key={plan.id}
                    className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        value={plan.name}
                        onChange={(e) =>
                          setPlans((prev) =>
                            prev.map((p) => (p.id === plan.id ? { ...p, name: e.target.value } : p))
                          )
                        }
                        className="font-bold text-base bg-transparent border-b border-transparent focus:border-cyan-500 focus:outline-none w-full"
                      />
                      <button
                        type="button"
                        onClick={() => void handleDeletePlan(plan)}
                        title="Delete package"
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={plan.tagline}
                      onChange={(e) =>
                        setPlans((prev) =>
                          prev.map((p) => (p.id === plan.id ? { ...p, tagline: e.target.value } : p))
                        )
                      }
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-xs font-medium mb-1">Monthly (NPR)</label>
                        <input
                          type="number"
                          value={plan.monthlyPriceNpr}
                          onChange={(e) =>
                            setPlans((prev) =>
                              prev.map((p) =>
                                p.id === plan.id ? { ...p, monthlyPriceNpr: Number(e.target.value) } : p
                              )
                            )
                          }
                          className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">Annual (NPR)</label>
                        <input
                          type="number"
                          value={plan.annualPriceNpr}
                          onChange={(e) =>
                            setPlans((prev) =>
                              prev.map((p) =>
                                p.id === plan.id ? { ...p, annualPriceNpr: Number(e.target.value) } : p
                              )
                            )
                          }
                          className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-xs font-medium mb-1">Max Students</label>
                        <input
                          type="number"
                          value={plan.maxStudents}
                          onChange={(e) =>
                            setPlans((prev) =>
                              prev.map((p) =>
                                p.id === plan.id ? { ...p, maxStudents: Number(e.target.value) } : p
                              )
                            )
                          }
                          className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">Max Teachers</label>
                        <input
                          type="number"
                          value={plan.maxTeachers}
                          onChange={(e) =>
                            setPlans((prev) =>
                              prev.map((p) =>
                                p.id === plan.id ? { ...p, maxTeachers: Number(e.target.value) } : p
                              )
                            )
                          }
                          className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <label className="flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={plan.websiteBuilderEnabled}
                          onChange={(e) =>
                            setPlans((prev) =>
                              prev.map((p) =>
                                p.id === plan.id
                                  ? { ...p, websiteBuilderEnabled: e.target.checked }
                                  : p
                              )
                            )
                          }
                        />
                        Website Builder
                      </label>
                      <label className="flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={plan.examModuleEnabled}
                          onChange={(e) =>
                            setPlans((prev) =>
                              prev.map((p) =>
                                p.id === plan.id
                                  ? { ...p, examModuleEnabled: e.target.checked }
                                  : p
                              )
                            )
                          }
                        />
                        Exams Module
                      </label>
                      <label className="flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={plan.feeModuleEnabled}
                          onChange={(e) =>
                            setPlans((prev) =>
                              prev.map((p) =>
                                p.id === plan.id
                                  ? { ...p, feeModuleEnabled: e.target.checked }
                                  : p
                              )
                            )
                          }
                        />
                        Fee Module
                      </label>
                      <label className="flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={plan.active}
                          onChange={(e) =>
                            setPlans((prev) =>
                              prev.map((p) =>
                                p.id === plan.id ? { ...p, active: e.target.checked } : p
                              )
                            )
                          }
                        />
                        Active
                      </label>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleSavePlan(plan)}
                      className="w-full py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold"
                    >
                      Save Package Changes
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'payment_settings' && (
            <form
              onSubmit={handleSaveProviderConfig}
              className="max-w-3xl p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] space-y-6"
            >
              <div>
                <h2 className="text-lg font-bold">Steward Subscription Payment Settings</h2>
                <p className="text-xs text-slate-500 mt-1">
                  Configure VisionLance subscription checkout options: eSewa Manual QR and Debit/Credit Card Gateway.
                </p>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-sm">1. eSewa Manual QR Payment</h3>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold">
                    <input
                      type="checkbox"
                      checked={providerConfig.esewaQrEnabled}
                      onChange={(e) =>
                        setProviderConfig({ ...providerConfig, esewaQrEnabled: e.target.checked })
                      }
                    />
                    Enabled
                  </label>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Displayed Account Holder Name</label>
                  <input
                    type="text"
                    value={providerConfig.esewaAccountName}
                    onChange={(e) =>
                      setProviderConfig({ ...providerConfig, esewaAccountName: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Payment Instructions</label>
                  <textarea
                    rows={3}
                    value={providerConfig.esewaInstructions}
                    onChange={(e) =>
                      setProviderConfig({ ...providerConfig, esewaInstructions: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Upload / Replace eSewa QR Image</label>
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (f) {
                          const url = await fileToDataUrl(f, 200000);
                          setProviderConfig({ ...providerConfig, esewaQrImageDataUrl: url });
                        }
                      }}
                      className="text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setProviderConfig({
                          ...providerConfig,
                          esewaQrImageDataUrl: '/assets/aistudio/IMG_20261202_190043_f000d38b.png',
                        })
                      }
                      className="text-xs font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
                    >
                      Use Default VisionLance eSewa QR
                    </button>
                  </div>
                  <img
                    src={
                      providerConfig.esewaQrImageDataUrl ||
                      '/assets/aistudio/IMG_20261202_190043_f000d38b.png'
                    }
                    alt="Steward eSewa QR"
                    className="w-40 h-40 object-contain bg-[#1c2329] border border-slate-700 rounded-lg p-1.5 mt-2"
                  />
                </div>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-sm">2. Debit / Credit Card Payment Gateway</h3>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold">
                    <input
                      type="checkbox"
                      checked={providerConfig.cardGatewayEnabled}
                      onChange={(e) =>
                        setProviderConfig({
                          ...providerConfig,
                          cardGatewayEnabled: e.target.checked,
                        })
                      }
                    />
                    Enable Card Checkout
                  </label>
                </div>

                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900 text-xs space-y-1">
                  <p>
                    Server Gateway Status:{' '}
                    <span
                      className={
                        gatewayStatus?.cardGatewayConfigured
                          ? 'text-emerald-600 font-semibold'
                          : 'text-amber-600 font-semibold'
                      }
                    >
                      {gatewayStatus?.cardGatewayConfigured
                        ? `Configured (${gatewayStatus.providerName} · ${gatewayStatus.mode})`
                        : 'Not Configured (Server Environment Credentials Missing)'}
                    </span>
                  </p>
                  {gatewayStatus && gatewayStatus.missingRequirements.length > 0 && (
                    <p className="text-slate-500 font-mono">
                      Required server secrets: {gatewayStatus.missingRequirements.join(', ')}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="submit"
                className="px-5 py-2.5 rounded-lg bg-blue-600 text-white text-xs font-semibold"
              >
                Save Payment Settings
              </button>
            </form>
          )}

          {tab === 'platform_settings' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={handleSavePlatformSettings}
                className="lg:col-span-6 p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] space-y-4"
              >
                <div>
                  <h2 className="text-lg font-bold">Platform Settings</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Server-enforced platform configuration, school onboarding policy, and session timeout.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block font-medium mb-1">Platform Name</label>
                    <input
                      type="text"
                      value={platformSettings.platformName}
                      onChange={(e) =>
                        setPlatformSettings({ ...platformSettings, platformName: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Support Email</label>
                    <input
                      type="email"
                      value={platformSettings.supportEmail}
                      onChange={(e) =>
                        setPlatformSettings({ ...platformSettings, supportEmail: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Default Region</label>
                    <input
                      type="text"
                      value="Nepal"
                      disabled
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900/60 text-slate-500"
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Base Subdomain</label>
                    <input
                      type="text"
                      value={platformSettings.baseDomain}
                      onChange={(e) =>
                        setPlatformSettings({ ...platformSettings, baseDomain: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Default Trial Days</label>
                    <input
                      type="number"
                      min={1}
                      max={90}
                      value={platformSettings.defaultTrialDays}
                      onChange={(e) =>
                        setPlatformSettings({
                          ...platformSettings,
                          defaultTrialDays: Number(e.target.value),
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Inactivity Auto-Logout (min)</label>
                    <input
                      type="number"
                      min={2}
                      max={120}
                      value={platformSettings.inactivityTimeoutMinutes}
                      onChange={(e) =>
                        setPlatformSettings({
                          ...platformSettings,
                          inactivityTimeoutMinutes: Number(e.target.value),
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs pt-1">
                  <input
                    type="checkbox"
                    checked={platformSettings.requireSchoolApproval}
                    onChange={(e) =>
                      setPlatformSettings({
                        ...platformSettings,
                        requireSchoolApproval: e.target.checked,
                      })
                    }
                  />
                  Require Super Admin approval before newly registered schools become active
                </label>

                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-lg bg-blue-600 text-white text-xs font-semibold"
                >
                  Save Platform Settings
                </button>
              </form>

              <div className="lg:col-span-6 p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] space-y-5">
                <div>
                  <h2 className="text-lg font-bold flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-cyan-500" />
                    Authorized Super Admin Accounts
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Public registration is disabled. Only an existing Super Admin can authorize additional Super Admin accounts.
                  </p>
                </div>

                <form onSubmit={handleAuthorizeNewSuperAdmin} className="space-y-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                    <input
                      type="text"
                      required
                      placeholder="Full Name"
                      value={newAdminName}
                      onChange={(e) => setNewAdminName(e.target.value)}
                      className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                    <input
                      type="email"
                      required
                      placeholder="Private Admin Email"
                      value={newAdminEmail}
                      onChange={(e) => setNewAdminEmail(e.target.value)}
                      className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                    <input
                      type="password"
                      required
                      minLength={8}
                      placeholder="Password (8+ chars)"
                      value={newAdminPassword}
                      onChange={(e) => setNewAdminPassword(e.target.value)}
                      className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold"
                  >
                    Authorize Additional Super Admin
                  </button>
                </form>

                {issuedSubAdminKey && (
                  <div className="p-3 rounded-lg bg-cyan-950/30 border border-cyan-500/40 text-xs space-y-1">
                    <p className="font-semibold text-cyan-500">
                      One-Time Recovery Key for New Super Admin (share offline securely):
                    </p>
                    <div className="flex items-center justify-between gap-2">
                      <code className="font-mono font-bold">{issuedSubAdminKey}</code>
                      <button
                        type="button"
                        onClick={() => void navigator.clipboard.writeText(issuedSubAdminKey)}
                        className="inline-flex items-center gap-1 text-cyan-400 hover:underline"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        Copy
                      </button>
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  {superAdmins.map((sa) => (
                    <div
                      key={sa.id}
                      className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold truncate">{sa.name}</p>
                        <p className="text-slate-500 font-mono truncate">{sa.email}</p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span
                          className={`font-semibold capitalize ${
                            sa.status === 'active' ? 'text-emerald-600' : 'text-rose-600'
                          }`}
                        >
                          {sa.status}
                        </span>
                        {sa.id !== session.admin.id && (
                          <button
                            type="button"
                            onClick={() => void handleToggleBackendAdmin(sa)}
                            className="text-amber-600 font-semibold hover:underline"
                          >
                            {sa.status === 'active' ? 'Suspend' : 'Activate'}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Festival Discounts & Seasonal UI Theme Configuration */}
              {(() => {
                const effectiveFest = getEffectiveFestivalState(festivalConfig);
                return (
                  <form
                    onSubmit={handleSaveFestivalConfig}
                    className="lg:col-span-12 p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] space-y-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h2 className="text-lg font-bold flex items-center gap-2">
                          <Sparkles className="w-5 h-5 text-amber-500" />
                          Festival Discounts &amp; Seasonal UI Theme
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Automatically adapt Steward&apos;s landing page, onboarding, and NPR subscription pricing for Dashain, Tihar, Eid, Christmas, New Year, Nepali New Year, Holi, or custom campaigns.
                        </p>
                      </div>
                      <span
                        className={`px-3 py-1 rounded-lg text-xs font-semibold border ${
                          effectiveFest.active
                            ? 'bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
                            : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-900 dark:text-slate-400 dark:border-slate-800'
                        }`}
                      >
                        {effectiveFest.active
                          ? `${effectiveFest.theme.symbol} Live: ${effectiveFest.festivalName}${effectiveFest.discountPercent > 0 ? ` (${effectiveFest.discountPercent}% OFF)` : ''}`
                          : 'Standard UI (No active festival)'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                      <div>
                        <label className="block font-medium mb-1">Mode</label>
                        <select
                          value={festivalConfig.mode}
                          onChange={(e) => {
                            const nextMode = e.target.value as FestivalConfig['mode'];
                            setFestivalConfig({
                              ...festivalConfig,
                              mode: nextMode,
                              preset:
                                nextMode === 'auto'
                                  ? 'auto'
                                  : nextMode === 'off'
                                    ? 'none'
                                    : festivalConfig.preset === 'auto' || festivalConfig.preset === 'none'
                                      ? 'dashain'
                                      : festivalConfig.preset,
                            });
                          }}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                        >
                          <option value="auto">Automatic Calendar Detection</option>
                          <option value="manual">Manual Festival Override</option>
                          <option value="off">Off (Standard Pricing &amp; UI)</option>
                        </select>
                        <p className="text-[11px] text-slate-500 mt-1">
                          Auto mode activates Christmas throughout the Dec 1–27 season. Use Manual Override anytime to switch between festivals or test Diwali fireworks.
                        </p>
                      </div>

                      <div>
                        <label className="block font-medium mb-1">Festival Theme Preset</label>
                        <select
                          value={festivalConfig.preset}
                          disabled={festivalConfig.mode === 'off'}
                          onChange={(e) => {
                            const nextPreset = e.target.value as FestivalPresetId;
                            const presetTheme =
                              nextPreset !== 'auto' && nextPreset !== 'custom' && nextPreset !== 'none'
                                ? FESTIVAL_THEMES[nextPreset]
                                : null;
                            setFestivalConfig({
                              ...festivalConfig,
                              preset: nextPreset,
                              mode:
                                nextPreset === 'none'
                                  ? 'off'
                                  : nextPreset === 'auto'
                                    ? 'auto'
                                    : 'manual',
                              discountPercent: presetTheme
                                ? presetTheme.defaultDiscountPercent
                                : festivalConfig.discountPercent,
                            });
                          }}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-50"
                        >
                          <option value="auto">Auto-Detect Seasonal Festival</option>
                          <option value="dashain">Vijaya Dashami (Dashain)</option>
                          <option value="tihar">Tihar / Deepawali</option>
                          <option value="eid">Eid Mubarak</option>
                          <option value="christmas">Christmas Season</option>
                          <option value="new_year">New Year</option>
                          <option value="nepali_new_year">Nepali New Year (Baisakh 1)</option>
                          <option value="holi">Holi / Fagu Purnima</option>
                          <option value="custom">Custom Festival / Campaign</option>
                          <option value="none">None (Standard Theme)</option>
                        </select>
                      </div>

                      <div>
                        <label className="block font-medium mb-1">NPR Subscription Discount (%)</label>
                        <input
                          type="number"
                          min={0}
                          max={50}
                          disabled={festivalConfig.mode === 'off' || festivalConfig.preset === 'none'}
                          value={festivalConfig.discountPercent}
                          onChange={(e) =>
                            setFestivalConfig({
                              ...festivalConfig,
                              discountPercent: clampFestivalDiscount(Number(e.target.value)),
                            })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono disabled:opacity-50"
                        />
                        <p className="text-[11px] text-slate-500 mt-1">
                          Server rules enforce 0%–50% discount limits against base NPR plans.
                        </p>
                      </div>
                    </div>

                    {festivalConfig.preset === 'custom' && festivalConfig.mode !== 'off' && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                        <div>
                          <label className="block font-medium mb-1">Custom Festival Name</label>
                          <input
                            type="text"
                            maxLength={80}
                            placeholder="e.g., Maghe Sankranti Offer"
                            value={festivalConfig.customName || ''}
                            onChange={(e) =>
                              setFestivalConfig({ ...festivalConfig, customName: e.target.value })
                            }
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                          />
                        </div>
                        <div>
                          <label className="block font-medium mb-1">Custom Festive Greeting</label>
                          <input
                            type="text"
                            maxLength={160}
                            placeholder="e.g., Happy Maghe Sankranti from VisionLance!"
                            value={festivalConfig.customGreeting || ''}
                            onChange={(e) =>
                              setFestivalConfig({ ...festivalConfig, customGreeting: e.target.value })
                            }
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                          />
                        </div>
                        <div>
                          <label className="block font-medium mb-1">Badge Label</label>
                          <input
                            type="text"
                            maxLength={60}
                            placeholder="e.g., Festive 20% OFF"
                            value={festivalConfig.customBadge || ''}
                            onChange={(e) =>
                              setFestivalConfig({ ...festivalConfig, customBadge: e.target.value })
                            }
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                          />
                        </div>
                      </div>
                    )}

                    <label className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={festivalConfig.bannerEnabled}
                        onChange={(e) =>
                          setFestivalConfig({ ...festivalConfig, bannerEnabled: e.target.checked })
                        }
                      />
                      Display top festive banner across Landing Page and School Onboarding
                    </label>

                    <button
                      type="submit"
                      disabled={savingFestival || !firebaseConnected}
                      className="px-5 py-2.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold disabled:opacity-50"
                    >
                      {savingFestival ? 'Saving Festival Theme...' : 'Save Festival Theme & Discount'}
                    </button>
                  </form>
                );
              })()}
            </div>
          )}

          {tab === 'notifications' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-bold flex items-center gap-2">
                  <Bell className="w-5 h-5 text-cyan-600 dark:text-cyan-400" />
                  Steward Notification Transfer Center
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Only Steward Super Administrators can transfer official messages to the public Steward Notification Bell and school workspaces.
                </p>
              </div>

              <form
                onSubmit={handleTransferNotification}
                className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] space-y-4 max-w-3xl"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="block font-medium mb-1">Delivery Target</label>
                    <select
                      value={notifScope}
                      onChange={(e) =>
                        setNotifScope(e.target.value as 'public_bell' | 'school_inbox' | 'both')
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      <option value="public_bell">
                        Steward Notification Bell (All Visitors &amp; Schools)
                      </option>
                      <option value="school_inbox">
                        Specific School Users Only (Direct Inbox)
                      </option>
                      <option value="both">
                        Both Steward Notification Bell &amp; Selected School
                      </option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Category</label>
                    <select
                      value={notifCategory}
                      onChange={(e) =>
                        setNotifCategory(e.target.value as PlatformNotification['category'])
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      <option value="announcement">Announcement</option>
                      <option value="update">Platform Update</option>
                      <option value="maintenance">Maintenance</option>
                      <option value="alert">Important Alert</option>
                    </select>
                  </div>
                </div>

                {(notifScope === 'school_inbox' || notifScope === 'both') && (
                  <div className="text-xs">
                    <label className="block font-medium mb-1">Select Target School</label>
                    <select
                      required
                      value={notifTargetSchoolId}
                      onChange={(e) => setNotifTargetSchoolId(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      <option value="">Choose a school...</option>
                      {schools.map((sch) => (
                        <option key={sch.id} value={sch.id}>
                          {sch.name} ({sch.status})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="text-xs">
                  <label className="block font-medium mb-1">Message Title</label>
                  <input
                    type="text"
                    required
                    maxLength={160}
                    placeholder="e.g., Scheduled Upgrade or New Academic Feature"
                    value={notifTitle}
                    onChange={(e) => setNotifTitle(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>

                <div className="text-xs">
                  <label className="block font-medium mb-1">Message Body</label>
                  <textarea
                    required
                    rows={4}
                    maxLength={2000}
                    placeholder="Write the official Steward Admin message to transfer..."
                    value={notifMessage}
                    onChange={(e) => setNotifMessage(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>

                <button
                  type="submit"
                  disabled={sendingNotif}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-60"
                >
                  <Send className="w-3.5 h-3.5" />
                  {sendingNotif ? 'Transferring Message...' : 'Transfer Message'}
                </button>
              </form>

              <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] space-y-3">
                <h3 className="text-sm font-semibold">
                  Transferred Steward Notification Bell Messages ({platformNotifications.length})
                </h3>
                {platformNotifications.length === 0 ? (
                  <p className="text-xs text-slate-500">No messages have been transferred yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {platformNotifications.map((pn) => (
                      <div
                        key={pn.id}
                        className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4 text-xs"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-slate-900 dark:text-white">{pn.title}</span>
                            <span className="text-[10px] font-semibold uppercase text-cyan-700 dark:text-cyan-400">
                              {pn.category}
                            </span>
                          </div>
                          <p className="text-slate-600 dark:text-slate-300 whitespace-pre-line">
                            {pn.message}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {pn.senderName} · {new Date(pn.createdAt).toLocaleString()}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleDeletePlatformNotification(pn.id)}
                          className="inline-flex items-center gap-1 text-rose-600 font-semibold hover:underline shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'support' && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold">School Customer Support Tickets</h2>
              {tickets.map((t) => {
                const msgs = ticketMessages
                  .filter((m) => m.ticketId === t.id)
                  .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
                return (
                  <div
                    key={t.id}
                    className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-xs text-slate-500">
                          {t.schoolName} · {t.createdByEmail} · {t.category}
                        </p>
                        <h3 className="font-semibold text-base">{t.subject}</h3>
                      </div>
                      <select
                        value={t.status}
                        onChange={async (e) => {
                          if (!requireDbWrite()) return;
                          await updateDoc(doc(db, 'supportTickets', t.id), {
                            status: e.target.value,
                            updatedAt: new Date().toISOString(),
                          });
                        }}
                        className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      >
                        <option value="open">Open</option>
                        <option value="in_progress">In Progress</option>
                        <option value="resolved">Resolved</option>
                        <option value="closed">Closed</option>
                      </select>
                    </div>
                    <div className="space-y-2 border-t border-slate-100 dark:border-slate-800 pt-3">
                      {msgs.map((m) => (
                        <div key={m.id} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900 text-xs">
                          <span className="font-semibold">{m.senderName}:</span> {m.body}
                        </div>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Respond to school..."
                        value={replyMap[t.id] || ''}
                        onChange={(e) => setReplyMap({ ...replyMap, [t.id]: e.target.value })}
                        className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          if (!requireDbWrite()) return;
                          const body = (replyMap[t.id] || '').trim();
                          if (!body) return;
                          const now = new Date().toISOString();
                          const mid = makeId('tmsg');
                          await setDoc(doc(db, 'supportMessages', mid), {
                            id: mid,
                            ticketId: t.id,
                            schoolId: t.schoolId,
                            senderUid: actorUid,
                            senderName: session.admin.name,
                            senderRole: 'super_admin',
                            body,
                            createdAt: now,
                          });
                          await updateDoc(doc(db, 'supportTickets', t.id), { updatedAt: now });
                          setReplyMap({ ...replyMap, [t.id]: '' });
                        }}
                        className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold"
                      >
                        <Send className="w-3.5 h-3.5" />
                        Reply
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'audit' && (
            <div className="space-y-6">
              <div className="bg-white dark:bg-[#0E1A2F] border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
                <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <h2 className="text-sm font-bold">Backend Security Monitoring Events</h2>
                  <span className="text-xs text-slate-500 font-mono">{securityEvents.length} events</span>
                </div>
                <table className="w-full text-xs text-left">
                  <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <tr>
                      <th className="py-2.5 px-4 font-semibold">Timestamp</th>
                      <th className="py-2.5 px-4 font-semibold">Event</th>
                      <th className="py-2.5 px-4 font-semibold">Actor</th>
                      <th className="py-2.5 px-4 font-semibold">Result</th>
                      <th className="py-2.5 px-4 font-semibold">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {securityEvents.slice(0, 50).map((ev) => (
                      <tr key={ev.id}>
                        <td className="py-2 px-4 font-mono whitespace-nowrap">
                          {ev.createdAt.slice(0, 19).replace('T', ' ')}
                        </td>
                        <td className="py-2 px-4 font-mono font-semibold">{ev.type}</td>
                        <td className="py-2 px-4">{ev.actorEmail}</td>
                        <td className="py-2 px-4 font-semibold">
                          <span className={ev.success ? 'text-emerald-600' : 'text-rose-600'}>
                            {ev.success ? 'Success' : 'Blocked'}
                          </span>
                        </td>
                        <td className="py-2 px-4 text-slate-600 dark:text-slate-300">{ev.details}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="bg-white dark:bg-[#0E1A2F] border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
                <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <h2 className="text-sm font-bold">School &amp; Billing Activity Logs</h2>
                  <span className="text-xs text-slate-500 font-mono">{auditLogs.length} entries</span>
                </div>
                <table className="w-full text-xs text-left">
                  <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <tr>
                      <th className="py-2.5 px-4 font-semibold">Timestamp</th>
                      <th className="py-2.5 px-4 font-semibold">Actor</th>
                      <th className="py-2.5 px-4 font-semibold">Action</th>
                      <th className="py-2.5 px-4 font-semibold">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {auditLogs.slice(0, 60).map((log) => (
                      <tr key={log.id}>
                        <td className="py-2 px-4 font-mono whitespace-nowrap">
                          {log.createdAt.slice(0, 19).replace('T', ' ')}
                        </td>
                        <td className="py-2 px-4">{log.actorEmail}</td>
                        <td className="py-2 px-4 font-mono font-semibold">{log.action}</td>
                        <td className="py-2 px-4 text-slate-600 dark:text-slate-300">{log.details}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* School Detail & Subscription Manager Modal */}
      {selectedSchool && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="max-w-2xl w-full bg-white dark:bg-[#0E1A2F] border border-slate-200 dark:border-slate-800 rounded-xl p-6 max-h-[90vh] overflow-y-auto space-y-5">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h2 className="text-lg font-bold">{selectedSchool.name}</h2>
                <p className="text-xs text-slate-500 font-mono">
                  {selectedSchool.slug}.{CONFIGURED_BASE_DOMAIN} · {selectedSchool.email}
                </p>
              </div>
              <button type="button" onClick={() => setSelectedSchool(null)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            {(() => {
              const sub = subscriptions.find((s) => s.schoolId === selectedSchool.id);
              const site = websites.find((w) => w.schoolId === selectedSchool.id);
              const schoolUsers = allUsers.filter((u) => u.schoolId === selectedSchool.id);
              const schoolPays = payments.filter((p) => p.schoolId === selectedSchool.id);
              const chosenPlan = plans.find((p) => p.id === assignPlanId) || plans[0];
              return (
                <div className="space-y-4 text-sm">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900">
                      <p className="text-slate-500">Registered Users</p>
                      <p className="font-mono font-bold text-base mt-0.5">{schoolUsers.length}</p>
                    </div>
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900">
                      <p className="text-slate-500">Subscription</p>
                      <p className="font-semibold mt-0.5">
                        {sub?.planName || 'None'} ({sub?.status || '—'})
                      </p>
                    </div>
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900">
                      <p className="text-slate-500">Website</p>
                      <p className="font-semibold mt-0.5">
                        {site?.published ? 'Published' : 'Draft'}
                      </p>
                    </div>
                  </div>

                  {site && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSchool(null);
                        onPreviewSite(site);
                      }}
                      className="text-xs font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
                    >
                      Preview School Website
                    </button>
                  )}

                  <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-3">
                    <p className="text-xs font-semibold">Activate, Grant Trial, Extend, or Cancel Subscription</p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                      <select
                        value={assignPlanId}
                        onChange={(e) => setAssignPlanId(e.target.value)}
                        className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      >
                        {plans.map((pl) => (
                          <option key={pl.id} value={pl.id}>
                            {pl.name} (NPR {pl.monthlyPriceNpr}/mo)
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={1}
                        max={730}
                        value={assignDays}
                        onChange={(e) => setAssignDays(Number(e.target.value))}
                        placeholder="Days"
                        className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          chosenPlan && void handleAssignPlan(selectedSchool, chosenPlan, 'active', assignDays || 30)
                        }
                        className="px-3 py-2 rounded-lg bg-blue-600 text-white font-semibold"
                      >
                        Give / Activate Plan ({assignDays}d)
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() =>
                          chosenPlan && void handleAssignPlan(selectedSchool, chosenPlan, 'trial', 7)
                        }
                        className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold"
                      >
                        Grant 7-Day Trial
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleExtendOrCancelSub(selectedSchool, 'extend', 30)}
                        className="px-3 py-1.5 rounded-lg bg-cyan-600 text-white font-semibold"
                      >
                        Extend +30 Days
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleExtendOrCancelSub(selectedSchool, 'extend', 365)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold"
                      >
                        Extend +365 Days
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleExtendOrCancelSub(selectedSchool, 'cancel')}
                        className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold"
                      >
                        Cancel Subscription
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-3">
                    <p className="text-xs font-semibold">Payment History ({schoolPays.length})</p>
                    {schoolPays.map((sp) => (
                      <div key={sp.id} className="flex justify-between text-xs font-mono">
                        <span>
                          {sp.transactionId} · {sp.planName}
                        </span>
                        <span>
                          NPR {sp.amountNpr.toLocaleString()} ({sp.status})
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="border-t border-rose-200 dark:border-rose-900/60 pt-3 flex items-center justify-between gap-3">
                    <div className="text-xs text-slate-500">
                      Permanently delete <span className="font-semibold text-rose-600">{selectedSchool.name}</span> and its workspace records.
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setActionError('');
                        setDeleteSchoolConfirmText('');
                        setDeleteSchoolTarget(selectedSchool);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete School
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* Manual QR Payment Proof Verification Modal */}
      {proofModal && (() => {
        const meta = getPaymentVerificationMeta(proofModal);
        const canApprove =
          proofModal.status === 'pending_verification' &&
          !meta.matchingApprovedElsewhere &&
          (proofModal.method !== 'esewa_manual_qr' || confirmedEsewaReceipt) &&
          !proofReviewSubmitting;

        return (
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="max-w-xl w-full bg-white dark:bg-[#0E1A2F] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 max-h-[92vh] overflow-y-auto space-y-4 shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                <div>
                  <h2 className="text-lg font-bold">eSewa Payment Verification</h2>
                  <p className="text-xs text-slate-500">
                    Order <span className="font-mono">{proofModal.orderId}</span> · Submitted{' '}
                    <span className="font-mono">{proofModal.createdAt.slice(0, 16).replace('T', ' ')}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setProofModal(null);
                    setConfirmedEsewaReceipt(false);
                    setReviewNote('');
                  }}
                >
                  <X className="w-5 h-5 text-slate-400" />
                </button>
              </div>

              {meta.hasAmountMismatch && (
                <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                  <div>
                    <p className="font-bold">Amount Mismatch Highlighted</p>
                    <p className="mt-0.5">
                      Authoritative expected amount is{' '}
                      <span className="font-mono font-bold">NPR {meta.expectedAmount.toLocaleString()}</span>, while submitted amount is{' '}
                      <span className="font-mono font-bold">NPR {meta.submittedAmount.toLocaleString()}</span>. Verify exact settlement inside VisionLance&apos;s eSewa statement before deciding.
                    </p>
                  </div>
                </div>
              )}

              {meta.isDuplicateTx && (
                <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                  <div>
                    <p className="font-bold">Duplicate Transaction ID Warning</p>
                    <p className="mt-0.5">
                      {meta.matchingApprovedElsewhere
                        ? `Transaction ID "${proofModal.transactionId}" was already approved on another submission. Duplicate approvals are strictly blocked.`
                        : `Another pending payment currently references "${proofModal.transactionId}". Verify carefully before approving.`}
                    </p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 text-xs">
                <div>
                  <p className="text-slate-500">School Name</p>
                  <p className="font-semibold text-sm mt-0.5">{proofModal.schoolName}</p>
                </div>
                <div>
                  <p className="text-slate-500">Selected Subscription Plan</p>
                  <p className="font-semibold text-sm mt-0.5">
                    {proofModal.planName} ({proofModal.billingCycle})
                  </p>
                  {meta.discountPercent > 0 && (
                    <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 mt-0.5">
                      {meta.festivalName || 'Festival Offer'} · {meta.discountPercent}% OFF applied
                    </p>
                  )}
                </div>
                <div>
                  <p className="text-slate-500">Expected Amount (Locked)</p>
                  <p className="font-mono font-bold text-sm mt-0.5 text-emerald-700 dark:text-emerald-400">
                    NPR {meta.expectedAmount.toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Submitted Amount</p>
                  <p
                    className={`font-mono font-bold text-sm mt-0.5 ${
                      meta.hasAmountMismatch ? 'text-rose-600 dark:text-rose-400' : ''
                    }`}
                  >
                    NPR {meta.submittedAmount.toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Submitted Transaction ID</p>
                  <p className="font-mono font-bold text-sm mt-0.5">{proofModal.transactionId}</p>
                </div>
                <div>
                  <p className="text-slate-500">Submission Date</p>
                  <p className="font-mono mt-0.5">{proofModal.createdAt.slice(0, 19).replace('T', ' ')}</p>
                </div>
              </div>

              {proofModal.proofImageDataUrl ? (
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-slate-500">Uploaded Payment Screenshot</p>
                  <div className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50">
                    <img
                      src={proofModal.proofImageDataUrl}
                      alt="Uploaded eSewa Payment Screenshot"
                      className="max-h-72 mx-auto rounded-lg object-contain"
                    />
                  </div>
                </div>
              ) : (
                <p className="text-xs text-rose-600">No screenshot uploaded with this request.</p>
              )}

              {proofModal.status === 'pending_verification' ? (
                <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                  {proofModal.method === 'esewa_manual_qr' && (
                    <label className="flex items-start gap-2.5 p-3 rounded-xl border border-cyan-300 dark:border-cyan-800 bg-cyan-50/70 dark:bg-cyan-950/30 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={confirmedEsewaReceipt}
                        onChange={(e) => setConfirmedEsewaReceipt(e.target.checked)}
                        className="mt-0.5"
                      />
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        I confirm that the actual payment of{' '}
                        <span className="font-mono font-bold">
                          NPR {meta.expectedAmount.toLocaleString()}
                        </span>{' '}
                        (TX <span className="font-mono font-bold">{proofModal.transactionId}</span>) was received inside VisionLance&apos;s official eSewa account.
                      </span>
                    </label>
                  )}

                  <input
                    type="text"
                    placeholder="Admin review note / settlement reference (recorded in audit log)"
                    value={reviewNote}
                    onChange={(e) => setReviewNote(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />

                  <div className="flex gap-3">
                    <button
                      type="button"
                      disabled={!canApprove}
                      onClick={() => void handleApprovePayment(proofModal)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {proofReviewSubmitting ? 'Activating...' : 'Approve & Activate Plan'}
                    </button>
                    <button
                      type="button"
                      disabled={proofReviewSubmitting}
                      onClick={() => void handleRejectPayment(proofModal)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-50"
                    >
                      <XCircle className="w-4 h-4" />
                      Reject Payment
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-xs space-y-1">
                  <p className="font-semibold">
                    Admin Decision:{' '}
                    <span className={proofModal.status === 'approved' ? 'text-emerald-600' : 'text-rose-600'}>
                      {proofModal.status === 'approved' ? 'Approved' : 'Rejected'}
                    </span>
                  </p>
                  {proofModal.receiptNumber && (
                    <p>
                      Receipt No: <span className="font-mono font-semibold">{proofModal.receiptNumber}</span>
                    </p>
                  )}
                  <p>
                    Reviewed By: <span className="font-mono">{proofModal.reviewedByEmail || 'Super Admin'}</span>
                  </p>
                  {proofModal.reviewedAt && (
                    <p>
                      Decision Time: <span className="font-mono">{proofModal.reviewedAt.slice(0, 19).replace('T', ' ')}</span>
                    </p>
                  )}
                  {proofModal.esewaReceiptConfirmed && (
                    <p className="text-emerald-700 dark:text-emerald-400">
                      VisionLance eSewa receipt confirmed by Super Admin.
                    </p>
                  )}
                  {proofModal.reviewNote && <p className="text-slate-600 dark:text-slate-300">Note: {proofModal.reviewNote}</p>}
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* Delete School Confirmation Modal */}
      {deleteSchoolTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white dark:bg-[#0E1A2F] border border-rose-200 dark:border-rose-900 rounded-2xl p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-rose-600">
                <AlertTriangle className="w-5 h-5" />
                <h2 className="text-base font-bold">Delete School Permanently</h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDeleteSchoolTarget(null);
                  setDeleteSchoolConfirmText('');
                }}
              >
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              This will permanently remove <span className="font-semibold">{deleteSchoolTarget.name}</span> along with its students, staff, classes, attendance, marks, fee invoices, website, and non-Steward-Admin user accounts. Platform payment &amp; audit logs remain preserved.
            </p>
            <div>
              <label className="block text-xs font-medium mb-1">
                Type <span className="font-mono font-semibold">{deleteSchoolTarget.name}</span> to confirm
              </label>
              <input
                type="text"
                value={deleteSchoolConfirmText}
                onChange={(e) => setDeleteSchoolConfirmText(e.target.value)}
                placeholder={deleteSchoolTarget.name}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setDeleteSchoolTarget(null);
                  setDeleteSchoolConfirmText('');
                }}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  deletingSchool || deleteSchoolConfirmText.trim() !== deleteSchoolTarget.name.trim()
                }
                onClick={() => void handleConfirmDeleteSchool()}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                {deletingSchool ? 'Deleting School...' : 'Permanently Delete School'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete User Account Confirmation Modal */}
      {deleteUserTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white dark:bg-[#0E1A2F] border border-rose-200 dark:border-rose-900 rounded-2xl p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-rose-600">
                <Trash2 className="w-5 h-5" />
                <h2 className="text-base font-bold">Delete User Account</h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDeleteUserTarget(null);
                  setDeleteUserConfirmText('');
                }}
              >
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Remove Steward access for <span className="font-semibold">{deleteUserTarget.displayName}</span> (<span className="font-mono">{deleteUserTarget.email}</span>, role: <span className="capitalize">{deleteUserTarget.role.replace('_', ' ')}</span>). Steward Admin accounts cannot be deleted.
            </p>
            <div>
              <label className="block text-xs font-medium mb-1">
                Type <span className="font-mono font-semibold">DELETE</span> to confirm
              </label>
              <input
                type="text"
                value={deleteUserConfirmText}
                onChange={(e) => setDeleteUserConfirmText(e.target.value)}
                placeholder="DELETE"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setDeleteUserTarget(null);
                  setDeleteUserConfirmText('');
                }}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingUser || deleteUserConfirmText.trim().toUpperCase() !== 'DELETE'}
                onClick={() => void handleConfirmDeleteUserAccount()}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                {deletingUser ? 'Deleting Account...' : 'Delete Account'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
