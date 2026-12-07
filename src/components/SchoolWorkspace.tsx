import React, { useState, useEffect } from 'react';
import { collection, doc, onSnapshot, query, updateDoc, where } from 'firebase/firestore';
import {
  LayoutDashboard,
  Users,
  UserCheck,
  CalendarCheck,
  Clock,
  GraduationCap,
  BookOpen,
  Wallet,
  CreditCard,
  Globe,
  Megaphone,
  BarChart3,
  LifeBuoy,
  Bell,
  UserCog,
  LogOut,
  Moon,
  Sun,
  Menu,
  X,
  KeyRound,
  Settings,
  Trash2,
  AlertTriangle,
  ShieldAlert,
  Download,
  HardDriveDownload,
} from 'lucide-react';
import {
  db,
  auth,
  signOut,
  updatePassword,
  isAuthorizedSuperAdminEmail,
} from '../lib/firebase';
import {
  DEFAULT_PAYMENT_PROVIDER_CONFIG,
  DEFAULT_SUBSCRIPTION_PLANS,
  deleteSchoolAndWorkspace,
  deleteOwnAccount,
  deleteAccountByAdmin,
  downloadSchoolJsonBackup,
} from '../lib/stewardService';
import { getEffectiveFestivalState } from '../lib/festivals';
import type {
  UserProfile,
  School,
  SchoolSubscription,
  SchoolClass,
  Subject,
  Student,
  StaffMember,
  SchoolInvite,
  AttendanceRecord,
  Examination,
  ExamMark,
  Homework,
  AssignmentSubmission,
  TimetableSlot,
  FeeStructure,
  Invoice,
  SchoolPayment,
  SchoolPaymentSettings,
  SubscriptionPlan,
  SubscriptionOrder,
  SubscriptionPayment,
  StewardPaymentProviderConfig,
  SchoolWebsite,
  Notice,
  NotificationItem,
  PlatformNotification,
  SupportTicket,
  SupportMessage,
  FestivalConfig,
} from '../types/steward';
import { ROLE_LABELS } from '../types/steward';
import { StewardMark, StewardLoadingScreen } from './StewardLogo';
import { SchoolOverview } from './school/SchoolOverview';
import { StudentsDirectory } from './school/StudentsDirectory';
import { StaffManagement } from './school/StaffManagement';
import { AttendanceModule } from './school/AttendanceModule';
import { TimetableModule } from './school/TimetableModule';
import { ExamsModule } from './school/ExamsModule';
import { HomeworkModule } from './school/HomeworkModule';
import { FeesModule } from './school/FeesModule';
import { SubscriptionModule } from './school/SubscriptionModule';
import { WebsiteBuilderModule } from './school/WebsiteBuilderModule';
import { SchoolReportsModule } from './school/SchoolReportsModule';
import { NoticesSupportModule } from './school/NoticesSupportModule';
import { PortalInvitesModule, type InvitePrefill } from './school/PortalInvitesModule';

interface SchoolWorkspaceProps {
  currentUser: UserProfile;
  platformNotifications?: PlatformNotification[];
  festivalConfig?: FestivalConfig | null;
  darkMode: boolean;
  onToggleTheme: () => void;
  onPreviewWebsite: (site: SchoolWebsite, notices: Notice[], staff: StaffMember[]) => void;
  onResetWorkspace: () => void;
}

export const SchoolWorkspace: React.FC<SchoolWorkspaceProps> = ({
  currentUser,
  platformNotifications = [],
  festivalConfig,
  darkMode,
  onToggleTheme,
  onPreviewWebsite,
  onResetWorkspace,
}) => {
  const schoolId = currentUser.schoolId || '';
  const role = currentUser.role;

  const [activeTab, setActiveTab] = useState('overview');
  const [invitePrefill, setInvitePrefill] = useState<InvitePrefill | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showNotifs, setShowNotifs] = useState(false);
  const [lastSeenPlatformAt, setLastSeenPlatformAt] = useState<string>(() => {
    try {
      return localStorage.getItem('steward_notif_seen_at') || '';
    } catch {
      return '';
    }
  });

  // Profile / password state
  const [displayNameInput, setDisplayNameInput] = useState(currentUser.displayName);
  const [phoneInput, setPhoneInput] = useState(currentUser.phone || '');
  const [newPassword, setNewPassword] = useState('');
  const [profileMsg, setProfileMsg] = useState('');

  // Settings / Account & School Deletion state
  const [schoolUsers, setSchoolUsers] = useState<UserProfile[]>([]);
  const [deleteAccountConfirm, setDeleteAccountConfirm] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteSchoolConfirm, setDeleteSchoolConfirm] = useState('');
  const [deletingSchool, setDeletingSchool] = useState(false);
  const [dangerError, setDangerError] = useState('');
  const [dangerSuccess, setDangerSuccess] = useState('');
  const [memberToDelete, setMemberToDelete] = useState<UserProfile | null>(null);
  const [deletingMember, setDeletingMember] = useState(false);

  // Tenant-scoped Firestore state
  const [school, setSchool] = useState<School | null>(null);
  const [schoolMissing, setSchoolMissing] = useState(false);
  const [workspaceLoadError, setWorkspaceLoadError] = useState('');
  const [workspaceTimedOut, setWorkspaceTimedOut] = useState(false);
  const [subscription, setSubscription] = useState<SchoolSubscription | null>(null);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [invites, setInvites] = useState<SchoolInvite[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [exams, setExams] = useState<Examination[]>([]);
  const [marks, setMarks] = useState<ExamMark[]>([]);
  const [homework, setHomework] = useState<Homework[]>([]);
  const [submissions, setSubmissions] = useState<AssignmentSubmission[]>([]);
  const [timetables, setTimetables] = useState<TimetableSlot[]>([]);
  const [feeStructures, setFeeStructures] = useState<FeeStructure[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [schoolPayments, setSchoolPayments] = useState<SchoolPayment[]>([]);
  const [paymentSettings, setPaymentSettings] = useState<SchoolPaymentSettings | null>(null);
  const [plans, setPlans] = useState<SubscriptionPlan[]>(DEFAULT_SUBSCRIPTION_PLANS);
  const [subOrders, setSubOrders] = useState<SubscriptionOrder[]>([]);
  const [subPayments, setSubPayments] = useState<SubscriptionPayment[]>([]);
  const [providerConfig, setProviderConfig] = useState<StewardPaymentProviderConfig>(
    DEFAULT_PAYMENT_PROVIDER_CONFIG
  );
  const [website, setWebsite] = useState<SchoolWebsite | null>(null);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [ticketMessages, setTicketMessages] = useState<SupportMessage[]>([]);

  useEffect(() => {
    if (!schoolId) {
      setSchoolMissing(true);
      return;
    }

    setSchoolMissing(false);
    setWorkspaceLoadError('');
    setWorkspaceTimedOut(false);
    const loadTimeout = window.setTimeout(() => {
      setWorkspaceTimedOut(true);
    }, 6000);

    const warnSub = (path: string) => (err: Error) => {
      console.warn(`Workspace listener warning (${path}):`, err.message);
    };

    const qSchool = (col: string) => query(collection(db, col), where('schoolId', '==', schoolId));
    const isStaffRole = ['school_admin', 'principal', 'teacher', 'accountant', 'staff'].includes(role);
    const isManagerRole = ['school_admin', 'principal'].includes(role);
    const emailLower = (currentUser.email || '').trim().toLowerCase();
    const isVerifiedEmail = Boolean(auth.currentUser?.emailVerified);

    const studentsSub = (() => {
      if (isStaffRole) {
        return onSnapshot(
          qSchool('students'),
          (s) => setStudents(s.docs.map((d) => d.data() as Student)),
          warnSub('students')
        );
      }
      if (currentUser.linkedStudentId) {
        return onSnapshot(
          doc(db, 'students', currentUser.linkedStudentId),
          (s) => setStudents(s.exists() ? [s.data() as Student] : []),
          warnSub(`students/${currentUser.linkedStudentId}`)
        );
      }
      if (role === 'parent' && isVerifiedEmail && emailLower) {
        return onSnapshot(
          query(collection(db, 'students'), where('schoolId', '==', schoolId), where('guardianEmail', '==', emailLower)),
          (s) => setStudents(s.docs.map((d) => d.data() as Student)),
          warnSub('students:parent')
        );
      }
      if (role === 'student') {
        return onSnapshot(
          query(collection(db, 'students'), where('schoolId', '==', schoolId), where('userId', '==', currentUser.uid)),
          (s) => setStudents(s.docs.map((d) => d.data() as Student)),
          warnSub('students:self')
        );
      }
      setStudents([]);
      return () => undefined;
    })();

    const invitesSub = isManagerRole
      ? onSnapshot(
          qSchool('schoolInvites'),
          (s) => setInvites(s.docs.map((d) => d.data() as SchoolInvite)),
          warnSub('schoolInvites')
        )
      : (() => {
          setInvites([]);
          return () => undefined;
        })();

    const attendanceSub = (() => {
      if (isStaffRole) {
        return onSnapshot(
          qSchool('attendance'),
          (s) => setAttendance(s.docs.map((d) => d.data() as AttendanceRecord)),
          warnSub('attendance')
        );
      }
      if (currentUser.linkedStudentId) {
        return onSnapshot(
          query(
            collection(db, 'attendance'),
            where('schoolId', '==', schoolId),
            where('targetType', '==', 'student'),
            where('targetId', '==', currentUser.linkedStudentId)
          ),
          (s) => setAttendance(s.docs.map((d) => d.data() as AttendanceRecord)),
          warnSub('attendance:student')
        );
      }
      setAttendance([]);
      return () => undefined;
    })();

    const invoicesSub = (() => {
      if (isStaffRole) {
        return onSnapshot(
          qSchool('invoices'),
          (s) => setInvoices(s.docs.map((d) => d.data() as Invoice)),
          warnSub('invoices')
        );
      }
      if (currentUser.linkedStudentId) {
        return onSnapshot(
          query(
            collection(db, 'invoices'),
            where('schoolId', '==', schoolId),
            where('studentId', '==', currentUser.linkedStudentId)
          ),
          (s) => setInvoices(s.docs.map((d) => d.data() as Invoice)),
          warnSub('invoices:linked')
        );
      }
      if (role === 'parent' && isVerifiedEmail && emailLower) {
        return onSnapshot(
          query(
            collection(db, 'invoices'),
            where('schoolId', '==', schoolId),
            where('guardianEmail', '==', emailLower)
          ),
          (s) => setInvoices(s.docs.map((d) => d.data() as Invoice)),
          warnSub('invoices:guardian')
        );
      }
      setInvoices([]);
      return () => undefined;
    })();

    const schoolPaymentsSub = (() => {
      if (isStaffRole) {
        return onSnapshot(
          qSchool('schoolPayments'),
          (s) => setSchoolPayments(s.docs.map((d) => d.data() as SchoolPayment)),
          warnSub('schoolPayments')
        );
      }
      if (currentUser.linkedStudentId) {
        return onSnapshot(
          query(
            collection(db, 'schoolPayments'),
            where('schoolId', '==', schoolId),
            where('studentId', '==', currentUser.linkedStudentId)
          ),
          (s) => setSchoolPayments(s.docs.map((d) => d.data() as SchoolPayment)),
          warnSub('schoolPayments:linked')
        );
      }
      return onSnapshot(
        query(
          collection(db, 'schoolPayments'),
          where('schoolId', '==', schoolId),
          where('paidByUid', '==', currentUser.uid)
        ),
        (s) => setSchoolPayments(s.docs.map((d) => d.data() as SchoolPayment)),
        warnSub('schoolPayments:self')
      );
    })();

    const unsubs = [
      onSnapshot(
        doc(db, 'schools', schoolId),
        (s) => {
          window.clearTimeout(loadTimeout);
          if (s.exists()) {
            setSchool(s.data() as School);
            setSchoolMissing(false);
            setWorkspaceLoadError('');
          } else {
            setSchool(null);
            setSchoolMissing(true);
          }
        },
        (e) => {
          window.clearTimeout(loadTimeout);
          setWorkspaceLoadError(e.message || 'Could not load school workspace.');
        }
      ),
      onSnapshot(
        doc(db, 'subscriptions', schoolId),
        (s) => {
          if (s.exists()) setSubscription(s.data() as SchoolSubscription);
        },
        warnSub(`subscriptions/${schoolId}`)
      ),
      onSnapshot(
        qSchool('classes'),
        (s) => setClasses(s.docs.map((d) => d.data() as SchoolClass)),
        warnSub('classes')
      ),
      onSnapshot(
        qSchool('subjects'),
        (s) => setSubjects(s.docs.map((d) => d.data() as Subject)),
        warnSub('subjects')
      ),
      studentsSub,
      onSnapshot(
        qSchool('teachers'),
        (s) => setStaff(s.docs.map((d) => d.data() as StaffMember)),
        warnSub('teachers')
      ),
      invitesSub,
      attendanceSub,
      onSnapshot(
        qSchool('examinations'),
        (s) => setExams(s.docs.map((d) => d.data() as Examination)),
        warnSub('examinations')
      ),
      onSnapshot(
        ['school_admin', 'principal', 'teacher'].includes(role)
          ? qSchool('marks')
          : query(
              collection(db, 'marks'),
              where('schoolId', '==', schoolId),
              where('published', '==', true)
            ),
        (s) => setMarks(s.docs.map((d) => d.data() as ExamMark)),
        warnSub('marks')
      ),
      onSnapshot(
        qSchool('homework'),
        (s) => setHomework(s.docs.map((d) => d.data() as Homework)),
        warnSub('homework')
      ),
      onSnapshot(
        ['school_admin', 'principal', 'teacher'].includes(role)
          ? qSchool('assignments')
          : query(
              collection(db, 'assignments'),
              where('schoolId', '==', schoolId),
              where('studentUid', '==', currentUser.uid)
            ),
        (s) => setSubmissions(s.docs.map((d) => d.data() as AssignmentSubmission)),
        warnSub('assignments')
      ),
      onSnapshot(
        qSchool('timetables'),
        (s) => setTimetables(s.docs.map((d) => d.data() as TimetableSlot)),
        warnSub('timetables')
      ),
      onSnapshot(
        qSchool('feeStructures'),
        (s) => setFeeStructures(s.docs.map((d) => d.data() as FeeStructure)),
        warnSub('feeStructures')
      ),
      invoicesSub,
      schoolPaymentsSub,
      onSnapshot(
        doc(db, 'schoolPaymentSettings', schoolId),
        (s) => {
          if (s.exists()) setPaymentSettings(s.data() as SchoolPaymentSettings);
        },
        warnSub(`schoolPaymentSettings/${schoolId}`)
      ),
      onSnapshot(
        collection(db, 'subscriptionPlans'),
        (s) => {
          if (!s.empty) {
            const order: Record<string, number> = { basic: 1, professional: 2, enterprise: 3 };
            setPlans(
              s.docs
                .map((d) => d.data() as SubscriptionPlan)
                .sort((a, b) => (order[a.code] || 9) - (order[b.code] || 9))
            );
          }
        },
        warnSub('subscriptionPlans')
      ),
      onSnapshot(
        qSchool('subscriptionOrders'),
        (s) => setSubOrders(s.docs.map((d) => d.data() as SubscriptionOrder)),
        warnSub('subscriptionOrders')
      ),
      onSnapshot(
        qSchool('subscriptionPayments'),
        (s) => setSubPayments(s.docs.map((d) => d.data() as SubscriptionPayment)),
        warnSub('subscriptionPayments')
      ),
      onSnapshot(
        doc(db, 'paymentProviders', 'stewardConfig'),
        (s) => {
          if (s.exists()) setProviderConfig(s.data() as StewardPaymentProviderConfig);
        },
        warnSub('paymentProviders/stewardConfig')
      ),
      onSnapshot(
        doc(db, 'websites', schoolId),
        (s) => {
          setWebsite(s.exists() ? (s.data() as SchoolWebsite) : null);
        },
        warnSub(`websites/${schoolId}`)
      ),
      onSnapshot(
        qSchool('notices'),
        (s) =>
          setNotices(
            s.docs
              .map((d) => d.data() as Notice)
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          ),
        warnSub('notices')
      ),
      onSnapshot(
        query(collection(db, 'notifications'), where('recipientUid', '==', currentUser.uid)),
        (s) =>
          setNotifications(
            s.docs
              .map((d) => d.data() as NotificationItem)
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          ),
        warnSub('notifications')
      ),
      ...(isManagerRole
        ? [
            onSnapshot(
              qSchool('supportTickets'),
              (s) =>
                setTickets(
                  s.docs
                    .map((d) => d.data() as SupportTicket)
                    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
                ),
              warnSub('supportTickets')
            ),
            onSnapshot(
              qSchool('supportMessages'),
              (s) => setTicketMessages(s.docs.map((d) => d.data() as SupportMessage)),
              warnSub('supportMessages')
            ),
          ]
        : []),
      ...(role === 'school_admin'
        ? [
            onSnapshot(
              qSchool('users'),
              (s) => setSchoolUsers(s.docs.map((d) => d.data() as UserProfile)),
              warnSub('users')
            ),
          ]
        : []),
    ];

    return () => {
      window.clearTimeout(loadTimeout);
      unsubs.forEach((u) => u());
    };
  }, [schoolId, role, currentUser.uid, currentUser.linkedStudentId, currentUser.email]);

  if (!school) {
    if (schoolMissing || workspaceLoadError || workspaceTimedOut) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F4F7FB] dark:bg-[#071120] p-6">
          <div className="max-w-md w-full bg-white dark:bg-[#0E1A2F] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 text-center shadow-sm">
            <div className="w-10 h-10 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-600 mx-auto flex items-center justify-center">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {schoolMissing ? 'School Workspace Unavailable' : 'Workspace Loading Delayed'}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {schoolMissing
                ? 'This school workspace no longer exists or may have been removed by an administrator.'
                : workspaceLoadError || 'Could not connect to your school workspace in time. Please check your connection or return home.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={onResetWorkspace}
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
              >
                Return to Home
              </button>
              <button
                type="button"
                onClick={() => void signOut(auth)}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <StewardLoadingScreen
        message="Loading school workspace..."
        fallbackLabel="Return to Home"
        onFallbackAction={onResetWorkspace}
      />
    );
  }

  const isManager = ['school_admin', 'principal'].includes(role);
  const canSeeTab: Record<string, boolean> = {
    overview: true,
    students: ['school_admin', 'principal', 'teacher', 'staff'].includes(role),
    staff: ['school_admin', 'principal', 'staff'].includes(role),
    invites: ['school_admin', 'principal'].includes(role),
    attendance: ['school_admin', 'principal', 'teacher', 'student', 'parent', 'staff'].includes(role),
    timetable: true,
    exams: ['school_admin', 'principal', 'teacher', 'student', 'parent'].includes(role),
    homework: ['school_admin', 'principal', 'teacher', 'student', 'parent'].includes(role),
    fees: ['school_admin', 'principal', 'accountant', 'student', 'parent'].includes(role),
    subscription: ['school_admin', 'principal'].includes(role),
    website: ['school_admin', 'principal'].includes(role),
    school_site: !isManager,
    notices: true,
    reports: ['school_admin', 'principal', 'accountant', 'teacher'].includes(role),
    support: ['school_admin', 'principal'].includes(role),
    settings: true,
  };

  const navLinks: { id: string; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'students', label: 'Students & Classes', icon: <Users className="w-4 h-4" /> },
    { id: 'staff', label: 'Teachers & Staff', icon: <UserCheck className="w-4 h-4" /> },
    { id: 'invites', label: 'Invitation Keys', icon: <KeyRound className="w-4 h-4" /> },
    { id: 'attendance', label: 'Attendance', icon: <CalendarCheck className="w-4 h-4" /> },
    { id: 'timetable', label: 'Timetable', icon: <Clock className="w-4 h-4" /> },
    { id: 'exams', label: 'Exams & Results', icon: <GraduationCap className="w-4 h-4" /> },
    { id: 'homework', label: 'Homework', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'fees', label: 'School Fees', icon: <Wallet className="w-4 h-4" /> },
    { id: 'notices', label: 'Notices', icon: <Megaphone className="w-4 h-4" /> },
    { id: 'reports', label: 'Reports', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'website', label: 'Website Builder', icon: <Globe className="w-4 h-4" /> },
    { id: 'school_site', label: 'School Website', icon: <Globe className="w-4 h-4" /> },
    { id: 'subscription', label: 'Subscription', icon: <CreditCard className="w-4 h-4" /> },
    { id: 'support', label: 'Support', icon: <LifeBuoy className="w-4 h-4" /> },
    { id: 'settings', label: 'Settings', icon: <Settings className="w-4 h-4" /> },
  ].filter((item) => canSeeTab[item.id]);

  const canDeleteSchool =
    (role as string) !== 'super_admin' &&
    (role === 'school_admin' || currentUser.uid === school.ownerUid);
  const canDeleteOwnAccount =
    (role as string) !== 'super_admin' && !isAuthorizedSuperAdminEmail(currentUser.email);
  const isPrimarySchoolOwner = currentUser.uid === school.ownerUid && role === 'school_admin';

  const festival = getEffectiveFestivalState(festivalConfig);
  const unreadPlatformNotifs = platformNotifications.filter(
    (n) => !lastSeenPlatformAt || n.createdAt > lastSeenPlatformAt
  ).length;
  const unreadNotifs = notifications.filter((n) => !n.read).length + unreadPlatformNotifs;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg('');
    try {
      await updateDoc(doc(db, 'users', currentUser.uid), {
        displayName: displayNameInput.trim(),
        phone: phoneInput.trim(),
        updatedAt: new Date().toISOString(),
      });
      if (newPassword.trim().length >= 6 && auth.currentUser) {
        await updatePassword(auth.currentUser, newPassword.trim());
      }
      setNewPassword('');
      setProfileMsg('Profile updated.');
    } catch (err) {
      setProfileMsg(err instanceof Error ? err.message : 'Could not update profile.');
    }
  };

  const handleDeleteOwnAccount = async () => {
    setDangerError('');
    setDangerSuccess('');
    if (!canDeleteOwnAccount) {
      setDangerError('Steward Admin accounts cannot be deleted.');
      return;
    }
    if (deleteAccountConfirm.trim().toUpperCase() !== 'DELETE') {
      setDangerError('Type DELETE to confirm permanent account deletion.');
      return;
    }
    setDeletingAccount(true);
    try {
      await deleteOwnAccount({ profile: currentUser });
      onResetWorkspace();
    } catch (err) {
      setDangerError(err instanceof Error ? err.message : 'Could not delete your account.');
    } finally {
      setDeletingAccount(false);
    }
  };

  const handleDeleteSchool = async () => {
    setDangerError('');
    setDangerSuccess('');
    if (!canDeleteSchool) {
      setDangerError('Only School Administrators can delete this school.');
      return;
    }
    if (deleteSchoolConfirm.trim() !== school.name.trim()) {
      setDangerError(`Type "${school.name}" exactly to confirm permanent school deletion.`);
      return;
    }
    setDeletingSchool(true);
    try {
      await deleteSchoolAndWorkspace({
        school,
        actorUid: currentUser.uid,
        actorEmail: currentUser.email,
        actorRole: currentUser.role,
        removeActorProfile: true,
      });
      onResetWorkspace();
    } catch (err) {
      setDangerError(err instanceof Error ? err.message : 'Could not delete the school workspace.');
    } finally {
      setDeletingSchool(false);
    }
  };

  const handleDeleteMemberAccount = async (target: UserProfile) => {
    setDangerError('');
    setDangerSuccess('');
    setDeletingMember(true);
    try {
      await deleteAccountByAdmin({
        targetUser: target,
        actorUid: currentUser.uid,
        actorEmail: currentUser.email,
        actorRole: currentUser.role,
      });
      setMemberToDelete(null);
      setDangerSuccess(`Deleted account for ${target.displayName} (${target.email}).`);
    } catch (err) {
      setDangerError(err instanceof Error ? err.message : 'Could not delete member account.');
    } finally {
      setDeletingMember(false);
    }
  };

  return (
    <div className={`min-h-screen ${festival.theme.pageCanvasClass} text-slate-900 dark:text-slate-100 flex`}>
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
            <div className="flex items-center gap-2.5 min-w-0">
              <StewardMark size={28} />
              <div className="min-w-0">
                <p className="font-bold text-sm truncate font-display text-slate-900 dark:text-white">
                  {school.name}
                </p>
                <p className="text-[11px] text-cyan-700 dark:text-cyan-400 font-medium truncate">
                  {ROLE_LABELS[role]}
                </p>
              </div>
            </div>
            <button type="button" onClick={() => setMobileMenuOpen(false)} className="lg:hidden">
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="space-y-1">
            {navLinks.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'school_site' && website) {
                    onPreviewWebsite(website, notices, staff);
                    setMobileMenuOpen(false);
                    return;
                  }
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                  activeTab === item.id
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

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-2 text-xs">
          <button
            type="button"
            onClick={() => setShowProfileModal(true)}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-slate-100 text-slate-700 dark:hover:bg-slate-800 dark:text-slate-200 transition-colors"
          >
            <UserCog className="w-3.5 h-3.5" />
            <span className="truncate">{currentUser.displayName}</span>
          </button>
          <button
            type="button"
            onClick={() => void signOut(auth)}
            className="w-full flex items-center justify-center gap-2 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 font-semibold transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {festival.active && festival.theme.garlandBarClass && (
          <div className={`h-1 w-full ${festival.theme.garlandBarClass}`} aria-hidden="true" />
        )}
        <header className="sticky top-0 z-20 bg-white/95 dark:bg-[#0B172A]/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800 px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 rounded-lg border border-slate-300 dark:border-slate-700"
            >
              <Menu className="w-4 h-4" />
            </button>
            <span className="text-sm font-semibold truncate">
              {school.name} / {navLinks.find((n) => n.id === activeTab)?.label || 'Workspace'}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0 relative">
            <button
              type="button"
              onClick={() => {
                const next = !showNotifs;
                setShowNotifs(next);
                if (next && platformNotifications.length > 0) {
                  const latest = platformNotifications[0].createdAt;
                  setLastSeenPlatformAt(latest);
                  try {
                    localStorage.setItem('steward_notif_seen_at', latest);
                  } catch {
                    // Ignore storage failures
                  }
                }
              }}
              aria-label="Notifications"
              className="relative p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-transparent hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifs > 0 && (
                <span className="absolute -top-1 -right-1 px-1.5 py-0.5 text-[10px] font-bold bg-cyan-600 text-white rounded-full">
                  {unreadNotifs}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle theme"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-transparent hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {showNotifs && (
              <div className="fixed sm:absolute right-4 sm:right-0 top-16 sm:top-12 w-[calc(100vw-2rem)] sm:w-96 bg-white dark:bg-[#0E1A2F] border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg p-4 space-y-3 z-50">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">Notifications</span>
                  <button type="button" onClick={() => setShowNotifs(false)}>
                    <X className="w-4 h-4 text-slate-400" />
                  </button>
                </div>
                <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                  {platformNotifications.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-semibold text-cyan-700 dark:text-cyan-400">
                        Steward Admin Messages
                      </p>
                      {platformNotifications.slice(0, 8).map((pn) => (
                        <div
                          key={pn.id}
                          className="p-2.5 rounded-lg border border-cyan-200/70 dark:border-cyan-900/60 bg-cyan-50/50 dark:bg-slate-900 text-xs space-y-0.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-semibold text-slate-900 dark:text-white">{pn.title}</p>
                            <span className="text-[10px] uppercase font-semibold text-cyan-700 dark:text-cyan-400">
                              {pn.category}
                            </span>
                          </div>
                          <p className="text-slate-600 dark:text-slate-300 whitespace-pre-line">
                            {pn.message}
                          </p>
                          <p className="text-[10px] text-slate-400">
                            {pn.senderName} · {new Date(pn.createdAt).toLocaleString()}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="space-y-1.5">
                    {platformNotifications.length > 0 && (
                      <p className="text-[11px] font-semibold text-slate-500">
                        School Notifications
                      </p>
                    )}
                    {notifications.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        {platformNotifications.length === 0
                          ? 'No notifications recorded yet.'
                          : 'No school-specific notifications yet.'}
                      </p>
                    ) : (
                      notifications.slice(0, 10).map((n) => (
                        <div
                          key={n.id}
                          onClick={async () => {
                            if (!n.read) {
                              await updateDoc(doc(db, 'notifications', n.id), { read: true });
                            }
                          }}
                          className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900 text-xs cursor-pointer"
                        >
                          <p className="font-semibold">{n.title}</p>
                          <p className="text-slate-600 dark:text-slate-300 mt-0.5">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </header>

        <main className="p-6 max-w-7xl w-full mx-auto space-y-5">
          {school.status !== 'active' && (
            <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300">
              School Workspace &amp; Website Status:{' '}
              <span className="font-semibold capitalize">{school.status}</span>.{' '}
              {school.status === 'suspended'
                ? 'This school and its public website are currently suspended. Contact Steward Administration to reactivate.'
                : 'Please await Platform Super Admin activation or review your account status.'}
            </div>
          )}

          {activeTab === 'overview' && (
            <SchoolOverview
              school={school}
              subscription={subscription}
              role={role}
              students={students}
              staff={staff}
              attendance={attendance}
              invoices={invoices}
              exams={exams}
              notices={notices}
              homework={homework}
              invites={invites}
              website={website}
              onOpenWebsite={
                website
                  ? () =>
                      onPreviewWebsite(
                        school.status !== 'active'
                          ? { ...website, published: false, suspended: true }
                          : website,
                        notices,
                        staff
                      )
                  : undefined
              }
              onNavigate={setActiveTab}
            />
          )}
          {activeTab === 'students' && (
            <StudentsDirectory
              schoolId={schoolId}
              schoolName={school.name}
              currentUser={currentUser}
              subscription={subscription}
              students={students}
              classes={classes}
              subjects={subjects}
              invites={invites}
              canManage={isManager}
              onQuickInvite={(prefill) => {
                setInvitePrefill({ ...prefill, nonce: Date.now() });
                setActiveTab('invites');
              }}
            />
          )}
          {activeTab === 'staff' && (
            <StaffManagement
              schoolId={schoolId}
              schoolName={school.name}
              subscription={subscription}
              staff={staff}
              canManage={isManager}
              onIssueInvite={(member) => {
                setInvitePrefill({
                  fullName: member.fullName,
                  email: member.email,
                  role: member.staffType,
                  nonce: Date.now(),
                });
                setActiveTab('invites');
              }}
            />
          )}
          {activeTab === 'invites' && isManager && (
            <PortalInvitesModule
              schoolId={schoolId}
              schoolName={school.name}
              currentUser={currentUser}
              invites={invites}
              students={students}
              canManage={isManager}
              prefill={invitePrefill}
            />
          )}
          {activeTab === 'attendance' && (
            <AttendanceModule
              schoolId={schoolId}
              schoolName={school.name}
              currentUser={currentUser}
              students={students}
              staff={staff}
              classes={classes}
              attendance={attendance}
              canMark={['school_admin', 'principal', 'teacher'].includes(role)}
            />
          )}
          {activeTab === 'timetable' && (
            <TimetableModule
              schoolId={schoolId}
              classes={classes}
              staff={staff}
              timetables={timetables}
              canManage={isManager}
            />
          )}
          {activeTab === 'exams' && (
            <ExamsModule
              school={school}
              subscription={subscription}
              currentUser={currentUser}
              role={role}
              classes={classes}
              students={students}
              exams={exams}
              marks={marks}
            />
          )}
          {activeTab === 'homework' && (
            <HomeworkModule
              schoolId={schoolId}
              currentUser={currentUser}
              role={role}
              classes={classes}
              homework={homework}
              submissions={submissions}
            />
          )}
          {activeTab === 'fees' && (
            <FeesModule
              schoolId={schoolId}
              schoolName={school.name}
              subscription={subscription}
              currentUser={currentUser}
              role={role}
              classes={classes}
              students={students}
              feeStructures={feeStructures}
              invoices={invoices}
              schoolPayments={schoolPayments}
              paymentSettings={paymentSettings}
            />
          )}
          {activeTab === 'subscription' && isManager && (
            <SubscriptionModule
              school={school}
              currentUser={currentUser}
              subscription={subscription}
              plans={plans}
              orders={subOrders}
              payments={subPayments}
              providerConfig={providerConfig}
              festivalConfig={festivalConfig}
            />
          )}
          {activeTab === 'website' && isManager && (
            <WebsiteBuilderModule
              school={school}
              subscription={subscription}
              website={website}
              onPreviewWebsite={(site) => onPreviewWebsite(site, notices, staff)}
              onUpgradePlan={() => setActiveTab('subscription')}
            />
          )}
          {activeTab === 'school_site' && (
            <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] space-y-3">
              <h2 className="text-lg font-bold">{school.name} Website</h2>
              <p className="text-sm text-slate-500">
                {website
                  ? 'Click below to open and watch your school website.'
                  : 'Your school website has not been initialized by your School Administrator yet.'}
              </p>
              {website && (
                <button
                  type="button"
                  onClick={() => onPreviewWebsite(website, notices, staff)}
                  className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold"
                >
                  Open School Website
                </button>
              )}
            </div>
          )}
          {activeTab === 'reports' && (
            <SchoolReportsModule
              school={school}
              classes={classes}
              students={students}
              staff={staff}
              attendance={attendance}
              marks={marks}
              invoices={invoices}
              onExportJsonBackup={
                isManager
                  ? () =>
                      downloadSchoolJsonBackup({
                        school,
                        subscription,
                        website,
                        classes,
                        subjects,
                        students,
                        staff,
                        attendance,
                        examinations: exams,
                        marks,
                        feeStructures,
                        invoices,
                        schoolPayments,
                        notices,
                      })
                  : undefined
              }
            />
          )}
          {(activeTab === 'notices' || activeTab === 'support') && (
            <NoticesSupportModule
              mode={activeTab === 'notices' ? 'notices' : 'support'}
              schoolId={schoolId}
              schoolName={school.name}
              currentUser={currentUser}
              role={role}
              notices={notices}
              tickets={tickets}
              messages={ticketMessages}
            />
          )}
          {activeTab === 'settings' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-xl font-bold font-display">Account &amp; Workspace Settings</h1>
                <p className="text-xs text-slate-500 mt-1">
                  Manage your Steward profile, password, school user accounts, and workspace deletion controls.
                </p>
              </div>

              {dangerError && (
                <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{dangerError}</span>
                </div>
              )}
              {dangerSuccess && (
                <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300">
                  {dangerSuccess}
                </div>
              )}

              {/* Profile & Password Card */}
              <form
                onSubmit={handleSaveProfile}
                className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] space-y-4 max-w-2xl"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-semibold text-sm">Profile &amp; Password</h2>
                    <p className="text-xs text-slate-500">
                      Signed in as <span className="font-mono">{currentUser.email}</span> ({ROLE_LABELS[role]})
                    </p>
                  </div>
                </div>
                {profileMsg && <p className="text-xs text-emerald-600 font-medium">{profileMsg}</p>}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium mb-1">Display Name</label>
                    <input
                      type="text"
                      required
                      value={displayNameInput}
                      onChange={(e) => setDisplayNameInput(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Phone Number</label>
                    <input
                      type="text"
                      value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Change Password (optional, Email accounts)
                  </label>
                  <input
                    type="password"
                    minLength={6}
                    placeholder="Leave blank to keep unchanged"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                >
                  Save Profile Settings
                </button>
              </form>

              {/* School Members Account Removal (School Admin only) */}
              {role === 'school_admin' && (
                <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] space-y-4">
                  <div>
                    <h2 className="font-semibold text-sm">School Accounts Management</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Remove staff, teacher, student, or parent accounts from {school.name}. Steward Admin accounts remain protected and cannot be deleted.
                    </p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                        <tr>
                          <th className="py-2 pr-4 font-semibold">User</th>
                          <th className="py-2 pr-4 font-semibold">Role</th>
                          <th className="py-2 pr-4 font-semibold">Status</th>
                          <th className="py-2 text-right font-semibold">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                        {schoolUsers.map((member) => {
                          const isStewardAdmin =
                            (member.role as string) === 'super_admin' ||
                            isAuthorizedSuperAdminEmail(member.email);
                          const isSelf = member.uid === currentUser.uid;
                          return (
                            <tr key={member.uid}>
                              <td className="py-2.5 pr-4">
                                <div className="font-semibold">{member.displayName}</div>
                                <div className="text-slate-500 font-mono">{member.email}</div>
                              </td>
                              <td className="py-2.5 pr-4 capitalize">{member.role.replace('_', ' ')}</td>
                              <td className="py-2.5 pr-4 capitalize">{member.status}</td>
                              <td className="py-2.5 text-right">
                                {isStewardAdmin ? (
                                  <span className="inline-flex items-center gap-1 text-slate-400 font-medium">
                                    <ShieldAlert className="w-3.5 h-3.5" />
                                    Steward Admin (Protected)
                                  </span>
                                ) : isSelf ? (
                                  <span className="text-slate-400">Current Account</span>
                                ) : memberToDelete?.uid === member.uid ? (
                                  <div className="inline-flex items-center gap-2">
                                    <button
                                      type="button"
                                      disabled={deletingMember}
                                      onClick={() => void handleDeleteMemberAccount(member)}
                                      className="px-2.5 py-1 rounded bg-rose-600 text-white font-semibold disabled:opacity-50"
                                    >
                                      {deletingMember ? 'Deleting...' : 'Confirm Delete'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setMemberToDelete(null)}
                                      className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setMemberToDelete(member)}
                                    className="inline-flex items-center gap-1 text-rose-600 hover:underline font-semibold"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    Delete Account
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                        {schoolUsers.length === 0 && (
                          <tr>
                            <td colSpan={4} className="py-4 text-center text-slate-500">
                              No user accounts found for this school.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Delete Own Account */}
              <div className="p-6 rounded-xl border border-rose-200 dark:border-rose-900/70 bg-rose-50/50 dark:bg-rose-950/20 space-y-3 max-w-2xl">
                <div className="flex items-center gap-2 text-rose-700 dark:text-rose-300">
                  <Trash2 className="w-4 h-4" />
                  <h2 className="font-semibold text-sm">Delete Account</h2>
                </div>
                {!canDeleteOwnAccount ? (
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Steward Admin accounts are permanently protected and cannot be deleted.
                  </p>
                ) : isPrimarySchoolOwner ? (
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    You are the primary owner of <span className="font-semibold">{school.name}</span>. Use the <span className="font-semibold">Delete School</span> control below to delete your school and remove your school administrator workspace together.
                  </p>
                ) : (
                  <>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Permanently delete your Steward account (<span className="font-mono">{currentUser.email}</span>). Steward Admin accounts cannot be deleted through this setting.
                    </p>
                    <div className="flex flex-col sm:flex-row gap-3 pt-1">
                      <input
                        type="text"
                        placeholder="Type DELETE to confirm"
                        value={deleteAccountConfirm}
                        onChange={(e) => setDeleteAccountConfirm(e.target.value)}
                        className="px-3 py-2 text-xs rounded-lg border border-rose-300 dark:border-rose-800 bg-white dark:bg-slate-900 sm:w-56"
                      />
                      <button
                        type="button"
                        disabled={deletingAccount || deleteAccountConfirm.trim().toUpperCase() !== 'DELETE'}
                        onClick={() => void handleDeleteOwnAccount()}
                        className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-50"
                      >
                        {deletingAccount ? 'Deleting Account...' : 'Delete My Account'}
                      </button>
                    </div>
                  </>
                )}
              </div>

              {/* Database Backup, Recovery & Retention Policy */}
              {isManager && (
                <div className="p-6 rounded-xl border border-cyan-200 dark:border-cyan-900/60 bg-white dark:bg-[#0E1A2F] space-y-3 max-w-2xl">
                  <div className="flex items-center gap-2 text-cyan-700 dark:text-cyan-400">
                    <HardDriveDownload className="w-4 h-4" />
                    <h2 className="font-semibold text-sm">Database Backup, Recovery &amp; Retention</h2>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Download a complete portable JSON snapshot of <span className="font-semibold">{school.name}</span> including classes, subjects, student profiles, staff directory, attendance, exams, marks, fee ledgers, notices, and school website configuration. Keep offline backups prior to academic promotion or workspace changes.
                  </p>
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400 space-y-1">
                    <p>
                      <strong className="text-slate-800 dark:text-slate-200">Retention &amp; Recovery:</strong> Operational workspace records stay stored while active. Approved subscription transaction IDs and security audit trails are retained to preserve billing integrity. For urgent recovery assistance, email <span className="font-mono">visionlance16@gmail.com</span>.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        downloadSchoolJsonBackup({
                          school,
                          subscription,
                          website,
                          classes,
                          subjects,
                          students,
                          staff,
                          attendance,
                          examinations: exams,
                          marks,
                          feeStructures,
                          invoices,
                          schoolPayments,
                          notices,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download Full School Backup (JSON)
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('reports')}
                      className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      Open CSV Reports
                    </button>
                  </div>
                </div>
              )}

              {/* Delete School (School Admin / Owner only) */}
              {canDeleteSchool && (
                <div className="p-6 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 space-y-3 max-w-2xl">
                  <div className="flex items-center gap-2 text-rose-800 dark:text-rose-300">
                    <AlertTriangle className="w-4 h-4" />
                    <h2 className="font-semibold text-sm">Delete School Workspace</h2>
                  </div>
                  <p className="text-xs text-rose-800/90 dark:text-rose-200/90 leading-relaxed">
                    Permanently delete <span className="font-semibold">{school.name}</span> along with its classes, students, staff, attendance records, exams, marks, fee invoices, website, and school user access. Download your Full School Backup above first—this action cannot be undone.
                  </p>
                  <div className="flex flex-col sm:flex-row gap-3 pt-1">
                    <input
                      type="text"
                      placeholder={`Type "${school.name}" to confirm`}
                      value={deleteSchoolConfirm}
                      onChange={(e) => setDeleteSchoolConfirm(e.target.value)}
                      className="px-3 py-2 text-xs rounded-lg border border-rose-300 dark:border-rose-800 bg-white dark:bg-slate-900 flex-1"
                    />
                    <button
                      type="button"
                      disabled={deletingSchool || deleteSchoolConfirm.trim() !== school.name.trim()}
                      onClick={() => void handleDeleteSchool()}
                      className="px-4 py-2 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold disabled:opacity-50"
                    >
                      {deletingSchool ? 'Deleting School...' : 'Permanently Delete School'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Profile & Password Modal */}
      {showProfileModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white dark:bg-[#0E1A2F] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Account Profile & Security</h2>
              <button type="button" onClick={() => setShowProfileModal(false)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            {profileMsg && <p className="text-xs text-emerald-600">{profileMsg}</p>}
            <form onSubmit={handleSaveProfile} className="space-y-3">
              <div>
                <label className="block text-xs font-medium mb-1">Display Name</label>
                <input
                  type="text"
                  required
                  value={displayNameInput}
                  onChange={(e) => setDisplayNameInput(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Phone Number</label>
                <input
                  type="text"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Change Password (optional, Email accounts)
                </label>
                <input
                  type="password"
                  minLength={6}
                  placeholder="Leave blank to keep unchanged"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-blue-600 text-white text-xs font-semibold"
              >
                Save Account Settings
              </button>
            </form>
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
              <span className="text-slate-500">Account or School Deletion</span>
              <button
                type="button"
                onClick={() => {
                  setShowProfileModal(false);
                  setActiveTab('settings');
                }}
                className="font-semibold text-rose-600 hover:underline"
              >
                Open Settings &amp; Danger Zone
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
