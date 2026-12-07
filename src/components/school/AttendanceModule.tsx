import React, { useState } from 'react';
import { doc, setDoc } from 'firebase/firestore';
import { Download } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { exportToCsv } from '../../lib/stewardService';
import type { Student, StaffMember, SchoolClass, AttendanceRecord, UserProfile } from '../../types/steward';

interface AttendanceModuleProps {
  schoolId: string;
  schoolName: string;
  currentUser: UserProfile;
  students: Student[];
  staff: StaffMember[];
  classes: SchoolClass[];
  attendance: AttendanceRecord[];
  canMark: boolean;
}

export const AttendanceModule: React.FC<AttendanceModuleProps> = ({
  schoolId,
  schoolName,
  currentUser,
  students,
  staff,
  classes,
  attendance,
  canMark,
}) => {
  const [targetType, setTargetType] = useState<'student' | 'teacher'>('student');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));
  const [selectedClassId, setSelectedClassId] = useState(classes[0]?.id || 'all');
  const [monthFilter, setMonthFilter] = useState(new Date().toISOString().slice(0, 7));

  const targets =
    targetType === 'student'
      ? students.filter(
          (s) => s.status === 'active' && (selectedClassId === 'all' || s.classId === selectedClassId)
        )
      : staff.filter((m) => m.status === 'active');

  const markAttendance = async (
    targetId: string,
    targetName: string,
    classId: string | undefined,
    status: 'present' | 'absent' | 'late'
  ) => {
    // Deterministic document ID prevents duplicate attendance records for the same user and date
    const docId = `${schoolId}_${targetType}_${targetId}_${selectedDate}`.replace(/[^a-zA-Z0-9_-]/g, '_');
    const record: AttendanceRecord = {
      id: docId,
      schoolId,
      targetType,
      targetId,
      targetName,
      ...(classId ? { classId } : {}),
      date: selectedDate,
      status,
      markedByUid: currentUser.uid,
      createdAt: new Date().toISOString(),
    };
    try {
      await setDoc(doc(db, 'attendance', docId), record);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `attendance/${docId}`);
    }
  };

  const monthRecords = attendance.filter(
    (a) => a.targetType === targetType && a.date.startsWith(monthFilter)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Daily Attendance & Monthly Reports</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Mark daily student and teacher attendance with automatic duplicate-record protection.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            exportToCsv(
              `${schoolName.toLowerCase().replace(/\s+/g, '_')}_attendance_${monthFilter}.csv`,
              monthRecords.map((r) => ({
                Date: r.date,
                Type: r.targetType,
                Name: r.targetName,
                Status: r.status,
              }))
            )
          }
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <Download className="w-3.5 h-3.5" />
          Export Monthly CSV
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-900 rounded-lg">
          <button
            type="button"
            onClick={() => setTargetType('student')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
              targetType === 'student'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Students
          </button>
          <button
            type="button"
            onClick={() => setTargetType('teacher')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
              targetType === 'teacher'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Teachers & Staff
          </button>
        </div>

        <input
          type="date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E1A2F] font-mono"
        />

        {targetType === 'student' && (
          <select
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E1A2F]"
          >
            <option value="all">All Classes</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} - {c.section}
              </option>
            ))}
          </select>
        )}

        <input
          type="month"
          value={monthFilter}
          onChange={(e) => setMonthFilter(e.target.value)}
          className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E1A2F] font-mono"
        />
      </div>

      {/* Daily Roll Call Table */}
      <div className="bg-white dark:bg-[#0E1A2F] border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
        {targets.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No active records found for this selection.
          </div>
        ) : (
          <table className="w-full text-sm text-left">
            <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
              <tr>
                <th className="py-3 px-4 font-semibold">Name</th>
                <th className="py-3 px-4 font-semibold">Today ({selectedDate})</th>
                <th className="py-3 px-4 font-semibold">Month ({monthFilter}) %</th>
                {canMark && <th className="py-3 px-4 font-semibold text-right">Mark Status</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {targets.map((item) => {
                const name = item.fullName;
                const clsId = 'classId' in item ? item.classId : undefined;
                const todayRec = attendance.find(
                  (a) => a.targetType === targetType && a.targetId === item.id && a.date === selectedDate
                );
                const personMonth = monthRecords.filter((a) => a.targetId === item.id);
                const presentCount = personMonth.filter(
                  (a) => a.status === 'present' || a.status === 'late'
                ).length;
                const pct =
                  personMonth.length > 0 ? Math.round((presentCount / personMonth.length) * 100) : 0;

                return (
                  <tr key={item.id}>
                    <td className="py-3 px-4 font-medium">{name}</td>
                    <td className="py-3 px-4 text-xs capitalize">
                      {todayRec ? (
                        <span
                          className={
                            todayRec.status === 'present'
                              ? 'text-emerald-600 font-semibold'
                              : todayRec.status === 'late'
                                ? 'text-amber-600 font-semibold'
                                : 'text-rose-600 font-semibold'
                          }
                        >
                          {todayRec.status}
                        </span>
                      ) : (
                        <span className="text-slate-400">Not marked</span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums">
                      {pct}% ({presentCount}/{personMonth.length})
                    </td>
                    {canMark && (
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                        {(['present', 'late', 'absent'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => void markAttendance(item.id, name, clsId, st)}
                            className={`px-2.5 py-1 text-xs font-semibold rounded-md capitalize border transition-colors ${
                              todayRec?.status === st
                                ? st === 'present'
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : st === 'late'
                                    ? 'bg-amber-600 text-white border-amber-600'
                                    : 'bg-rose-600 text-white border-rose-600'
                                : 'border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
