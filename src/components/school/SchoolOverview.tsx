import React from 'react';
import { Users, UserCheck, Wallet, Calendar, AlertTriangle, ArrowRight, Globe, KeyRound } from 'lucide-react';
import type {
  School,
  SchoolSubscription,
  Student,
  StaffMember,
  AttendanceRecord,
  Invoice,
  Examination,
  Notice,
  Homework,
  SchoolWebsite,
  SchoolInvite,
  UserRole,
} from '../../types/steward';

interface SchoolOverviewProps {
  school: School;
  subscription: SchoolSubscription | null;
  role: UserRole;
  students: Student[];
  staff: StaffMember[];
  attendance: AttendanceRecord[];
  invoices: Invoice[];
  exams: Examination[];
  notices: Notice[];
  homework: Homework[];
  invites?: SchoolInvite[];
  website?: SchoolWebsite | null;
  onOpenWebsite?: () => void;
  onNavigate: (tab: string) => void;
}

export const SchoolOverview: React.FC<SchoolOverviewProps> = ({
  school,
  subscription,
  role,
  students,
  staff,
  attendance,
  invoices,
  exams,
  notices,
  homework,
  invites = [],
  website,
  onOpenWebsite,
  onNavigate,
}) => {
  const today = new Date().toISOString().slice(0, 10);
  const activeStudents = students.filter((s) => s.status === 'active');
  const activeTeachers = staff.filter((s) => s.staffType === 'teacher' && s.status === 'active');
  const otherStaff = staff.filter((s) => s.staffType !== 'teacher' && s.status === 'active');

  const todayStudentAttendance = attendance.filter(
    (a) => a.date === today && a.targetType === 'student'
  );
  const presentToday = todayStudentAttendance.filter((a) => a.status === 'present').length;
  const absentToday = todayStudentAttendance.filter((a) => a.status === 'absent').length;
  const lateToday = todayStudentAttendance.filter((a) => a.status === 'late').length;
  const attendancePct =
    todayStudentAttendance.length > 0
      ? Math.round(((presentToday + lateToday) / todayStudentAttendance.length) * 100)
      : 0;

  const totalInvoiced = invoices.reduce((acc, inv) => acc + inv.totalAmount, 0);
  const totalCollected = invoices.reduce((acc, inv) => acc + inv.paidAmount, 0);
  const totalPending = Math.max(0, totalInvoiced - totalCollected);
  const collectionRate = totalInvoiced > 0 ? Math.round((totalCollected / totalInvoiced) * 100) : 0;

  const upcomingExams = exams.filter((e) => e.status !== 'completed' || e.endDate >= today);

  const isExpired =
    subscription &&
    (subscription.status === 'expired' ||
      subscription.status === 'suspended' ||
      new Date(subscription.expiresAt).getTime() < Date.now());

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{school.name} Overview</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {school.city ? `${school.city}, ${school.country || 'Nepal'} · ` : ''}
            Today: <span className="font-mono">{today}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {onOpenWebsite && (
            <button
              type="button"
              onClick={onOpenWebsite}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E1A2F] text-xs font-semibold hover:border-cyan-500"
            >
              <Globe className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
              Watch School Website
            </button>
          )}
          {subscription && (
            <div className="text-xs text-slate-600 dark:text-slate-300 font-mono">
              Plan: {subscription.planName} · Status: {subscription.status} · Expires:{' '}
              {subscription.expiresAt.slice(0, 10)}
            </div>
          )}
        </div>
      </div>

      {(role === 'parent' || role === 'student') && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-5 rounded-xl border border-cyan-500/40 bg-white dark:bg-[#0E1A2F] flex items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-cyan-700 dark:text-cyan-400">
                School Fee Portal
              </p>
              <h2 className="text-base font-bold">Pay Tuition &amp; School Fee Invoices</h2>
              <p className="text-xs text-slate-500">
                Review open school invoices, pay directly to {school.name}, and print signed receipts.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('fees')}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              Pay School Fees
            </button>
          </div>

          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] flex items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-500">Official School Portal</p>
              <h2 className="text-base font-bold">{school.name} Website</h2>
              <p className="text-xs text-slate-500">
                {website?.tagline || 'Watch school gallery, faculty profiles, admissions & published notices.'}
              </p>
            </div>
            <button
              type="button"
              disabled={!onOpenWebsite}
              onClick={onOpenWebsite}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 dark:bg-cyan-600 dark:hover:bg-cyan-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              Watch Website
            </button>
          </div>
        </div>
      )}

      {isExpired && (
        <div className="p-4 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                School Subscription Renewal Required
              </p>
              <p className="text-xs text-amber-800 dark:text-amber-300 mt-0.5">
                Your school data is safely preserved. Renew your Steward plan to keep paid modules unlocked.
              </p>
            </div>
          </div>
          {['school_admin', 'principal'].includes(role) && (
            <button
              type="button"
              onClick={() => onNavigate('subscription')}
              className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold whitespace-nowrap"
            >
              Renew Subscription
            </button>
          )}
        </div>
      )}

      {['school_admin', 'principal'].includes(role) && (
        <div className="p-5 rounded-xl border border-blue-200/90 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] shadow-xs flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-cyan-400 shrink-0">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Parent, Student &amp; Staff Invitation Keys
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Generate and copy official invitation keys (<span className="font-mono">inv_...</span>) so parents, students, teachers, and staff can join {school.name}.
                {invites.length > 0 && (
                  <span className="ml-1.5 font-mono font-semibold text-blue-700 dark:text-cyan-400">
                    ({invites.filter((i) => i.status === 'pending').length} pending · {invites.filter((i) => i.status === 'claimed').length} claimed)
                  </span>
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('invites')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
          >
            <KeyRound className="w-3.5 h-3.5" />
            Create / View Invitation Keys
          </button>
        </div>
      )}

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Total Students</span>
            <Users className="w-4 h-4 text-blue-600 dark:text-cyan-400" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums mt-2">{activeStudents.length}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {students.length} total records enrolled
          </p>
        </div>

        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F]">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Teachers & Staff</span>
            <UserCheck className="w-4 h-4 text-blue-600 dark:text-cyan-400" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums mt-2">
            {activeTeachers.length + otherStaff.length}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {activeTeachers.length} teachers · {otherStaff.length} staff
          </p>
        </div>

        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F]">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Today&apos;s Attendance</span>
            <Calendar className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums mt-2">{attendancePct}%</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {presentToday} present · {absentToday} absent · {lateToday} late
          </p>
        </div>

        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F]">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Pending School Fees</span>
            <Wallet className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums mt-2">
            NPR {totalPending.toLocaleString()}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            NPR {totalCollected.toLocaleString()} collected ({collectionRate}%)
          </p>
        </div>
      </div>

      {/* Analytics + Calendar & Notices */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Collection & Attendance Summary Chart */}
        <div className="lg:col-span-7 p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-base">Fee Collection & Attendance Overview</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Real-time totals from school invoices and daily attendance logs
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-xs font-semibold text-blue-600 dark:text-cyan-400 inline-flex items-center gap-1 hover:underline"
            >
              Open Reports
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-4 pt-2">
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="font-medium">Fee Collection Progress</span>
                <span className="font-mono tabular-nums">
                  NPR {totalCollected.toLocaleString()} / NPR {totalInvoiced.toLocaleString()}
                </span>
              </div>
              <div className="h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-cyan-600 rounded-full transition-all"
                  style={{ width: `${Math.min(100, collectionRate)}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="font-medium">Today&apos;s Student Attendance Rate</span>
                <span className="font-mono tabular-nums">
                  {presentToday + lateToday} / {todayStudentAttendance.length || 0} marked
                </span>
              </div>
              <div className="h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-600 rounded-full transition-all"
                  style={{ width: `${Math.min(100, attendancePct)}%` }}
                />
              </div>
            </div>
          </div>

          {/* Upcoming Exams & Homework Calendar */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
            <h3 className="text-sm font-semibold mb-3">School Calendar · Upcoming Exams & Deadlines</h3>
            {upcomingExams.length === 0 && homework.length === 0 ? (
              <p className="text-xs text-slate-500">
                No upcoming examinations or homework deadlines scheduled yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                {upcomingExams.slice(0, 3).map((ex) => (
                  <div key={ex.id} className="py-2.5 flex items-center justify-between gap-4">
                    <div>
                      <p className="font-medium">{ex.title}</p>
                      <p className="text-xs text-slate-500">
                        Exam · {ex.className} · {ex.published ? 'Results Published' : 'Scheduled'}
                      </p>
                    </div>
                    <span className="text-xs font-mono text-slate-500 whitespace-nowrap">
                      {ex.startDate}
                    </span>
                  </div>
                ))}
                {homework.slice(0, 2).map((hw) => (
                  <div key={hw.id} className="py-2.5 flex items-center justify-between gap-4">
                    <div>
                      <p className="font-medium">{hw.title}</p>
                      <p className="text-xs text-slate-500">
                        Homework · {hw.subjectName} · {hw.className}
                      </p>
                    </div>
                    <span className="text-xs font-mono text-slate-500 whitespace-nowrap">
                      Due {hw.dueDate}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Recent Notices & Activity */}
        <div className="lg:col-span-5 p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-base">Recent Notices & Announcements</h2>
            <button
              type="button"
              onClick={() => onNavigate('notices')}
              className="text-xs font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
            >
              Manage
            </button>
          </div>
          {notices.length === 0 ? (
            <p className="text-xs text-slate-500">
              No notices published yet. Post school announcements from the Notices section.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {notices.slice(0, 5).map((n) => (
                <div key={n.id} className="py-3 space-y-1">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {n.category} · {n.audience} · {n.createdAt.slice(0, 10)}
                  </p>
                  <p className="text-sm font-semibold">{n.title}</p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">{n.body}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
