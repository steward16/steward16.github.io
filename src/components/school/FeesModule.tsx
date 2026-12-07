import React, { useState, useEffect } from 'react';
import { doc, setDoc, updateDoc } from 'firebase/firestore';
import { Plus, Download, CheckCircle2, Printer, X, ShieldCheck } from 'lucide-react';
import { db, auth, handleFirestoreError, OperationType } from '../../lib/firebase';
import { makeId, exportToCsv, fileToDataUrl } from '../../lib/stewardService';
import type {
  FeeStructure,
  Invoice,
  SchoolPayment,
  SchoolPaymentSettings,
  Student,
  SchoolClass,
  UserProfile,
  UserRole,
  SchoolSubscription,
} from '../../types/steward';

interface FeesModuleProps {
  schoolId: string;
  schoolName: string;
  subscription: SchoolSubscription | null;
  currentUser: UserProfile;
  role: UserRole;
  classes: SchoolClass[];
  students: Student[];
  feeStructures: FeeStructure[];
  invoices: Invoice[];
  schoolPayments: SchoolPayment[];
  paymentSettings: SchoolPaymentSettings | null;
}

export const FeesModule: React.FC<FeesModuleProps> = ({
  schoolId,
  schoolName,
  subscription,
  currentUser,
  role,
  classes,
  students,
  feeStructures,
  invoices,
  schoolPayments,
  paymentSettings,
}) => {
  const isFinance = ['school_admin', 'principal', 'accountant'].includes(role);
  const [tab, setTab] = useState<'invoices' | 'structures' | 'payments' | 'settings'>('invoices');

  // Fee structure form
  const [fsTitle, setFsTitle] = useState('');
  const [fsClassId, setFsClassId] = useState(classes[0]?.id || 'all');
  const [admissionFee, setAdmissionFee] = useState(0);
  const [tuitionFee, setTuitionFee] = useState(3500);
  const [examFee, setExamFee] = useState(500);
  const [transportFee, setTransportFee] = useState(0);
  const [otherFee, setOtherFee] = useState(0);
  const [frequency, setFrequency] = useState<FeeStructure['frequency']>('monthly');

  // Invoice generation
  const [genStructureId, setGenStructureId] = useState('');
  const [genStudentId, setGenStudentId] = useState('all_in_class');
  const [genDueDate, setGenDueDate] = useState(new Date().toISOString().slice(0, 10));

  // Parent / Student fee submission modal
  const [payInvoice, setPayInvoice] = useState<Invoice | null>(null);
  const [payMethod, setPayMethod] = useState<SchoolPayment['method']>('bank_transfer');
  const [payAmount, setPayAmount] = useState(0);
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');

  // Receipt modal
  const [receiptPayment, setReceiptPayment] = useState<SchoolPayment | null>(null);
  const [receiptSig, setReceiptSig] = useState('');

  // School payment settings state
  const [esewaEnabled, setEsewaEnabled] = useState(paymentSettings?.esewaEnabled ?? false);
  const [esewaMerchantCode, setEsewaMerchantCode] = useState(paymentSettings?.esewaMerchantCode ?? '');
  const [esewaDisplayName, setEsewaDisplayName] = useState(paymentSettings?.esewaDisplayName ?? schoolName);
  const [khaltiEnabled, setKhaltiEnabled] = useState(paymentSettings?.khaltiEnabled ?? false);
  const [khaltiMerchantName, setKhaltiMerchantName] = useState(paymentSettings?.khaltiMerchantName ?? schoolName);
  const [cardEnabled, setCardEnabled] = useState(paymentSettings?.cardEnabled ?? false);
  const [cardProviderNote, setCardProviderNote] = useState(paymentSettings?.cardProviderNote ?? '');
  const [bankTransferEnabled, setBankTransferEnabled] = useState(paymentSettings?.bankTransferEnabled ?? true);
  const [bankDetails, setBankDetails] = useState(paymentSettings?.bankDetails ?? '');
  const [manualQrEnabled, setManualQrEnabled] = useState(paymentSettings?.manualQrEnabled ?? false);
  const [manualQrImage, setManualQrImage] = useState(paymentSettings?.manualQrImage ?? '');
  const [manualQrInstructions, setManualQrInstructions] = useState(
    paymentSettings?.manualQrInstructions ?? ''
  );
  const [settingsSaved, setSettingsSaved] = useState(false);

  useEffect(() => {
    if (!paymentSettings) return;
    setEsewaEnabled(paymentSettings.esewaEnabled);
    setEsewaMerchantCode(paymentSettings.esewaMerchantCode || '');
    setEsewaDisplayName(paymentSettings.esewaDisplayName || schoolName);
    setKhaltiEnabled(paymentSettings.khaltiEnabled);
    setKhaltiMerchantName(paymentSettings.khaltiMerchantName || schoolName);
    setCardEnabled(paymentSettings.cardEnabled);
    setCardProviderNote(paymentSettings.cardProviderNote || '');
    setBankTransferEnabled(paymentSettings.bankTransferEnabled);
    setBankDetails(paymentSettings.bankDetails || '');
    setManualQrEnabled(paymentSettings.manualQrEnabled);
    setManualQrImage(paymentSettings.manualQrImage || '');
    setManualQrInstructions(paymentSettings.manualQrInstructions || '');
  }, [paymentSettings, schoolName]);

  if (subscription && !subscription.feeModuleEnabled && subscription.status !== 'trial') {
    return (
      <div className="p-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] space-y-2">
        <h2 className="text-lg font-bold">School Fee Management</h2>
        <p className="text-sm text-slate-500">
          Fee structures, student invoicing, and parent fee tracking require Professional or Enterprise.
        </p>
      </div>
    );
  }

  const handleCreateStructure = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fsTitle.trim()) return;
    const cls = classes.find((c) => c.id === fsClassId);
    const id = makeId('fs');
    const record: FeeStructure = {
      id,
      schoolId,
      title: fsTitle.trim(),
      classId: cls ? cls.id : 'all',
      className: cls ? `${cls.name} ${cls.section}` : 'All Classes',
      admissionFee: Number(admissionFee) || 0,
      tuitionFee: Number(tuitionFee) || 0,
      examFee: Number(examFee) || 0,
      transportFee: Number(transportFee) || 0,
      otherFee: Number(otherFee) || 0,
      currency: 'NPR',
      frequency,
      createdAt: new Date().toISOString(),
    };
    try {
      await setDoc(doc(db, 'feeStructures', id), record);
      setFsTitle('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `feeStructures/${id}`);
    }
  };

  const handleGenerateInvoices = async (e: React.FormEvent) => {
    e.preventDefault();
    const fs = feeStructures.find((f) => f.id === genStructureId);
    if (!fs) return;
    const items = [
      ...(fs.admissionFee > 0 ? [{ label: 'Admission Fee', amount: fs.admissionFee }] : []),
      ...(fs.tuitionFee > 0 ? [{ label: 'Tuition Fee', amount: fs.tuitionFee }] : []),
      ...(fs.examFee > 0 ? [{ label: 'Examination Fee', amount: fs.examFee }] : []),
      ...(fs.transportFee > 0 ? [{ label: 'Transport Fee', amount: fs.transportFee }] : []),
      ...(fs.otherFee > 0 ? [{ label: 'Other Charges', amount: fs.otherFee }] : []),
    ];
    const totalAmount = items.reduce((a, b) => a + b.amount, 0);
    if (totalAmount <= 0) return;

    const targetStudents =
      genStudentId === 'all_in_class'
        ? students.filter(
            (s) => s.status === 'active' && (fs.classId === 'all' || s.classId === fs.classId)
          )
        : students.filter((s) => s.id === genStudentId);

    const now = new Date().toISOString();
    try {
      for (const stu of targetStudents) {
        const id = makeId('inv');
        const inv: Invoice = {
          id,
          schoolId,
          invoiceNumber: `INV-${Date.now().toString().slice(-6)}-${stu.rollNumber}`,
          studentId: stu.id,
          studentName: stu.fullName,
          classId: stu.classId,
          guardianEmail: (stu.guardianEmail || '').trim().toLowerCase(),
          title: fs.title,
          items,
          totalAmount,
          paidAmount: 0,
          dueDate: genDueDate,
          status: 'unpaid',
          createdAt: now,
          updatedAt: now,
        };
        await setDoc(doc(db, 'invoices', id), inv);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'invoices');
    }
  };

  const handleSubmitFeePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payInvoice || payAmount <= 0 || !payRef.trim()) return;
    const id = makeId('spay');
    const now = new Date().toISOString();
    const record: SchoolPayment = {
      id,
      schoolId,
      invoiceId: payInvoice.id,
      invoiceNumber: payInvoice.invoiceNumber,
      studentId: payInvoice.studentId,
      studentName: payInvoice.studentName,
      amount: Number(payAmount),
      currency: 'NPR',
      method: payMethod,
      transactionRef: payRef.trim(),
      // Parents always enter pending_verification; only School Accountant/Admin verifies!
      status: isFinance && payMethod === 'cash' ? 'verified' : 'pending_verification',
      ...(isFinance && payMethod === 'cash'
        ? { receiptNumber: `RCP-${Date.now().toString().slice(-6)}`, verifiedByUid: currentUser.uid }
        : {}),
      paidByUid: currentUser.uid,
      notes: payNotes.trim(),
      createdAt: now,
    };

    try {
      await setDoc(doc(db, 'schoolPayments', id), record);
      if (record.status === 'verified') {
        const nextPaid = payInvoice.paidAmount + record.amount;
        const nextStatus = nextPaid >= payInvoice.totalAmount ? 'paid' : 'partial';
        await updateDoc(doc(db, 'invoices', payInvoice.id), {
          paidAmount: nextPaid,
          status: nextStatus,
          updatedAt: now,
        });
      }
      setPayInvoice(null);
      setPayRef('');
      setPayNotes('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `schoolPayments/${id}`);
    }
  };

  const handleVerifySchoolPayment = async (p: SchoolPayment, approve: boolean) => {
    const now = new Date().toISOString();
    const inv = invoices.find((i) => i.id === p.invoiceId);
    try {
      await updateDoc(doc(db, 'schoolPayments', p.id), {
        status: approve ? 'verified' : 'rejected',
        verifiedByUid: currentUser.uid,
        ...(approve ? { receiptNumber: `RCP-${Date.now().toString().slice(-6)}` } : {}),
      });
      if (approve && inv) {
        const nextPaid = inv.paidAmount + p.amount;
        const nextStatus = nextPaid >= inv.totalAmount ? 'paid' : 'partial';
        await updateDoc(doc(db, 'invoices', inv.id), {
          paidAmount: nextPaid,
          status: nextStatus,
          updatedAt: now,
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `schoolPayments/${p.id}`);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload: SchoolPaymentSettings = {
      schoolId,
      esewaEnabled,
      esewaMerchantCode: esewaMerchantCode.trim(),
      esewaDisplayName: esewaDisplayName.trim(),
      khaltiEnabled,
      khaltiMerchantName: khaltiMerchantName.trim(),
      cardEnabled,
      cardProviderNote: cardProviderNote.trim(),
      bankTransferEnabled,
      bankDetails: bankDetails.trim(),
      manualQrEnabled,
      manualQrImage,
      manualQrInstructions: manualQrInstructions.trim(),
      updatedAt: new Date().toISOString(),
    };
    try {
      await setDoc(doc(db, 'schoolPaymentSettings', schoolId), payload);
      setSettingsSaved(true);
      setTimeout(() => setSettingsSaved(false), 3000);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `schoolPaymentSettings/${schoolId}`);
    }
  };

  const openReceipt = async (p: SchoolPayment) => {
    setReceiptPayment(p);
    setReceiptSig('');
    try {
      const token = await auth.currentUser?.getIdToken();
      if (token && p.receiptNumber) {
        const res = await fetch('/api/payments/sign-receipt', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            receiptNumber: p.receiptNumber,
            paymentId: p.id,
            schoolId: p.schoolId,
            amount: p.amount,
            currency: p.currency,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as { verificationCode?: string };
          setReceiptSig(data.verificationCode || '');
        }
      }
    } catch {
      // Optional receipt hash
    }
  };

  const myEmailLower = (currentUser.email || '').trim().toLowerCase();
  const myStudentIds = new Set(
    students
      .filter(
        (s) =>
          (currentUser.linkedStudentId && s.id === currentUser.linkedStudentId) ||
          (s.userId && s.userId === currentUser.uid) ||
          (s.guardianEmail && s.guardianEmail.trim().toLowerCase() === myEmailLower)
      )
      .map((s) => s.id)
  );
  if (currentUser.linkedStudentId) {
    myStudentIds.add(currentUser.linkedStudentId);
  }

  const visibleInvoices = isFinance
    ? invoices
    : invoices.filter(
        (i) =>
          myStudentIds.has(i.studentId) ||
          (i.guardianEmail && i.guardianEmail.trim().toLowerCase() === myEmailLower)
      );

  const visiblePayments = isFinance
    ? schoolPayments
    : schoolPayments.filter(
        (p) => myStudentIds.has(p.studentId) || p.paidByUid === currentUser.uid
      );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">School Fee Management & Payments</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Student fee payments settle directly to {schoolName}&apos;s configured account (strictly separate from Steward billing).
          </p>
        </div>
        {isFinance && (
          <button
            type="button"
            onClick={() =>
              exportToCsv(
                `${schoolName.toLowerCase().replace(/\s+/g, '_')}_fee_report.csv`,
                visibleInvoices.map((i) => ({
                  InvoiceNumber: i.invoiceNumber,
                  Student: i.studentName,
                  Title: i.title,
                  TotalNPR: i.totalAmount,
                  PaidNPR: i.paidAmount,
                  Status: i.status,
                  DueDate: i.dueDate,
                }))
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700"
          >
            <Download className="w-3.5 h-3.5" />
            Export Financial CSV
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-900 rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setTab('invoices')}
          className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
            tab === 'invoices' ? 'bg-white dark:bg-slate-800 shadow-sm' : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Invoices ({visibleInvoices.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('payments')}
          className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
            tab === 'payments' ? 'bg-white dark:bg-slate-800 shadow-sm' : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Payment History ({visiblePayments.length})
        </button>
        {isFinance && (
          <>
            <button
              type="button"
              onClick={() => setTab('structures')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                tab === 'structures' ? 'bg-white dark:bg-slate-800 shadow-sm' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Fee Structures ({feeStructures.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('settings')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                tab === 'settings' ? 'bg-white dark:bg-slate-800 shadow-sm' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              School Payment Settings
            </button>
          </>
        )}
      </div>

      {tab === 'invoices' && (
        <div className="space-y-5">
          {isFinance && feeStructures.length > 0 && (
            <form
              onSubmit={handleGenerateInvoices}
              className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] flex flex-wrap items-end gap-3"
            >
              <div className="flex-1 min-w-[200px]">
                <label className="block text-xs font-medium mb-1">Fee Structure</label>
                <select
                  required
                  value={genStructureId}
                  onChange={(e) => setGenStructureId(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="">Select Fee Structure</option>
                  {feeStructures.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.title} ({f.className})
                    </option>
                  ))}
                </select>
              </div>
              <div className="min-w-[180px]">
                <label className="block text-xs font-medium mb-1">Assign To</label>
                <select
                  value={genStudentId}
                  onChange={(e) => setGenStudentId(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="all_in_class">All Active Students in Target Class</option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} ({s.studentCode})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Due Date</label>
                <input
                  type="date"
                  value={genDueDate}
                  onChange={(e) => setGenDueDate(e.target.value)}
                  className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold"
              >
                Generate Invoices
              </button>
            </form>
          )}

          <div className="bg-white dark:bg-[#0E1A2F] border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
            {visibleInvoices.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No fee invoices found.
              </div>
            ) : (
              <table className="w-full text-sm text-left">
                <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Invoice #</th>
                    <th className="py-3 px-4 font-semibold">Student</th>
                    <th className="py-3 px-4 font-semibold">Fee Title</th>
                    <th className="py-3 px-4 font-semibold">Total</th>
                    <th className="py-3 px-4 font-semibold">Paid</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {visibleInvoices.map((inv) => {
                    const balance = Math.max(0, inv.totalAmount - inv.paidAmount);
                    return (
                      <tr key={inv.id}>
                        <td className="py-3 px-4 font-mono text-xs">{inv.invoiceNumber}</td>
                        <td className="py-3 px-4 font-medium">{inv.studentName}</td>
                        <td className="py-3 px-4 text-xs">{inv.title}</td>
                        <td className="py-3 px-4 font-mono tabular-nums text-xs">
                          NPR {inv.totalAmount.toLocaleString()}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-xs">
                          NPR {inv.paidAmount.toLocaleString()}
                        </td>
                        <td className="py-3 px-4 text-xs capitalize font-semibold">
                          <span
                            className={
                              inv.status === 'paid'
                                ? 'text-emerald-600'
                                : inv.status === 'partial'
                                  ? 'text-amber-600'
                                  : 'text-rose-600'
                            }
                          >
                            {inv.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          {balance > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setPayInvoice(inv);
                                setPayAmount(balance);
                              }}
                              className="px-3 py-1 rounded-md bg-cyan-600 text-white text-xs font-semibold"
                            >
                              Record / Pay Fee
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {tab === 'structures' && isFinance && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleCreateStructure}
            className="lg:col-span-5 p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] space-y-3 h-fit"
          >
            <h2 className="font-semibold text-base">Create Fee Structure</h2>
            <input
              type="text"
              required
              placeholder="e.g., Grade 10 Monthly Tuition & Lab"
              value={fsTitle}
              onChange={(e) => setFsTitle(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                value={fsClassId}
                onChange={(e) => setFsClassId(e.target.value)}
                className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="all">All Classes</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.section}
                  </option>
                ))}
              </select>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as FeeStructure['frequency'])}
                className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="monthly">Monthly</option>
                <option value="term">Per Term</option>
                <option value="annual">Annual</option>
                <option value="one_time">One-Time</option>
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block mb-1">Admission (NPR)</label>
                <input
                  type="number"
                  value={admissionFee}
                  onChange={(e) => setAdmissionFee(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                />
              </div>
              <div>
                <label className="block mb-1">Monthly Tuition (NPR)</label>
                <input
                  type="number"
                  value={tuitionFee}
                  onChange={(e) => setTuitionFee(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                />
              </div>
              <div>
                <label className="block mb-1">Exam Fee (NPR)</label>
                <input
                  type="number"
                  value={examFee}
                  onChange={(e) => setExamFee(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                />
              </div>
              <div>
                <label className="block mb-1">Transport Fee (NPR)</label>
                <input
                  type="number"
                  value={transportFee}
                  onChange={(e) => setTransportFee(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                />
              </div>
              <div>
                <label className="block mb-1">Other Charges (NPR)</label>
                <input
                  type="number"
                  value={otherFee}
                  onChange={(e) => setOtherFee(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-blue-600 text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              Save Fee Structure
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {feeStructures.map((fs) => {
              const total = fs.admissionFee + fs.tuitionFee + fs.examFee + fs.transportFee + fs.otherFee;
              return (
                <div
                  key={fs.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] flex items-center justify-between gap-4"
                >
                  <div>
                    <h3 className="font-semibold text-sm">{fs.title}</h3>
                    <p className="text-xs text-slate-500">
                      {fs.className} · {fs.frequency}
                    </p>
                  </div>
                  <span className="font-mono font-bold text-sm">NPR {total.toLocaleString()}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'payments' && (
        <div className="bg-white dark:bg-[#0E1A2F] border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
              <tr>
                <th className="py-3 px-4 font-semibold">Invoice & Student</th>
                <th className="py-3 px-4 font-semibold">Method & Reference</th>
                <th className="py-3 px-4 font-semibold">Amount</th>
                <th className="py-3 px-4 font-semibold">Verification Status</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {visiblePayments.map((p) => (
                <tr key={p.id}>
                  <td className="py-3 px-4">
                    <div className="font-medium">{p.studentName}</div>
                    <div className="text-xs font-mono text-slate-500">{p.invoiceNumber}</div>
                  </td>
                  <td className="py-3 px-4 text-xs">
                    <div className="capitalize">{p.method.replace('_', ' ')}</div>
                    <div className="font-mono text-slate-500">{p.transactionRef}</div>
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-xs">
                    NPR {p.amount.toLocaleString()}
                  </td>
                  <td className="py-3 px-4 text-xs capitalize font-semibold">
                    <span
                      className={
                        p.status === 'verified'
                          ? 'text-emerald-600'
                          : p.status === 'rejected'
                            ? 'text-rose-600'
                            : 'text-amber-600'
                      }
                    >
                      {p.status.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                    {isFinance && p.status === 'pending_verification' && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleVerifySchoolPayment(p, true)}
                          className="text-xs font-semibold text-emerald-600 hover:underline"
                        >
                          Verify
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleVerifySchoolPayment(p, false)}
                          className="text-xs font-semibold text-rose-600 hover:underline"
                        >
                          Reject
                        </button>
                      </>
                    )}
                    {p.status === 'verified' && (
                      <button
                        type="button"
                        onClick={() => void openReceipt(p)}
                        className="text-xs font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
                      >
                        Receipt
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'settings' && isFinance && (
        <form
          onSubmit={handleSaveSettings}
          className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] space-y-5 max-w-3xl"
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-base">{schoolName} Fee Collection Settings</h2>
              <p className="text-xs text-slate-500">
                Configure your school&apos;s own merchant accounts or bank/QR arrangements for parent fee payments.
              </p>
            </div>
            {settingsSaved && (
              <span className="text-xs font-semibold text-emerald-600 flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4" />
                Saved
              </span>
            )}
          </div>

          <div className="space-y-4 text-sm">
            <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2">
              <label className="flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={esewaEnabled}
                  onChange={(e) => setEsewaEnabled(e.target.checked)}
                />
                School eSewa Merchant Account
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <input
                  type="text"
                  placeholder="eSewa Merchant Code"
                  value={esewaMerchantCode}
                  onChange={(e) => setEsewaMerchantCode(e.target.value)}
                  className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                />
                <input
                  type="text"
                  placeholder="Display Account Name"
                  value={esewaDisplayName}
                  onChange={(e) => setEsewaDisplayName(e.target.value)}
                  className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
            </div>

            <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2">
              <label className="flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={khaltiEnabled}
                  onChange={(e) => setKhaltiEnabled(e.target.checked)}
                />
                School Khalti Merchant Account
              </label>
              <input
                type="text"
                placeholder="Khalti Merchant Display Name"
                value={khaltiMerchantName}
                onChange={(e) => setKhaltiMerchantName(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>

            <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2">
              <label className="flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={cardEnabled}
                  onChange={(e) => setCardEnabled(e.target.checked)}
                />
                Card Payment Gateway Arrangement
              </label>
              <input
                type="text"
                placeholder="Card gateway provider & merchant arrangement details"
                value={cardProviderNote}
                onChange={(e) => setCardProviderNote(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>

            <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2">
              <label className="flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={bankTransferEnabled}
                  onChange={(e) => setBankTransferEnabled(e.target.checked)}
                />
                School Bank Transfer Details
              </label>
              <textarea
                rows={2}
                placeholder="Bank Name, Account Name, Account Number, Branch..."
                value={bankDetails}
                onChange={(e) => setBankDetails(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>

            <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2">
              <label className="flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={manualQrEnabled}
                  onChange={(e) => setManualQrEnabled(e.target.checked)}
                />
                School Manual QR Payment
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) setManualQrImage(await fileToDataUrl(f, 180000));
                }}
                className="text-xs"
              />
              {manualQrImage && (
                <img
                  src={manualQrImage}
                  alt="School Fee QR"
                  className="w-32 h-32 object-contain border rounded-lg bg-white p-1"
                />
              )}
              <textarea
                rows={2}
                placeholder="Instructions for parents scanning this QR..."
                value={manualQrInstructions}
                onChange={(e) => setManualQrInstructions(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
          </div>

          <button
            type="submit"
            className="px-5 py-2.5 rounded-lg bg-blue-600 text-white text-xs font-semibold"
          >
            Save School Payment Settings
          </button>
        </form>
      )}

      {/* Parent / Accountant Payment Submission Modal */}
      {payInvoice && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="max-w-lg w-full bg-white dark:bg-[#0E1A2F] border border-slate-200 dark:border-slate-800 rounded-xl p-6 max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Pay School Fee · {payInvoice.invoiceNumber}</h2>
              <button type="button" onClick={() => setPayInvoice(null)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              {payInvoice.studentName} · {payInvoice.title} · Payable directly to {schoolName}. Non-cash submissions remain Pending Verification until confirmed by the School Accountant.
            </p>
            {paymentSettings?.bankTransferEnabled && paymentSettings.bankDetails && (
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900 text-xs">
                <span className="font-semibold">Bank Account:</span> {paymentSettings.bankDetails}
              </div>
            )}
            {paymentSettings?.manualQrEnabled && paymentSettings.manualQrImage && (
              <div className="flex items-center gap-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-900">
                <img
                  src={paymentSettings.manualQrImage}
                  alt="School QR"
                  className="w-20 h-20 object-contain bg-white rounded p-1"
                />
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {paymentSettings.manualQrInstructions}
                </p>
              </div>
            )}
            <form onSubmit={handleSubmitFeePayment} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Payment Method</label>
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as SchoolPayment['method'])}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="bank_transfer">Bank Transfer (Manual Verify)</option>
                    <option value="manual_qr">School Manual QR (Manual Verify)</option>
                    <option value="esewa">School eSewa Reference (Manual Verify)</option>
                    <option value="khalti">School Khalti Reference (Manual Verify)</option>
                    <option value="card">Card Reference (Manual Verify)</option>
                    {isFinance && <option value="cash">Cash Counter</option>}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Amount (NPR)</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={payAmount}
                    onChange={(e) => setPayAmount(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Transaction / Voucher Reference ID</label>
                <input
                  type="text"
                  required
                  placeholder="Enter bank/wallet reference ID"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                />
              </div>
              <input
                type="text"
                placeholder="Notes (optional)"
                value={payNotes}
                onChange={(e) => setPayNotes(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-blue-600 text-white text-xs font-semibold"
              >
                {isFinance && payMethod === 'cash'
                  ? 'Record Verified Cash Receipt'
                  : 'Submit for School Accountant Verification'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Official School Fee Receipt Modal */}
      {receiptPayment && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white dark:bg-[#0E1A2F] border border-slate-200 dark:border-slate-800 rounded-xl p-6 max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h2 className="font-bold text-base">{schoolName}</h2>
                <p className="text-xs text-slate-500">Official School Fee Receipt</p>
              </div>
              <button type="button" onClick={() => setReceiptPayment(null)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Receipt No</span>
                <span className="font-mono font-semibold">{receiptPayment.receiptNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Student</span>
                <span className="font-medium">{receiptPayment.studentName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Invoice</span>
                <span className="font-mono">{receiptPayment.invoiceNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Method / Ref</span>
                <span className="font-mono">
                  {receiptPayment.method} · {receiptPayment.transactionRef}
                </span>
              </div>
              <div className="flex justify-between text-sm font-bold pt-2 border-t border-slate-200 dark:border-slate-800">
                <span>Amount Paid</span>
                <span className="font-mono">NPR {receiptPayment.amount.toLocaleString()}</span>
              </div>
              {receiptSig && (
                <div className="pt-2 flex items-center gap-1.5 text-emerald-600 font-mono text-[11px]">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Verification Code: {receiptSig}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-[#0A1628] text-white text-xs font-semibold"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Receipt
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
