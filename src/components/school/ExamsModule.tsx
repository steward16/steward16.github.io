import React, { useState } from 'react';
import { doc, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { Plus, Printer, Eye, CheckCircle2, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { makeId, calculateGrade, DEFAULT_GRADING_SCALE } from '../../lib/stewardService';
import type {
  School,
  SchoolClass,
  Student,
  Examination,
  ExamMark,
  UserProfile,
  UserRole,
  SchoolSubscription,
} from '../../types/steward';

interface ExamsModuleProps {
  school: School;
  subscription: SchoolSubscription | null;
  currentUser: UserProfile;
  role: UserRole;
  classes: SchoolClass[];
  students: Student[];
  exams: Examination[];
  marks: ExamMark[];
}

export const ExamsModule: React.FC<ExamsModuleProps> = ({
  school,
  subscription,
  currentUser,
  role,
  classes,
  students,
  exams,
  marks,
}) => {
  const canEdit = ['school_admin', 'principal', 'teacher'].includes(role);
  const [selectedExam, setSelectedExam] = useState<Examination | null>(exams[0] || null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [reportCard, setReportCard] = useState<ExamMark | null>(null);

  // Create exam form
  const [title, setTitle] = useState('');
  const [classId, setClassId] = useState(classes[0]?.id || '');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [subjectsText, setSubjectsText] = useState('Mathematics:100:32, English:100:32, Science:100:32');

  // Marks entry state
  const [editingStudentId, setEditingStudentId] = useState('');
  const [subjectObtained, setSubjectObtained] = useState<Record<string, number>>({});

  if (subscription && !subscription.examModuleEnabled && subscription.status !== 'trial') {
    return (
      <div className="p-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] space-y-2">
        <h2 className="text-lg font-bold">Examinations & Report Cards</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Examination management requires the Professional or Enterprise subscription plan.
        </p>
      </div>
    );
  }

  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    const cls = classes.find((c) => c.id === classId);
    if (!cls || !title.trim()) return;
    const subjects = subjectsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((entry) => {
        const [name, maxStr, passStr] = entry.split(':');
        return {
          subjectName: (name || 'Subject').trim(),
          maxMarks: Number(maxStr) || 100,
          passMarks: Number(passStr) || 32,
          examDate: startDate,
        };
      });
    const id = makeId('exm');
    const exam: Examination = {
      id,
      schoolId: school.id,
      title: title.trim(),
      term: 'Term 2026',
      classId: cls.id,
      className: `${cls.name} ${cls.section}`,
      startDate,
      endDate,
      subjects,
      published: false,
      status: 'scheduled',
      createdAt: new Date().toISOString(),
    };
    try {
      await setDoc(doc(db, 'examinations', id), exam);
      setSelectedExam(exam);
      setTitle('');
      setShowCreateModal(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `examinations/${id}`);
    }
  };

  const handleSaveMarks = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExam || !editingStudentId) return;
    const student = students.find((s) => s.id === editingStudentId);
    if (!student) return;

    const scores = selectedExam.subjects.map((sub) => ({
      subjectName: sub.subjectName,
      obtained: Number(subjectObtained[sub.subjectName] ?? 0),
      maxMarks: sub.maxMarks,
      passMarks: sub.passMarks,
    }));
    const totalObtained = scores.reduce((acc, s) => acc + s.obtained, 0);
    const totalMax = scores.reduce((acc, s) => acc + s.maxMarks, 0);
    const percentage = totalMax > 0 ? Math.round((totalObtained / totalMax) * 10000) / 100 : 0;
    const grade = calculateGrade(percentage, school.gradingScale || DEFAULT_GRADING_SCALE);

    const markId = `${selectedExam.id}_${student.id}`.replace(/[^a-zA-Z0-9_-]/g, '_');
    const record: ExamMark = {
      id: markId,
      schoolId: school.id,
      examId: selectedExam.id,
      examTitle: selectedExam.title,
      studentId: student.id,
      studentName: student.fullName,
      classId: student.classId,
      rollNumber: student.rollNumber,
      scores,
      totalObtained,
      totalMax,
      percentage,
      grade,
      published: selectedExam.published,
      enteredByUid: currentUser.uid,
      updatedAt: new Date().toISOString(),
    };
    try {
      await setDoc(doc(db, 'marks', markId), record);
      setEditingStudentId('');
      setSubjectObtained({});
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `marks/${markId}`);
    }
  };

  const togglePublishExam = async (exam: Examination) => {
    const nextPublished = !exam.published;
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'examinations', exam.id), {
        published: nextPublished,
        status: nextPublished ? 'completed' : 'ongoing',
      });
      marks
        .filter((m) => m.examId === exam.id)
        .forEach((m) => {
          batch.update(doc(db, 'marks', m.id), {
            published: nextPublished,
            updatedAt: new Date().toISOString(),
          });
        });
      await batch.commit();
      if (selectedExam?.id === exam.id) {
        setSelectedExam({ ...exam, published: nextPublished });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `examinations/${exam.id}`);
    }
  };

  const visibleExams = canEdit ? exams : exams.filter((e) => e.published);
  const visibleMarks = marks.filter(
    (m) =>
      (!selectedExam || m.examId === selectedExam.id) &&
      (canEdit || m.published) &&
      (!currentUser.linkedStudentId || m.studentId === currentUser.linkedStudentId)
  );

  const examClassStudents = selectedExam
    ? students.filter((s) => s.classId === selectedExam.classId && s.status === 'active')
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Examinations & Report Cards</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Configure exams, enter marks, compute grades automatically, and publish report cards safely.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white"
          >
            <Plus className="w-3.5 h-3.5" />
            Create Examination
          </button>
        )}
      </div>

      {/* Exam selector */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {visibleExams.length === 0 ? (
          <div className="col-span-3 p-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] text-sm text-slate-500">
            {canEdit
              ? 'No examinations created yet.'
              : 'No examination results have been published yet.'}
          </div>
        ) : (
          visibleExams.map((ex) => (
            <div
              key={ex.id}
              onClick={() => setSelectedExam(ex)}
              className={`p-4 rounded-xl border cursor-pointer transition-colors space-y-2 ${
                selectedExam?.id === ex.id
                  ? 'border-cyan-500 bg-cyan-50/40 dark:bg-blue-950/40'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono text-slate-500">{ex.className}</span>
                <span
                  className={`text-xs font-medium ${
                    ex.published ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600'
                  }`}
                >
                  {ex.published ? 'Published' : 'Draft / Unpublished'}
                </span>
              </div>
              <h3 className="font-semibold text-sm">{ex.title}</h3>
              <p className="text-xs text-slate-500 font-mono">
                {ex.startDate} → {ex.endDate}
              </p>
              {canEdit && (
                <button
                  type="button"
                  onClick={(ev) => {
                    ev.stopPropagation();
                    void togglePublishExam(ex);
                  }}
                  className="text-xs font-semibold text-blue-600 dark:text-cyan-400 hover:underline pt-1"
                >
                  {ex.published ? 'Unpublish Results' : 'Publish Results to Portals'}
                </button>
              )}
            </div>
          ))
        )}
      </div>

      {/* Marks Entry for Educators */}
      {canEdit && selectedExam && (
        <form
          onSubmit={handleSaveMarks}
          className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-semibold text-sm">Enter / Update Marks · {selectedExam.title}</h2>
            <select
              required
              value={editingStudentId}
              onChange={(e) => {
                setEditingStudentId(e.target.value);
                const existing = marks.find(
                  (m) => m.examId === selectedExam.id && m.studentId === e.target.value
                );
                if (existing) {
                  const map: Record<string, number> = {};
                  existing.scores.forEach((sc) => {
                    map[sc.subjectName] = sc.obtained;
                  });
                  setSubjectObtained(map);
                } else {
                  setSubjectObtained({});
                }
              }}
              className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value="">Select Student ({examClassStudents.length})</option>
              {examClassStudents.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} (Roll {s.rollNumber})
                </option>
              ))}
            </select>
          </div>

          {editingStudentId && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              {selectedExam.subjects.map((sub) => (
                <div key={sub.subjectName}>
                  <label className="block text-xs font-medium mb-1">
                    {sub.subjectName} (Max {sub.maxMarks})
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={sub.maxMarks}
                    required
                    value={subjectObtained[sub.subjectName] ?? ''}
                    onChange={(e) =>
                      setSubjectObtained((prev) => ({
                        ...prev,
                        [sub.subjectName]: Number(e.target.value),
                      }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                  />
                </div>
              ))}
              <button
                type="submit"
                className="px-4 py-2.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                Save & Calculate Grade
              </button>
            </div>
          )}
        </form>
      )}

      {/* Results & Report Cards Table */}
      <div className="bg-white dark:bg-[#0E1A2F] border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
        {visibleMarks.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No marks available for this selection.
          </div>
        ) : (
          <table className="w-full text-sm text-left">
            <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
              <tr>
                <th className="py-3 px-4 font-semibold">Student</th>
                <th className="py-3 px-4 font-semibold">Exam</th>
                <th className="py-3 px-4 font-semibold">Total</th>
                <th className="py-3 px-4 font-semibold">Percentage</th>
                <th className="py-3 px-4 font-semibold">Grade</th>
                <th className="py-3 px-4 font-semibold text-right">Report Card</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {visibleMarks.map((m) => (
                <tr key={m.id}>
                  <td className="py-3 px-4 font-medium">{m.studentName}</td>
                  <td className="py-3 px-4 text-xs">{m.examTitle}</td>
                  <td className="py-3 px-4 font-mono tabular-nums text-xs">
                    {m.totalObtained} / {m.totalMax}
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-xs">{m.percentage}%</td>
                  <td className="py-3 px-4 font-mono font-bold text-blue-600 dark:text-cyan-400">
                    {m.grade}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => setReportCard(m)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      View Report Card
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Create Exam Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="max-w-lg w-full bg-white dark:bg-[#0E1A2F] border border-slate-200 dark:border-slate-800 rounded-xl p-6 max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Create Examination</h2>
              <button type="button" onClick={() => setShowCreateModal(false)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleCreateExam} className="space-y-3">
              <div>
                <label className="block text-xs font-medium mb-1">Examination Title</label>
                <input
                  type="text"
                  required
                  placeholder="First Terminal Examination 2026"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Target Class</label>
                <select
                  required
                  value={classId}
                  onChange={(e) => setClassId(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="">Select Class</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} - {c.section}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Start Date</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">End Date</label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Subjects (Subject:MaxMarks:PassMarks, comma-separated)
                </label>
                <textarea
                  rows={2}
                  value={subjectsText}
                  onChange={(e) => setSubjectsText(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-blue-600 text-white text-xs font-semibold"
              >
                Save Examination
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Printable Report Card Modal */}
      {reportCard && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="max-w-xl w-full bg-white dark:bg-[#0E1A2F] border border-slate-200 dark:border-slate-800 rounded-xl p-6 max-h-[90vh] overflow-y-auto space-y-5">
            <div className="flex items-start justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <h2 className="text-lg font-bold">{school.name} — Academic Report Card</h2>
                <p className="text-xs text-slate-500">
                  {reportCard.examTitle} · Student: {reportCard.studentName} (Roll {reportCard.rollNumber || '—'})
                </p>
              </div>
              <button type="button" onClick={() => setReportCard(null)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                  <tr>
                    <th className="py-2 font-semibold">Subject</th>
                    <th className="py-2 font-semibold text-right">Full Marks</th>
                    <th className="py-2 font-semibold text-right">Pass Marks</th>
                    <th className="py-2 font-semibold text-right">Obtained</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {reportCard.scores.map((sc) => (
                    <tr key={sc.subjectName}>
                      <td className="py-2">{sc.subjectName}</td>
                      <td className="py-2 text-right font-mono tabular-nums">{sc.maxMarks}</td>
                      <td className="py-2 text-right font-mono tabular-nums">{sc.passMarks}</td>
                      <td className="py-2 text-right font-mono tabular-nums font-semibold">
                        {sc.obtained}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-800 text-sm">
              <div>
                Total: <span className="font-mono font-bold">{reportCard.totalObtained}/{reportCard.totalMax}</span>
              </div>
              <div>
                Percentage: <span className="font-mono font-bold">{reportCard.percentage}%</span>
              </div>
              <div>
                Grade: <span className="font-mono font-bold text-cyan-600">{reportCard.grade}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0A1628] text-white"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Report Card
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
