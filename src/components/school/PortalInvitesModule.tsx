import React, { useState, useEffect } from 'react';
import { doc, setDoc } from 'firebase/firestore';
import {
  KeyRound,
  Copy,
  Check,
  Trash2,
  UserPlus,
  Users,
  Share2,
  AlertCircle,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { makeId, safeDeleteDoc } from '../../lib/stewardService';
import type {
  SchoolInvite,
  Student,
  UserProfile,
  UserRole,
} from '../../types/steward';
import { ROLE_LABELS } from '../../types/steward';

export interface InvitePrefill {
  fullName?: string;
  email?: string;
  role?: Exclude<UserRole, 'super_admin'>;
  linkedStudentId?: string;
  nonce?: number;
}

interface PortalInvitesModuleProps {
  schoolId: string;
  schoolName: string;
  currentUser: UserProfile;
  invites: SchoolInvite[];
  students: Student[];
  canManage: boolean;
  prefill?: InvitePrefill | null;
}

const INVITABLE_ROLES: {
  role: Exclude<UserRole, 'super_admin'>;
  label: string;
  short: string;
}[] = [
  { role: 'parent', label: 'Parent / Guardian', short: 'Parent' },
  { role: 'student', label: 'Student', short: 'Student' },
  { role: 'teacher', label: 'Teacher', short: 'Teacher' },
  { role: 'staff', label: 'School Staff', short: 'Staff' },
  { role: 'accountant', label: 'School Accountant', short: 'Accountant' },
  { role: 'principal', label: 'Principal', short: 'Principal' },
  { role: 'school_admin', label: 'School Administrator', short: 'Admin' },
];

export const PortalInvitesModule: React.FC<PortalInvitesModuleProps> = ({
  schoolId,
  schoolName,
  currentUser,
  invites,
  students,
  canManage,
  prefill,
}) => {
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<Exclude<UserRole, 'super_admin'>>('parent');
  const [inviteStudentId, setInviteStudentId] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | Exclude<UserRole, 'super_admin'>>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'claimed'>('all');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [lastCreatedInvite, setLastCreatedInvite] = useState<SchoolInvite | null>(null);
  const [copiedId, setCopiedId] = useState('');
  const [copiedShareId, setCopiedShareId] = useState('');

  useEffect(() => {
    if (!prefill) return;
    if (prefill.role) setInviteRole(prefill.role);
    if (typeof prefill.fullName === 'string') setInviteName(prefill.fullName);
    if (typeof prefill.email === 'string') setInviteEmail(prefill.email);
    if (typeof prefill.linkedStudentId === 'string') {
      setInviteStudentId(prefill.linkedStudentId);
    }
  }, [prefill]);

  const handleStudentLinkChange = (studentId: string) => {
    setInviteStudentId(studentId);
    if (!studentId) return;
    const target = students.find((s) => s.id === studentId);
    if (!target) return;
    if (inviteRole === 'parent') {
      if (!inviteName.trim() && target.guardianName) {
        setInviteName(target.guardianName);
      }
      if (!inviteEmail.trim() && target.guardianEmail) {
        setInviteEmail(target.guardianEmail);
      }
    } else if (inviteRole === 'student') {
      if (!inviteName.trim() && target.fullName) {
        setInviteName(target.fullName);
      }
    }
  };

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage) return;
    const cleanEmail = inviteEmail.trim().toLowerCase();
    const cleanName = inviteName.trim();
    if (!cleanEmail || !cleanName) {
      setErrorMsg('Please enter both the recipient full name and Google/login email address.');
      return;
    }
    setErrorMsg('');
    setSubmitting(true);
    const id = makeId('inv');
    const record: SchoolInvite = {
      id,
      schoolId,
      schoolName,
      email: cleanEmail,
      fullName: cleanName,
      role: inviteRole,
      ...(inviteStudentId ? { linkedStudentId: inviteStudentId } : {}),
      status: 'pending',
      createdByUid: currentUser.uid,
      createdAt: new Date().toISOString(),
    };
    try {
      await setDoc(doc(db, 'schoolInvites', id), record);
      setLastCreatedInvite(record);
      setInviteEmail('');
      setInviteName('');
      setInviteStudentId('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `schoolInvites/${id}`);
    } finally {
      setSubmitting(false);
    }
  };

  const copyInviteKey = (id: string) => {
    void navigator.clipboard.writeText(id);
    setCopiedId(id);
    setTimeout(() => setCopiedId(''), 2200);
  };

  const copyShareInstructions = (inv: SchoolInvite) => {
    const shareText = `You are invited to join ${inv.schoolName} on Steward as ${ROLE_LABELS[inv.role]}.\n\n1. Open Steward and click School Login.\n2. Select "${ROLE_LABELS[inv.role]}".\n3. Sign in with Google using ${inv.email}.\n4. Enter Invitation Key: ${inv.id}`;
    void navigator.clipboard.writeText(shareText);
    setCopiedShareId(inv.id);
    setTimeout(() => setCopiedShareId(''), 2500);
  };

  const pendingCount = invites.filter((i) => i.status === 'pending').length;
  const claimedCount = invites.filter((i) => i.status === 'claimed').length;

  const filteredInvites = invites.filter((inv) => {
    const matchesRole = roleFilter === 'all' || inv.role === roleFilter;
    const matchesStatus = statusFilter === 'all' || inv.status === statusFilter;
    return matchesRole && matchesStatus;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">School Invitation Keys</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Generate and share official invitation keys (<span className="font-mono">inv_...</span>) for parents, students, teachers, staff, and administrators.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-medium">
          <span className="px-3 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 font-mono">
            {pendingCount} pending
          </span>
          <span className="px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 font-mono">
            {claimedCount} claimed
          </span>
        </div>
      </div>

      {lastCreatedInvite && (
        <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              Invitation Key Created for {lastCreatedInvite.fullName} ({ROLE_LABELS[lastCreatedInvite.role]})
            </p>
            <div className="flex flex-wrap items-center gap-2 text-xs text-emerald-900 dark:text-emerald-200">
              <span>Key:</span>
              <code className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 font-mono font-bold text-blue-700 dark:text-cyan-300">
                {lastCreatedInvite.id}
              </code>
              <span className="text-emerald-700 dark:text-emerald-300">
                · Bound email: <span className="font-mono">{lastCreatedInvite.email}</span>
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => copyInviteKey(lastCreatedInvite.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 text-xs font-semibold text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100/60"
            >
              {copiedId === lastCreatedInvite.id ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  Key Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy Key
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => copyShareInstructions(lastCreatedInvite)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
            >
              <Share2 className="w-3.5 h-3.5" />
              {copiedShareId === lastCreatedInvite.id ? 'Instructions Copied' : 'Copy Share Message'}
            </button>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {canManage && (
          <form
            onSubmit={handleCreateInvite}
            className="lg:col-span-5 p-5 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] shadow-xs space-y-4 h-fit"
          >
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-blue-600 dark:text-cyan-400" />
              <h2 className="font-semibold text-base">Create Invitation Key</h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Choose who you are inviting, enter their name and verified Google/login email, and share the generated invitation key with them.
            </p>

            {/* Quick Role Selector Buttons */}
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Select Recipient Role
              </label>
              <div className="flex flex-wrap gap-1.5">
                {INVITABLE_ROLES.map((item) => (
                  <button
                    key={item.role}
                    type="button"
                    onClick={() => setInviteRole(item.role)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                      inviteRole === item.role
                        ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                        : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-400'
                    }`}
                  >
                    {item.short}
                  </button>
                ))}
              </div>
            </div>

            {(inviteRole === 'parent' || inviteRole === 'student') && students.length > 0 && (
              <div>
                <label className="block text-xs font-medium mb-1">
                  Link to Student Record {inviteRole === 'parent' ? '(recommended for Parent)' : '(optional)'}
                </label>
                <select
                  value={inviteStudentId}
                  onChange={(e) => handleStudentLinkChange(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="">Select student to auto-link...</option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} ({s.studentCode} · {s.className})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium mb-1">Recipient Full Name</label>
              <input
                type="text"
                required
                placeholder={
                  inviteRole === 'parent'
                    ? 'e.g., Hari Bahadur Gurung'
                    : inviteRole === 'student'
                      ? 'e.g., Aarav Gurung'
                      : 'e.g., Sita Sharma'
                }
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">
                Recipient Email (must match their Google / login email)
              </label>
              <input
                type="email"
                required
                placeholder={
                  inviteRole === 'parent'
                    ? 'parent@gmail.com'
                    : inviteRole === 'student'
                      ? 'student@gmail.com'
                      : 'staff@school.edu.np'
                }
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
            >
              <UserPlus className="w-4 h-4" />
              {submitting
                ? 'Generating Key...'
                : `Generate ${ROLE_LABELS[inviteRole]} Invitation Key`}
            </button>
          </form>
        )}

        <div
          className={`${
            canManage ? 'lg:col-span-7' : 'lg:col-span-12'
          } bg-white dark:bg-[#0E1A2F] border border-slate-200/90 dark:border-slate-800 rounded-xl overflow-hidden shadow-xs`}
        >
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-600 dark:text-cyan-400" />
              <h2 className="text-sm font-semibold">Issued Invitation Keys ({filteredInvites.length})</h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value as typeof roleFilter)}
                className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="all">All Roles</option>
                {INVITABLE_ROLES.map((item) => (
                  <option key={item.role} value={item.role}>
                    {item.label}
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
                className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="all">All Status</option>
                <option value="pending">Pending</option>
                <option value="claimed">Claimed</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            {filteredInvites.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No invitation keys found. Create an invitation key on the left to share with parents, students, or staff.
              </div>
            ) : (
              <table className="w-full text-sm text-left">
                <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 bg-slate-50/70 dark:bg-slate-900/40">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Invitation Key</th>
                    <th className="py-3 px-4 font-semibold">Recipient</th>
                    <th className="py-3 px-4 font-semibold">Role</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold text-right">Share / Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredInvites.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-blue-700 dark:text-cyan-400">
                        {inv.id}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-xs">{inv.fullName}</div>
                        <div className="text-xs text-slate-500 font-mono">{inv.email}</div>
                      </td>
                      <td className="py-3 px-4 text-xs">{ROLE_LABELS[inv.role]}</td>
                      <td className="py-3 px-4 text-xs capitalize font-semibold">
                        <span
                          className={
                            inv.status === 'pending'
                              ? 'text-amber-600 dark:text-amber-400'
                              : inv.status === 'claimed'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-slate-500'
                          }
                        >
                          {inv.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => copyInviteKey(inv.id)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
                        >
                          {copiedId === inv.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          {copiedId === inv.id ? 'Copied' : 'Copy Key'}
                        </button>
                        {inv.status === 'pending' && (
                          <>
                            <button
                              type="button"
                              onClick={() => copyShareInstructions(inv)}
                              className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:underline"
                            >
                              {copiedShareId === inv.id ? 'Message Copied' : 'Copy Invite'}
                            </button>
                            {canManage && (
                              <button
                                type="button"
                                onClick={() => void safeDeleteDoc('schoolInvites', inv.id)}
                                aria-label="Revoke invitation key"
                                className="inline-flex items-center gap-0.5 text-xs font-semibold text-rose-600 hover:underline"
                              >
                                <Trash2 className="w-3 h-3" />
                                Revoke
                              </button>
                            )}
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
