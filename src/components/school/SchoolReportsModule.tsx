import React from 'react';
import { Download } from 'lucide-react';
import { exportToCsv } from '../../lib/stewardService';
import type {
  School,
  Student,
  StaffMember,
  SchoolClass,
  AttendanceRecord,
  ExamMark,
  Invoice,
} from '../../types/steward';

interface SchoolReportsModuleProps {
  school: School;
  classes: SchoolClass[];
  students: Student[];
  staff: StaffMember[];
  attendance: AttendanceRecord[];
  marks: ExamMark[];
  invoices: Invoice[];
  onExportJsonBackup?: () => void;
}

export const SchoolReportsModule: React.FC<SchoolReportsModuleProps> = ({
  school,
  classes,
  students,
  staff,
  attendance,
  marks,
  invoices,
  onExportJsonBackup,
}) => {
  const totalInvoiced = invoices.reduce((a, b) => a + b.totalAmount, 0);
  const totalPaid = invoices.reduce((a, b) => a + b.paidAmount, 0);
  const avgExamPercent =
    marks.length > 0
      ? Math.round((marks.reduce((a, b) => a + b.percentage, 0) / marks.length) * 10) / 10
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">School Reports & Analytics</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Real-time class distribution, attendance, examination, and financial statistics for {school.name}.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              exportToCsv(
                `${school.slug}_class_summary.csv`,
                classes.map((c) => {
                  const clsStudents = students.filter((s) => s.classId === c.id);
                  const clsInvoices = invoices.filter((i) => i.classId === c.id);
                  return {
                    Class: `${c.name} ${c.section}`,
                    Students: clsStudents.length,
                    InvoicedNPR: clsInvoices.reduce((a, b) => a + b.totalAmount, 0),
                    CollectedNPR: clsInvoices.reduce((a, b) => a + b.paidAmount, 0),
                  };
                })
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Download className="w-3.5 h-3.5" />
            Class Summary CSV
          </button>
          <button
            type="button"
            onClick={() =>
              exportToCsv(
                `${school.slug}_invoices_backup.csv`,
                invoices.map((inv) => ({
                  InvoiceNumber: inv.invoiceNumber,
                  Student: inv.studentName,
                  Title: inv.title,
                  TotalNPR: inv.totalAmount,
                  PaidNPR: inv.paidAmount,
                  Status: inv.status,
                  DueDate: inv.dueDate,
                }))
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Download className="w-3.5 h-3.5" />
            Invoices CSV
          </button>
          {onExportJsonBackup && (
            <button
              type="button"
              onClick={onExportJsonBackup}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white"
            >
              <Download className="w-3.5 h-3.5" />
              Full JSON Backup
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F]">
          <p className="text-xs text-slate-500">Total Active Students</p>
          <p className="text-2xl font-bold font-mono tabular-nums mt-1">
            {students.filter((s) => s.status === 'active').length}
          </p>
        </div>
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F]">
          <p className="text-xs text-slate-500">Active Teachers & Staff</p>
          <p className="text-2xl font-bold font-mono tabular-nums mt-1">
            {staff.filter((s) => s.status === 'active').length}
          </p>
        </div>
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F]">
          <p className="text-xs text-slate-500">Average Exam Score</p>
          <p className="text-2xl font-bold font-mono tabular-nums mt-1">{avgExamPercent}%</p>
        </div>
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F]">
          <p className="text-xs text-slate-500">Fee Collection Ratio</p>
          <p className="text-2xl font-bold font-mono tabular-nums mt-1">
            {totalInvoiced > 0 ? `${Math.round((totalPaid / totalInvoiced) * 100)}%` : '0%'}
          </p>
        </div>
      </div>

      <div className="bg-white dark:bg-[#0E1A2F] border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
            <tr>
              <th className="py-3 px-4 font-semibold">Class & Section</th>
              <th className="py-3 px-4 font-semibold">Enrolled Students</th>
              <th className="py-3 px-4 font-semibold">Attendance Entries</th>
              <th className="py-3 px-4 font-semibold">Invoiced</th>
              <th className="py-3 px-4 font-semibold">Collected</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {classes.map((c) => {
              const clsStu = students.filter((s) => s.classId === c.id && s.status === 'active');
              const clsAtt = attendance.filter((a) => a.classId === c.id);
              const clsInv = invoices.filter((i) => i.classId === c.id);
              const invSum = clsInv.reduce((a, b) => a + b.totalAmount, 0);
              const paidSum = clsInv.reduce((a, b) => a + b.paidAmount, 0);
              return (
                <tr key={c.id}>
                  <td className="py-3 px-4 font-medium">
                    {c.name} ({c.section})
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums">{clsStu.length}</td>
                  <td className="py-3 px-4 font-mono tabular-nums">{clsAtt.length}</td>
                  <td className="py-3 px-4 font-mono tabular-nums text-xs">
                    NPR {invSum.toLocaleString()}
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-xs">
                    NPR {paidSum.toLocaleString()}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
