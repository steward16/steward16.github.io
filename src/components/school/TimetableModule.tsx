import React, { useState } from 'react';
import { doc, setDoc } from 'firebase/firestore';
import { Printer, Plus, AlertCircle } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { makeId, safeDeleteDoc } from '../../lib/stewardService';
import type { TimetableSlot, SchoolClass, StaffMember } from '../../types/steward';

interface TimetableModuleProps {
  schoolId: string;
  classes: SchoolClass[];
  staff: StaffMember[];
  timetables: TimetableSlot[];
  canManage: boolean;
}

const DAYS: TimetableSlot['dayOfWeek'][] = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
];

export const TimetableModule: React.FC<TimetableModuleProps> = ({
  schoolId,
  classes,
  staff,
  timetables,
  canManage,
}) => {
  const [viewMode, setViewMode] = useState<'class' | 'teacher'>('class');
  const [selectedClassId, setSelectedClassId] = useState(classes[0]?.id || '');
  const [selectedTeacherId, setSelectedTeacherId] = useState(
    staff.find((s) => s.staffType === 'teacher')?.id || ''
  );

  const [dayOfWeek, setDayOfWeek] = useState<TimetableSlot['dayOfWeek']>('Sunday');
  const [periodNumber, setPeriodNumber] = useState(1);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('09:45');
  const [subjectName, setSubjectName] = useState('');
  const [teacherId, setTeacherId] = useState('');
  const [room, setRoom] = useState('Room 101');
  const [conflictMsg, setConflictMsg] = useState('');

  const teachers = staff.filter((s) => s.staffType === 'teacher' && s.status === 'active');

  const handleAddSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    setConflictMsg('');
    const cls = classes.find((c) => c.id === selectedClassId);
    const teacher = teachers.find((t) => t.id === teacherId);
    if (!cls || !teacher || !subjectName.trim()) {
      setConflictMsg('Select a valid class, teacher, and subject.');
      return;
    }

    // Conflict prevention checks
    const classConflict = timetables.find(
      (t) => t.classId === cls.id && t.dayOfWeek === dayOfWeek && t.periodNumber === periodNumber
    );
    if (classConflict) {
      setConflictMsg(
        `Class conflict: ${cls.name} ${cls.section} already has ${classConflict.subjectName} during Period ${periodNumber} on ${dayOfWeek}.`
      );
      return;
    }
    const teacherConflict = timetables.find(
      (t) => t.teacherId === teacher.id && t.dayOfWeek === dayOfWeek && t.periodNumber === periodNumber
    );
    if (teacherConflict) {
      setConflictMsg(
        `Teacher conflict: ${teacher.fullName} is already scheduled in ${teacherConflict.className} during Period ${periodNumber} on ${dayOfWeek}.`
      );
      return;
    }
    const roomConflict = timetables.find(
      (t) =>
        room.trim() &&
        t.room.toLowerCase() === room.trim().toLowerCase() &&
        t.dayOfWeek === dayOfWeek &&
        t.periodNumber === periodNumber
    );
    if (roomConflict) {
      setConflictMsg(
        `Classroom conflict: ${room} is already booked by ${roomConflict.className} during Period ${periodNumber} on ${dayOfWeek}.`
      );
      return;
    }

    const id = makeId('tt');
    const slot: TimetableSlot = {
      id,
      schoolId,
      classId: cls.id,
      className: `${cls.name} ${cls.section}`,
      dayOfWeek,
      periodNumber,
      startTime,
      endTime,
      subjectName: subjectName.trim(),
      teacherId: teacher.id,
      teacherName: teacher.fullName,
      room: room.trim(),
      createdAt: new Date().toISOString(),
    };
    try {
      await setDoc(doc(db, 'timetables', id), slot);
      setSubjectName('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `timetables/${id}`);
    }
  };

  const visibleSlots =
    viewMode === 'class'
      ? timetables.filter((t) => t.classId === selectedClassId)
      : timetables.filter((t) => t.teacherId === selectedTeacherId);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Timetable Management</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Weekly class and teacher schedules with automatic teacher and classroom conflict checks.
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <Printer className="w-3.5 h-3.5" />
          Print Timetable
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-900 rounded-lg">
          <button
            type="button"
            onClick={() => setViewMode('class')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
              viewMode === 'class'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Class Timetable
          </button>
          <button
            type="button"
            onClick={() => setViewMode('teacher')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
              viewMode === 'teacher'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Teacher Timetable
          </button>
        </div>

        {viewMode === 'class' ? (
          <select
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E1A2F]"
          >
            <option value="">Select Class</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} - {c.section}
              </option>
            ))}
          </select>
        ) : (
          <select
            value={selectedTeacherId}
            onChange={(e) => setSelectedTeacherId(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E1A2F]"
          >
            <option value="">Select Teacher</option>
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.fullName}
              </option>
            ))}
          </select>
        )}
      </div>

      {canManage && viewMode === 'class' && (
        <form
          onSubmit={handleAddSlot}
          className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] space-y-4"
        >
          <h2 className="text-sm font-semibold">Assign Schedule Period</h2>
          {conflictMsg && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{conflictMsg}</span>
            </div>
          )}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            <select
              value={dayOfWeek}
              onChange={(e) => setDayOfWeek(e.target.value as TimetableSlot['dayOfWeek'])}
              className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              {DAYS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              max={10}
              value={periodNumber}
              onChange={(e) => setPeriodNumber(Number(e.target.value))}
              placeholder="Period #"
              className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
            />
            <input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
            />
            <input
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
            />
            <input
              type="text"
              required
              placeholder="Subject"
              value={subjectName}
              onChange={(e) => setSubjectName(e.target.value)}
              className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
            <select
              required
              value={teacherId}
              onChange={(e) => setTeacherId(e.target.value)}
              className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value="">Teacher</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.fullName}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Room"
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                className="w-20 px-2 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <button
                type="submit"
                className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Weekly Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {DAYS.map((day) => {
          const daySlots = visibleSlots
            .filter((s) => s.dayOfWeek === day)
            .sort((a, b) => a.periodNumber - b.periodNumber);
          return (
            <div
              key={day}
              className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] space-y-3"
            >
              <h3 className="font-semibold text-sm border-b border-slate-100 dark:border-slate-800 pb-2">
                {day}
              </h3>
              {daySlots.length === 0 ? (
                <p className="text-xs text-slate-400">No periods scheduled</p>
              ) : (
                <div className="space-y-2.5">
                  {daySlots.map((slot) => (
                    <div
                      key={slot.id}
                      className="flex items-start justify-between gap-2 text-xs pb-2 border-b border-slate-100 dark:border-slate-800/60 last:border-0"
                    >
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">
                          P{slot.periodNumber} · {slot.subjectName}
                        </p>
                        <p className="text-slate-500 font-mono">
                          {slot.startTime}–{slot.endTime} · {slot.room}
                        </p>
                        <p className="text-slate-500">
                          {viewMode === 'class' ? slot.teacherName : slot.className}
                        </p>
                      </div>
                      {canManage && (
                        <button
                          type="button"
                          onClick={() => void safeDeleteDoc('timetables', slot.id)}
                          className="text-rose-500 hover:underline"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
