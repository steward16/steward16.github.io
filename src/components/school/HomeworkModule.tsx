import React, { useState } from 'react';
import { doc, setDoc, updateDoc } from 'firebase/firestore';
import { Plus, CheckCircle2, FileText } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { makeId, fileToDataUrl } from '../../lib/stewardService';
import type {
  Homework,
  AssignmentSubmission,
  SchoolClass,
  UserProfile,
  UserRole,
} from '../../types/steward';

interface HomeworkModuleProps {
  schoolId: string;
  currentUser: UserProfile;
  role: UserRole;
  classes: SchoolClass[];
  homework: Homework[];
  submissions: AssignmentSubmission[];
}

export const HomeworkModule: React.FC<HomeworkModuleProps> = ({
  schoolId,
  currentUser,
  role,
  classes,
  homework,
  submissions,
}) => {
  const isEducator = ['school_admin', 'principal', 'teacher'].includes(role);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [classId, setClassId] = useState(classes[0]?.id || '');
  const [subjectName, setSubjectName] = useState('');
  const [dueDate, setDueDate] = useState(new Date().toISOString().slice(0, 10));
  const [attachmentName, setAttachmentName] = useState('');
  const [attachmentDataUrl, setAttachmentDataUrl] = useState('');

  // Student submission state
  const [activeHomeworkId, setActiveHomeworkId] = useState('');
  const [submissionText, setSubmissionText] = useState('');
  const [subFileName, setSubFileName] = useState('');
  const [subFileUrl, setSubFileUrl] = useState('');

  // Teacher review state
  const [feedbackMap, setFeedbackMap] = useState<Record<string, string>>({});

  const handleFile = async (
    e: React.ChangeEvent<HTMLInputElement>,
    setName: (n: string) => void,
    setUrl: (u: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setName(file.name);
    const dataUrl = await fileToDataUrl(file, 150000);
    setUrl(dataUrl);
  };

  const handleCreateHomework = async (e: React.FormEvent) => {
    e.preventDefault();
    const cls = classes.find((c) => c.id === classId);
    if (!cls || !title.trim()) return;
    const id = makeId('hw');
    const record: Homework = {
      id,
      schoolId,
      title: title.trim(),
      description: description.trim(),
      classId: cls.id,
      className: `${cls.name} ${cls.section}`,
      subjectName: subjectName.trim(),
      dueDate,
      ...(attachmentName ? { attachmentName, attachmentDataUrl } : {}),
      teacherUid: currentUser.uid,
      teacherName: currentUser.displayName,
      createdAt: new Date().toISOString(),
    };
    try {
      await setDoc(doc(db, 'homework', id), record);
      setTitle('');
      setDescription('');
      setSubjectName('');
      setAttachmentName('');
      setAttachmentDataUrl('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `homework/${id}`);
    }
  };

  const handleStudentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeHomeworkId || !submissionText.trim()) return;
    const id = makeId('subm');
    const record: AssignmentSubmission = {
      id,
      schoolId,
      homeworkId: activeHomeworkId,
      studentId: currentUser.linkedStudentId || currentUser.uid,
      studentName: currentUser.displayName,
      studentUid: currentUser.uid,
      submissionText: submissionText.trim(),
      ...(subFileName ? { fileName: subFileName, fileDataUrl: subFileUrl } : {}),
      status: 'submitted',
      submittedAt: new Date().toISOString(),
    };
    try {
      await setDoc(doc(db, 'assignments', id), record);
      setActiveHomeworkId('');
      setSubmissionText('');
      setSubFileName('');
      setSubFileUrl('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `assignments/${id}`);
    }
  };

  const handleReview = async (sub: AssignmentSubmission, nextStatus: 'reviewed' | 'completed') => {
    const feedback = feedbackMap[sub.id] ?? sub.feedback ?? 'Reviewed';
    try {
      await updateDoc(doc(db, 'assignments', sub.id), {
        status: nextStatus,
        feedback,
        reviewedAt: new Date().toISOString(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `assignments/${sub.id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Homework & Assignments</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Assign classwork with files and deadlines, collect student submissions, and provide feedback.
        </p>
      </div>

      {isEducator && (
        <form
          onSubmit={handleCreateHomework}
          className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] space-y-4"
        >
          <h2 className="font-semibold text-base">Create Homework Assignment</h2>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              type="text"
              required
              placeholder="Assignment title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="sm:col-span-2 px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
            <select
              required
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value="">Select Class</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} - {c.section}
                </option>
              ))}
            </select>
            <input
              type="date"
              required
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              placeholder="Subject name"
              value={subjectName}
              onChange={(e) => setSubjectName(e.target.value)}
              className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
            <input
              type="file"
              onChange={(e) => void handleFile(e, setAttachmentName, setAttachmentDataUrl)}
              className="sm:col-span-2 text-xs self-center"
            />
          </div>
          <textarea
            rows={2}
            required
            placeholder="Instructions for students..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" />
            Publish Homework
          </button>
        </form>
      )}

      {/* Homework List */}
      <div className="space-y-4">
        {homework.length === 0 ? (
          <div className="p-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] text-sm text-slate-500">
            No homework assignments posted yet.
          </div>
        ) : (
          homework.map((hw) => {
            const hwSubmissions = submissions.filter((s) => s.homeworkId === hw.id);
            const mySubmission = hwSubmissions.find((s) => s.studentUid === currentUser.uid);

            return (
              <div
                key={hw.id}
                className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs text-slate-500">
                      {hw.className} · {hw.subjectName} · Teacher: {hw.teacherName}
                    </p>
                    <h3 className="text-base font-semibold mt-0.5">{hw.title}</h3>
                  </div>
                  <span className="text-xs font-mono text-amber-600 dark:text-amber-400">
                    Due {hw.dueDate}
                  </span>
                </div>

                <p className="text-sm text-slate-600 dark:text-slate-300">{hw.description}</p>

                {hw.attachmentDataUrl && (
                  <a
                    href={hw.attachmentDataUrl}
                    download={hw.attachmentName || 'assignment-file'}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    Download {hw.attachmentName}
                  </a>
                )}

                {role === 'student' && !mySubmission && (
                  <div className="pt-2">
                    {activeHomeworkId === hw.id ? (
                      <form onSubmit={handleStudentSubmit} className="space-y-2 border-t border-slate-100 dark:border-slate-800 pt-3">
                        <textarea
                          rows={2}
                          required
                          placeholder="Write your answer or notes..."
                          value={submissionText}
                          onChange={(e) => setSubmissionText(e.target.value)}
                          className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <input
                            type="file"
                            onChange={(e) => void handleFile(e, setSubFileName, setSubFileUrl)}
                            className="text-xs"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => setActiveHomeworkId('')}
                              className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-cyan-600 text-white"
                            >
                              Submit Assignment
                            </button>
                          </div>
                        </div>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setActiveHomeworkId(hw.id)}
                        className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 text-white"
                      >
                        Submit Work
                      </button>
                    )}
                  </div>
                )}

                {mySubmission && (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs space-y-1">
                    <p className="font-semibold text-emerald-600">
                      Status: {mySubmission.status} · Submitted {mySubmission.submittedAt.slice(0, 10)}
                    </p>
                    {mySubmission.feedback && (
                      <p className="text-slate-600 dark:text-slate-300">
                        Teacher feedback: {mySubmission.feedback}
                      </p>
                    )}
                  </div>
                )}

                {isEducator && hwSubmissions.length > 0 && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                    <p className="text-xs font-semibold text-slate-500">
                      Student Submissions ({hwSubmissions.length})
                    </p>
                    {hwSubmissions.map((sub) => (
                      <div
                        key={sub.id}
                        className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900/70 space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold">{sub.studentName}</span>
                          <span className="capitalize font-mono">{sub.status}</span>
                        </div>
                        <p className="text-slate-600 dark:text-slate-300">{sub.submissionText}</p>
                        {sub.fileDataUrl && (
                          <a
                            href={sub.fileDataUrl}
                            download={sub.fileName || 'submission'}
                            className="text-blue-600 underline"
                          >
                            {sub.fileName}
                          </a>
                        )}
                        <div className="flex flex-wrap gap-2 pt-1">
                          <input
                            type="text"
                            placeholder="Add teacher feedback..."
                            value={feedbackMap[sub.id] ?? sub.feedback ?? ''}
                            onChange={(e) =>
                              setFeedbackMap((prev) => ({ ...prev, [sub.id]: e.target.value }))
                            }
                            className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                          />
                          <button
                            type="button"
                            onClick={() => void handleReview(sub, 'completed')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-emerald-600 text-white font-semibold"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Mark Completed
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
