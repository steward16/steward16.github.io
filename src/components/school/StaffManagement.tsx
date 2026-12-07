import React, { useState } from 'react';
import { doc, setDoc, updateDoc } from 'firebase/firestore';
import { Plus, X, Download, KeyRound } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { makeId, exportToCsv } from '../../lib/stewardService';
import type { StaffMember, SchoolSubscription } from '../../types/steward';

interface StaffManagementProps {
  schoolId: string;
  schoolName: string;
  subscription: SchoolSubscription | null;
  staff: StaffMember[];
  canManage: boolean;
  onIssueInvite?: (member: StaffMember) => void;
}

export const StaffManagement: React.FC<StaffManagementProps> = ({
  schoolId,
  schoolName,
  subscription,
  staff,
  canManage,
  onIssueInvite,
}) => {
  const [filterType, setFilterType] = useState<'all' | 'teacher' | 'principal' | 'accountant' | 'staff'>('all');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<StaffMember | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const [fullName, setFullName] = useState('');
  const [staffType, setStaffType] = useState<StaffMember['staffType']>('teacher');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [qualification, setQualification] = useState('');
  const [subjectsSummary, setSubjectsSummary] = useState('');
  const [classesSummary, setClassesSummary] = useState('');
  const [scheduleSummary, setScheduleSummary] = useState('');

  const openModal = (member?: StaffMember) => {
    setErrorMsg('');
    if (member) {
      setEditing(member);
      setFullName(member.fullName);
      setStaffType(member.staffType);
      setEmail(member.email);
      setPhone(member.phone);
      setQualification(member.qualification || '');
      setSubjectsSummary(member.subjectsSummary || '');
      setClassesSummary(member.classesSummary || '');
      setScheduleSummary(member.scheduleSummary || '');
    } else {
      setEditing(null);
      setFullName('');
      setStaffType('teacher');
      setEmail('');
      setPhone('');
      setQualification('');
      setSubjectsSummary('');
      setClassesSummary('');
      setScheduleSummary('Sun–Fri · 09:00–16:00');
    }
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!editing && subscription && staff.length >= subscription.maxTeachers) {
      setErrorMsg(
        `Staff capacity limit (${subscription.maxTeachers}) reached for ${subscription.planName}.`
      );
      return;
    }
    const now = new Date().toISOString();
    const id = editing?.id || makeId('stf');
    const employeeCode =
      editing?.employeeCode || `EMP-${String(staff.length + 1).padStart(3, '0')}`;
    const record: StaffMember = {
      id,
      schoolId,
      employeeCode,
      staffType,
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      qualification: qualification.trim(),
      subjectsSummary: subjectsSummary.trim(),
      classesSummary: classesSummary.trim(),
      scheduleSummary: scheduleSummary.trim(),
      status: editing?.status || 'active',
      createdAt: editing?.createdAt || now,
      updatedAt: now,
    };
    try {
      await setDoc(doc(db, 'teachers', id), record);
      setShowModal(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `teachers/${id}`);
    }
  };

  const toggleStatus = async (m: StaffMember) => {
    const next = m.status === 'active' ? 'inactive' : 'active';
    try {
      await updateDoc(doc(db, 'teachers', m.id), {
        status: next,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `teachers/${m.id}`);
    }
  };

  const filtered = staff.filter((m) => filterType === 'all' || m.staffType === filterType);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Teachers & School Staff</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manage faculty profiles, subject & class assignments, schedules, and account status.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              exportToCsv(
                `${schoolName.toLowerCase().replace(/\s+/g, '_')}_staff.csv`,
                filtered.map((s) => ({
                  Code: s.employeeCode,
                  Name: s.fullName,
                  Role: s.staffType,
                  Email: s.email,
                  Phone: s.phone,
                  Subjects: s.subjectsSummary || '',
                  Classes: s.classesSummary || '',
                  Status: s.status,
                }))
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          {canManage && (
            <button
              type="button"
              onClick={() => openModal()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Teacher / Staff
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-900 rounded-lg w-fit">
        {(['all', 'teacher', 'principal', 'accountant', 'staff'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setFilterType(t)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md capitalize transition-colors ${
              filterType === t
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="bg-white dark:bg-[#0E1A2F] border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No teachers or staff members added yet.
          </div>
        ) : (
          <table className="w-full text-sm text-left">
            <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
              <tr>
                <th className="py-3 px-4 font-semibold">Code</th>
                <th className="py-3 px-4 font-semibold">Name & Contact</th>
                <th className="py-3 px-4 font-semibold">Role</th>
                <th className="py-3 px-4 font-semibold">Subjects & Classes</th>
                <th className="py-3 px-4 font-semibold">Schedule</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                {canManage && <th className="py-3 px-4 font-semibold text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filtered.map((m) => (
                <tr key={m.id}>
                  <td className="py-3 px-4 font-mono text-xs">{m.employeeCode}</td>
                  <td className="py-3 px-4">
                    <div className="font-medium">{m.fullName}</div>
                    <div className="text-xs text-slate-500">
                      {m.email} · <span className="font-mono">{m.phone}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-xs capitalize">{m.staffType}</td>
                  <td className="py-3 px-4 text-xs">
                    <div>{m.subjectsSummary || '—'}</div>
                    <div className="text-slate-500">{m.classesSummary || ''}</div>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-500">{m.scheduleSummary || '—'}</td>
                  <td className="py-3 px-4 text-xs capitalize">
                    <span className={m.status === 'active' ? 'text-emerald-600 font-medium' : 'text-slate-500'}>
                      {m.status}
                    </span>
                  </td>
                  {canManage && (
                    <td className="py-3 px-4 text-right space-x-3 whitespace-nowrap">
                      {onIssueInvite && (
                        <button
                          type="button"
                          onClick={() => onIssueInvite(m)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-cyan-700 dark:text-cyan-400 hover:underline"
                        >
                          <KeyRound className="w-3 h-3" />
                          Issue Key
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openModal(m)}
                        className="text-xs font-medium text-blue-600 dark:text-cyan-400 hover:underline"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void toggleStatus(m)}
                        className="text-xs font-medium text-amber-600 hover:underline"
                      >
                        {m.status === 'active' ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="max-w-lg w-full bg-white dark:bg-[#0E1A2F] border border-slate-200 dark:border-slate-800 rounded-xl p-6 max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">{editing ? 'Edit Staff Member' : 'Add Teacher / Staff'}</h2>
              <button type="button" onClick={() => setShowModal(false)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            {errorMsg && <p className="text-xs text-rose-600">{errorMsg}</p>}
            <form onSubmit={handleSave} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Staff Role</label>
                  <select
                    value={staffType}
                    onChange={(e) => setStaffType(e.target.value as StaffMember['staffType'])}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="teacher">Teacher</option>
                    <option value="principal">Principal</option>
                    <option value="accountant">Accountant</option>
                    <option value="staff">Staff</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Phone</label>
                  <input
                    type="text"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Qualification</label>
                <input
                  type="text"
                  placeholder="M.Sc. Physics / B.Ed."
                  value={qualification}
                  onChange={(e) => setQualification(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Assigned Subjects</label>
                <input
                  type="text"
                  placeholder="Mathematics, Science"
                  value={subjectsSummary}
                  onChange={(e) => setSubjectsSummary(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Assigned Classes</label>
                <input
                  type="text"
                  placeholder="Grade 9 A, Grade 10 A"
                  value={classesSummary}
                  onChange={(e) => setClassesSummary(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Work Schedule</label>
                <input
                  type="text"
                  value={scheduleSummary}
                  onChange={(e) => setScheduleSummary(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white"
                >
                  Save Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
