import React, { useState } from 'react';
import { doc, setDoc, updateDoc } from 'firebase/firestore';
import { Plus, Search, Download, ArrowUpRight, Eye, X, KeyRound } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { makeId, exportToCsv, fileToDataUrl, safeDeleteDoc } from '../../lib/stewardService';
import type { Student, SchoolClass, Subject, SchoolInvite, UserProfile, SchoolSubscription } from '../../types/steward';
import { PortalInvitesModule, type InvitePrefill } from './PortalInvitesModule';

interface StudentsDirectoryProps {
  schoolId: string;
  schoolName: string;
  currentUser: UserProfile;
  subscription: SchoolSubscription | null;
  students: Student[];
  classes: SchoolClass[];
  subjects: Subject[];
  invites: SchoolInvite[];
  canManage: boolean;
  onQuickInvite?: (prefill: InvitePrefill) => void;
}

export const StudentsDirectory: React.FC<StudentsDirectoryProps> = ({
  schoolId,
  schoolName,
  currentUser,
  subscription,
  students,
  classes,
  subjects,
  invites,
  canManage,
  onQuickInvite,
}) => {
  const [subTab, setSubTab] = useState<'students' | 'classes' | 'subjects' | 'invites'>('students');
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [showStudentModal, setShowStudentModal] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Student form fields
  const [fullName, setFullName] = useState('');
  const [classId, setClassId] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [gender, setGender] = useState('Female');
  const [dob, setDob] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [guardianEmail, setGuardianEmail] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [address, setAddress] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');

  // Class form
  const [newClassName, setNewClassName] = useState('');
  const [newSection, setNewSection] = useState('A');
  const [newYear, setNewYear] = useState('2026');
  const [newRoom, setNewRoom] = useState('');

  // Subject form
  const [subjName, setSubjName] = useState('');
  const [subjCode, setSubjCode] = useState('');
  const [subjClassId, setSubjClassId] = useState('');
  const [subjFull, setSubjFull] = useState(100);
  const [subjPass, setSubjPass] = useState(32);

  const openAddStudent = () => {
    setEditingStudent(null);
    setFullName('');
    setClassId(classes[0]?.id || '');
    setRollNumber('');
    setGender('Female');
    setDob('');
    setGuardianName('');
    setGuardianPhone('');
    setGuardianEmail('');
    setEmergencyContact('');
    setAddress('');
    setPhotoUrl('');
    setErrorMsg('');
    setShowStudentModal(true);
  };

  const openEditStudent = (s: Student) => {
    setEditingStudent(s);
    setFullName(s.fullName);
    setClassId(s.classId);
    setRollNumber(s.rollNumber);
    setGender(s.gender || 'Female');
    setDob(s.dob || '');
    setGuardianName(s.guardianName);
    setGuardianPhone(s.guardianPhone);
    setGuardianEmail(s.guardianEmail || '');
    setEmergencyContact(s.emergencyContact || '');
    setAddress(s.address || '');
    setPhotoUrl(s.photoUrl || '');
    setErrorMsg('');
    setShowStudentModal(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await fileToDataUrl(file, 150000);
      setPhotoUrl(url);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not read image.');
    }
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!editingStudent && subscription && students.length >= subscription.maxStudents) {
      setErrorMsg(
        `Student capacity limit (${subscription.maxStudents}) reached for your current ${subscription.planName} plan. Upgrade your subscription to add more students.`
      );
      return;
    }
    const cls = classes.find((c) => c.id === classId);
    if (!cls) {
      setErrorMsg('Please create and select a class before adding a student.');
      return;
    }
    setSaving(true);
    const now = new Date().toISOString();
    try {
      const id = editingStudent?.id || makeId('stu');
      const studentCode =
        editingStudent?.studentCode ||
        `STU-${String(students.length + 1).padStart(4, '0')}`;
      const record: Student = {
        id,
        schoolId,
        studentCode,
        fullName: fullName.trim(),
        classId: cls.id,
        className: cls.name,
        section: cls.section,
        rollNumber: rollNumber.trim() || String(students.length + 1),
        gender,
        dob,
        photoUrl,
        guardianName: guardianName.trim(),
        guardianPhone: guardianPhone.trim(),
        guardianEmail: guardianEmail.trim().toLowerCase(),
        emergencyContact: emergencyContact.trim(),
        address: address.trim(),
        admissionDate: editingStudent?.admissionDate || now.slice(0, 10),
        status: editingStudent?.status || 'active',
        createdAt: editingStudent?.createdAt || now,
        updatedAt: now,
      };
      await setDoc(doc(db, 'students', id), record);
      setShowStudentModal(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'students');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStudentStatus = async (s: Student) => {
    const nextStatus = s.status === 'active' ? 'inactive' : 'active';
    try {
      await updateDoc(doc(db, 'students', s.id), {
        status: nextStatus,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `students/${s.id}`);
    }
  };

  const handlePromoteStudent = async (s: Student) => {
    const currentIndex = classes.findIndex((c) => c.id === s.classId);
    if (currentIndex < 0 || currentIndex >= classes.length - 1) {
      setErrorMsg('No next class found in the class list to promote to.');
      return;
    }
    const nextClass = classes[currentIndex + 1];
    try {
      await updateDoc(doc(db, 'students', s.id), {
        classId: nextClass.id,
        className: nextClass.name,
        section: nextClass.section,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `students/${s.id}`);
    }
  };

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClassName.trim()) return;
    const id = makeId('cls');
    const record: SchoolClass = {
      id,
      schoolId,
      name: newClassName.trim(),
      section: newSection.trim() || 'A',
      academicYear: newYear.trim() || '2026',
      room: newRoom.trim(),
      capacity: 45,
      createdAt: new Date().toISOString(),
    };
    try {
      await setDoc(doc(db, 'classes', id), record);
      setNewClassName('');
      setNewRoom('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `classes/${id}`);
    }
  };

  const handleCreateSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjName.trim() || !subjCode.trim()) return;
    const id = makeId('sub');
    const record: Subject = {
      id,
      schoolId,
      name: subjName.trim(),
      code: subjCode.trim().toUpperCase(),
      classId: subjClassId || classes[0]?.id || '',
      fullMarks: Number(subjFull) || 100,
      passMarks: Number(subjPass) || 32,
      createdAt: new Date().toISOString(),
    };
    try {
      await setDoc(doc(db, 'subjects', id), record);
      setSubjName('');
      setSubjCode('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `subjects/${id}`);
    }
  };

  const filteredStudents = students.filter((s) => {
    const matchesClass = classFilter === 'all' || s.classId === classFilter;
    const q = search.toLowerCase().trim();
    const matchesSearch =
      !q ||
      s.fullName.toLowerCase().includes(q) ||
      s.studentCode.toLowerCase().includes(q) ||
      s.guardianName.toLowerCase().includes(q);
    return matchesClass && matchesSearch;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Students, Classes & Portal Invites</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manage admissions, class sections, roll numbers, promotions, and portal invitations.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              exportToCsv(
                `${schoolName.toLowerCase().replace(/\s+/g, '_')}_students.csv`,
                filteredStudents.map((s) => ({
                  StudentID: s.studentCode,
                  FullName: s.fullName,
                  Class: s.className,
                  Section: s.section,
                  RollNumber: s.rollNumber,
                  Guardian: s.guardianName,
                  GuardianPhone: s.guardianPhone,
                  Status: s.status,
                }))
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          {canManage && (
            <button
              type="button"
              onClick={openAddStudent}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Student
            </button>
          )}
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-900 rounded-lg w-fit">
        {(
          [
            { id: 'students', label: `Students (${students.length})` },
            { id: 'classes', label: `Classes (${classes.length})` },
            { id: 'subjects', label: `Subjects (${subjects.length})` },
            { id: 'invites', label: `User Invites (${invites.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              subTab === tab.id
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {errorMsg && (
        <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-sm">
          {errorMsg}
        </div>
      )}

      {subTab === 'students' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by student name, ID, or guardian..."
                className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E1A2F]"
              />
            </div>
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E1A2F]"
            >
              <option value="all">All Classes</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} - {c.section}
                </option>
              ))}
            </select>
          </div>

          <div className="bg-white dark:bg-[#0E1A2F] border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
            {filteredStudents.length === 0 ? (
              <div className="p-10 text-center space-y-3">
                <p className="text-sm text-slate-500">
                  {classes.length === 0
                    ? 'Start by creating a class in the Classes tab, then add your first student.'
                    : 'No students match the current filter.'}
                </p>
                {canManage && classes.length > 0 && (
                  <button
                    type="button"
                    onClick={openAddStudent}
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white"
                  >
                    Enroll First Student
                  </button>
                )}
              </div>
            ) : (
              <table className="w-full text-sm text-left">
                <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Student ID</th>
                    <th className="py-3 px-4 font-semibold">Student Name</th>
                    <th className="py-3 px-4 font-semibold">Class & Roll</th>
                    <th className="py-3 px-4 font-semibold">Guardian</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredStudents.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/50">
                      <td className="py-3 px-4 font-mono text-xs">{s.studentCode}</td>
                      <td className="py-3 px-4 font-medium flex items-center gap-2.5">
                        {s.photoUrl ? (
                          <img
                            src={s.photoUrl}
                            alt={s.fullName}
                            referrerPolicy="no-referrer"
                            className="w-7 h-7 rounded-full object-cover shrink-0"
                          />
                        ) : (
                          <span className="w-7 h-7 rounded-full bg-blue-950 text-cyan-300 text-xs font-bold flex items-center justify-center shrink-0">
                            {s.fullName.slice(0, 1).toUpperCase()}
                          </span>
                        )}
                        <span>{s.fullName}</span>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs">
                        {s.className} ({s.section}) · Roll {s.rollNumber}
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-xs font-medium">{s.guardianName}</div>
                        <div className="text-xs text-slate-500 font-mono">{s.guardianPhone}</div>
                      </td>
                      <td className="py-3 px-4 text-xs capitalize">
                        <span
                          className={
                            s.status === 'active'
                              ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                              : 'text-slate-500'
                          }
                        >
                          {s.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => setSelectedStudent(s)}
                          className="text-xs font-medium text-blue-600 dark:text-cyan-400 hover:underline inline-flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Profile
                        </button>
                        {canManage && (
                          <>
                            {onQuickInvite && (
                              <button
                                type="button"
                                onClick={() =>
                                  onQuickInvite({
                                    role: 'parent',
                                    fullName: s.guardianName,
                                    email: s.guardianEmail || '',
                                    linkedStudentId: s.id,
                                  })
                                }
                                className="inline-flex items-center gap-0.5 text-xs font-medium text-cyan-700 dark:text-cyan-400 hover:underline"
                              >
                                <KeyRound className="w-3 h-3" />
                                Invite
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditStudent(s)}
                              className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:underline"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => void handlePromoteStudent(s)}
                              className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-0.5"
                            >
                              Promote
                              <ArrowUpRight className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleToggleStudentStatus(s)}
                              className="text-xs font-medium text-amber-600 dark:text-amber-400 hover:underline"
                            >
                              {s.status === 'active' ? 'Deactivate' : 'Activate'}
                            </button>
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
      )}

      {subTab === 'classes' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {canManage && (
            <form
              onSubmit={handleCreateClass}
              className="lg:col-span-4 p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] space-y-4 h-fit"
            >
              <h2 className="font-semibold text-base">Add Class & Section</h2>
              <div>
                <label className="block text-xs font-medium mb-1">Class / Grade Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Grade 10"
                  value={newClassName}
                  onChange={(e) => setNewClassName(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Section</label>
                  <input
                    type="text"
                    required
                    value={newSection}
                    onChange={(e) => setNewSection(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Room</label>
                  <input
                    type="text"
                    placeholder="204"
                    value={newRoom}
                    onChange={(e) => setNewRoom(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Academic Year</label>
                <input
                  type="text"
                  required
                  value={newYear}
                  onChange={(e) => setNewYear(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
              >
                Create Class
              </button>
            </form>
          )}
          <div className="lg:col-span-8 bg-white dark:bg-[#0E1A2F] border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                <tr>
                  <th className="py-3 px-4 font-semibold">Class</th>
                  <th className="py-3 px-4 font-semibold">Section</th>
                  <th className="py-3 px-4 font-semibold">Room</th>
                  <th className="py-3 px-4 font-semibold">Students</th>
                  {canManage && <th className="py-3 px-4 font-semibold text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {classes.map((c) => (
                  <tr key={c.id}>
                    <td className="py-3 px-4 font-medium">{c.name}</td>
                    <td className="py-3 px-4">{c.section}</td>
                    <td className="py-3 px-4 font-mono text-xs">{c.room || '—'}</td>
                    <td className="py-3 px-4 font-mono tabular-nums">
                      {students.filter((s) => s.classId === c.id && s.status === 'active').length}
                    </td>
                    {canManage && (
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => void safeDeleteDoc('classes', c.id)}
                          className="text-xs text-rose-600 hover:underline"
                        >
                          Remove
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'subjects' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {canManage && (
            <form
              onSubmit={handleCreateSubject}
              className="lg:col-span-4 p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] space-y-4 h-fit"
            >
              <h2 className="font-semibold text-base">Add Subject</h2>
              <div>
                <label className="block text-xs font-medium mb-1">Subject Name</label>
                <input
                  type="text"
                  required
                  placeholder="Mathematics"
                  value={subjName}
                  onChange={(e) => setSubjName(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Code</label>
                  <input
                    type="text"
                    required
                    placeholder="MATH-10"
                    value={subjCode}
                    onChange={(e) => setSubjCode(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Class</label>
                  <select
                    value={subjClassId}
                    onChange={(e) => setSubjClassId(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="">General</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} {c.section}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Full Marks</label>
                  <input
                    type="number"
                    value={subjFull}
                    onChange={(e) => setSubjFull(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Pass Marks</label>
                  <input
                    type="number"
                    value={subjPass}
                    onChange={(e) => setSubjPass(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
              >
                Save Subject
              </button>
            </form>
          )}
          <div className="lg:col-span-8 bg-white dark:bg-[#0E1A2F] border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                <tr>
                  <th className="py-3 px-4 font-semibold">Code</th>
                  <th className="py-3 px-4 font-semibold">Subject</th>
                  <th className="py-3 px-4 font-semibold">Full / Pass</th>
                  {canManage && <th className="py-3 px-4 font-semibold text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {subjects.map((sub) => (
                  <tr key={sub.id}>
                    <td className="py-3 px-4 font-mono text-xs">{sub.code}</td>
                    <td className="py-3 px-4 font-medium">{sub.name}</td>
                    <td className="py-3 px-4 font-mono text-xs">
                      {sub.fullMarks || 100} / {sub.passMarks || 32}
                    </td>
                    {canManage && (
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => void safeDeleteDoc('subjects', sub.id)}
                          className="text-xs text-rose-600 hover:underline"
                        >
                          Remove
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'invites' && (
        <PortalInvitesModule
          schoolId={schoolId}
          schoolName={schoolName}
          currentUser={currentUser}
          invites={invites}
          students={students}
          canManage={canManage}
        />
      )}

      {/* Student Add/Edit Modal */}
      {showStudentModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="max-w-2xl w-full bg-white dark:bg-[#0E1A2F] border border-slate-200 dark:border-slate-800 rounded-xl p-6 max-h-[90vh] overflow-y-auto space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">
                {editingStudent ? `Edit Student · ${editingStudent.studentCode}` : 'Enroll New Student'}
              </h2>
              <button type="button" onClick={() => setShowStudentModal(false)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleSaveStudent} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                  <label className="block text-xs font-medium mb-1">Class & Section</label>
                  <select
                    required
                    value={classId}
                    onChange={(e) => setClassId(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="">Select class</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} - {c.section}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Roll Number</label>
                  <input
                    type="text"
                    required
                    value={rollNumber}
                    onChange={(e) => setRollNumber(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Date of Birth</label>
                  <input
                    type="date"
                    value={dob}
                    onChange={(e) => setDob(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Guardian Full Name</label>
                  <input
                    type="text"
                    required
                    value={guardianName}
                    onChange={(e) => setGuardianName(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Guardian Phone</label>
                  <input
                    type="text"
                    required
                    value={guardianPhone}
                    onChange={(e) => setGuardianPhone(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Guardian Email</label>
                  <input
                    type="email"
                    value={guardianEmail}
                    onChange={(e) => setGuardianEmail(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Emergency Contact</label>
                  <input
                    type="text"
                    value={emergencyContact}
                    onChange={(e) => setEmergencyContact(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Home Address</label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Student Photograph (optional)</label>
                <input type="file" accept="image/*" onChange={handlePhotoUpload} className="text-xs" />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowStudentModal(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white"
                >
                  {saving ? 'Saving...' : 'Save Student Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Student Profile Viewer */}
      {selectedStudent && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="max-w-lg w-full bg-white dark:bg-[#0E1A2F] border border-slate-200 dark:border-slate-800 rounded-xl p-6 max-h-[90vh] overflow-y-auto space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Student Profile</h2>
              <button type="button" onClick={() => setSelectedStudent(null)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <div className="flex items-center gap-4">
              {selectedStudent.photoUrl ? (
                <img
                  src={selectedStudent.photoUrl}
                  alt={selectedStudent.fullName}
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-xl object-cover"
                />
              ) : (
                <div className="w-16 h-16 rounded-xl bg-blue-950 text-cyan-300 text-xl font-bold flex items-center justify-center">
                  {selectedStudent.fullName.slice(0, 1).toUpperCase()}
                </div>
              )}
              <div>
                <h3 className="text-base font-bold">{selectedStudent.fullName}</h3>
                <p className="text-xs font-mono text-slate-500">
                  {selectedStudent.studentCode} · {selectedStudent.className} ({selectedStudent.section}) · Roll {selectedStudent.rollNumber}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm border-t border-slate-200 dark:border-slate-800 pt-4">
              <div>
                <p className="text-xs text-slate-500">Guardian</p>
                <p className="font-medium">{selectedStudent.guardianName}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Phone</p>
                <p className="font-mono text-xs">{selectedStudent.guardianPhone}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Emergency Contact</p>
                <p className="font-mono text-xs">{selectedStudent.emergencyContact || '—'}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Admission Date</p>
                <p className="font-mono text-xs">{selectedStudent.admissionDate || '—'}</p>
              </div>
              <div className="col-span-2">
                <p className="text-xs text-slate-500">Address</p>
                <p>{selectedStudent.address || '—'}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
