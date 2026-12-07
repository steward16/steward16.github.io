import React, { useState, useEffect } from 'react';
import { doc, setDoc, writeBatch } from 'firebase/firestore';
import { CreditCard, QrCode, CheckCircle2, AlertCircle, Printer, X, Lock, Clock, Sparkles } from 'lucide-react';
import { db, auth, handleFirestoreError, OperationType } from '../../lib/firebase';
import { makeId, fileToDataUrl, normalizeTransactionId } from '../../lib/stewardService';
import { computeFestivalPricing, getEffectiveFestivalState } from '../../lib/festivals';
import type {
  School,
  SchoolSubscription,
  SubscriptionPlan,
  SubscriptionOrder,
  SubscriptionPayment,
  StewardPaymentProviderConfig,
  UserProfile,
  GatewayStatusResponse,
  FestivalConfig,
} from '../../types/steward';

interface SubscriptionModuleProps {
  school: School;
  currentUser: UserProfile;
  subscription: SchoolSubscription | null;
  plans: SubscriptionPlan[];
  orders: SubscriptionOrder[];
  payments: SubscriptionPayment[];
  providerConfig: StewardPaymentProviderConfig;
  festivalConfig?: FestivalConfig | null;
}

export const SubscriptionModule: React.FC<SubscriptionModuleProps> = ({
  school,
  currentUser,
  subscription,
  plans,
  orders,
  payments,
  providerConfig,
  festivalConfig,
}) => {
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('monthly');
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlan | null>(null);
  const [activeOrder, setActiveOrder] = useState<SubscriptionOrder | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'esewa_manual_qr' | 'card_gateway'>('esewa_manual_qr');
  const [txId, setTxId] = useState('');
  const [submittedAmountStr, setSubmittedAmountStr] = useState('');
  const [proofUrl, setProofUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [gatewayStatus, setGatewayStatus] = useState<GatewayStatusResponse | null>(null);
  const [receiptView, setReceiptView] = useState<SubscriptionPayment | null>(null);

  const festival = getEffectiveFestivalState(festivalConfig);
  const cardReady = Boolean(
    providerConfig.cardGatewayEnabled && gatewayStatus?.cardGatewayConfigured
  );

  useEffect(() => {
    void fetch('/api/payments/gateway-status')
      .then((r) => r.json())
      .then((d: GatewayStatusResponse) => setGatewayStatus(d))
      .catch(() => setGatewayStatus(null));
  }, []);

  const handleStartOrder = async (plan: SubscriptionPlan, method: 'esewa_manual_qr' | 'card_gateway') => {
    setErrorMsg('');
    setFeedbackMsg('');

    if (method === 'card_gateway' && !cardReady) {
      setErrorMsg(
        'Debit and credit card payments are not configured yet. Please complete your NPR subscription using eSewa Manual QR.'
      );
      return;
    }

    setSelectedPlan(plan);
    setPaymentMethod(method);
    const baseAmountNpr = billingCycle === 'monthly' ? plan.monthlyPriceNpr : plan.annualPriceNpr;
    const pricing = computeFestivalPricing(baseAmountNpr, festival.discountPercent);
    const amountNpr = pricing.finalAmountNpr;
    const now = new Date().toISOString();
    const orderId = makeId('ord');
    const order: SubscriptionOrder = {
      id: orderId,
      schoolId: school.id,
      schoolName: school.name,
      planId: plan.id,
      planCode: plan.code,
      planName: plan.name,
      billingCycle,
      amountNpr,
      ...(pricing.discountPercent > 0
        ? {
            baseAmountNpr: pricing.baseAmountNpr,
            discountPercent: pricing.discountPercent,
            festivalId: festival.festivalId,
            festivalName: festival.festivalName,
          }
        : {}),
      currency: 'NPR',
      paymentMethod: method,
      status: 'pending',
      createdByUid: currentUser.uid,
      createdAt: now,
      updatedAt: now,
    };

    try {
      await setDoc(doc(db, 'subscriptionOrders', orderId), order);
      setActiveOrder(order);
      setSubmittedAmountStr(String(amountNpr));
      setTxId('');
      setProofUrl('');

      if (method === 'card_gateway') {
        const token = await auth.currentUser?.getIdToken();
        const res = await fetch('/api/payments/card/create-checkout', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token || ''}`,
          },
          body: JSON.stringify({
            orderId,
            schoolId: school.id,
            planId: plan.id,
            amountNpr,
            currency: 'NPR',
          }),
        });
        const data = (await res.json()) as { checkoutUrl?: string; error?: string };
        if (!res.ok || !data.checkoutUrl) {
          setErrorMsg(
            data.error ||
              'Debit/Credit Card payments are not configured yet. Please use eSewa Manual QR payment.'
          );
          return;
        }
        window.location.assign(data.checkoutUrl);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `subscriptionOrders/${orderId}`);
    }
  };

  const handleSubmitManualQrProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrder) return;
    setErrorMsg('');

    const cleanTx = txId.trim();
    const normTx = normalizeTransactionId(cleanTx);
    if (cleanTx.length < 4 || normTx.length < 4) {
      setErrorMsg('Please enter a valid eSewa Transaction ID / Reference Code (at least 4 characters).');
      return;
    }

    const paidAmount = Number(submittedAmountStr);
    if (!Number.isFinite(paidAmount) || paidAmount <= 0) {
      setErrorMsg('Please enter the valid NPR amount paid via eSewa.');
      return;
    }

    if (!proofUrl) {
      setErrorMsg('Please upload your eSewa payment screenshot proof.');
      return;
    }

    // Prevent duplicate transaction ID submissions within school records
    const duplicateInSchool = payments.some(
      (p) =>
        (p.status === 'pending_verification' || p.status === 'approved') &&
        normalizeTransactionId(p.transactionId) === normTx
    );
    if (duplicateInSchool) {
      setErrorMsg(
        `Transaction ID "${cleanTx}" has already been submitted or approved. Duplicate transaction IDs are not permitted.`
      );
      return;
    }

    // Ensure order has not already been submitted
    const liveOrder = orders.find((o) => o.id === activeOrder.id);
    if (liveOrder && liveOrder.status !== 'pending') {
      setErrorMsg('This payment order already has a submitted verification request.');
      return;
    }

    setSubmitting(true);
    const now = new Date().toISOString();
    const paymentId = makeId('subpay');
    const payment: SubscriptionPayment = {
      id: paymentId,
      schoolId: activeOrder.schoolId,
      schoolName: school.name,
      orderId: activeOrder.id,
      planId: activeOrder.planId,
      planName: activeOrder.planName,
      billingCycle: activeOrder.billingCycle,
      amountNpr: activeOrder.amountNpr,
      expectedAmountNpr: activeOrder.amountNpr,
      submittedAmountNpr: paidAmount,
      ...(typeof activeOrder.baseAmountNpr === 'number'
        ? { baseAmountNpr: activeOrder.baseAmountNpr }
        : {}),
      ...(typeof activeOrder.discountPercent === 'number'
        ? { discountPercent: activeOrder.discountPercent }
        : {}),
      ...(activeOrder.festivalId ? { festivalId: activeOrder.festivalId } : {}),
      ...(activeOrder.festivalName ? { festivalName: activeOrder.festivalName } : {}),
      currency: 'NPR',
      method: 'esewa_manual_qr',
      transactionId: cleanTx,
      normalizedTransactionId: normTx,
      proofImageDataUrl: proofUrl,
      status: 'pending_verification',
      submittedByUid: currentUser.uid,
      createdAt: now,
    };

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'subscriptionPayments', paymentId), payment);
      batch.update(doc(db, 'subscriptionOrders', activeOrder.id), {
        status: 'pending_verification',
        updatedAt: now,
      });
      batch.set(doc(db, 'pendingTransactionIds', normTx), {
        normalizedTransactionId: normTx,
        transactionId: cleanTx,
        paymentId,
        schoolId: activeOrder.schoolId,
        submittedByUid: currentUser.uid,
        createdAt: now,
      });
      await batch.commit();

      setActiveOrder(null);
      setSelectedPlan(null);
      setTxId('');
      setSubmittedAmountStr('');
      setProofUrl('');
      setFeedbackMsg(
        'Your eSewa payment proof has been submitted and is Pending verification by VisionLance Super Admin. Your subscription remains unchanged until the admin verifies receipt in VisionLance’s eSewa account.'
      );
    } catch (err) {
      const code = (err as { code?: string } | null)?.code;
      if (code === 'permission-denied') {
        setErrorMsg(
          `Transaction ID "${cleanTx}" was rejected because it already exists in Steward records or lacks verification permission. Please double-check your unique eSewa Transaction ID.`
        );
      } else {
        handleFirestoreError(err, OperationType.CREATE, `subscriptionPayments/${paymentId}`);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Steward Subscription & Billing</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Manage your school&apos;s Steward SaaS plan payable to VisionLance.
        </p>
      </div>

      {/* Current Subscription Summary */}
      {subscription && (
        <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1A2F] grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div>
            <p className="text-xs text-slate-500">Current Plan</p>
            <p className="text-base font-bold mt-0.5">{subscription.planName}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Status</p>
            <p className="text-base font-bold capitalize mt-0.5 text-cyan-600 dark:text-cyan-400">
              {subscription.status.replace('_', ' ')}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Limits</p>
            <p className="text-sm font-mono mt-0.5">
              {subscription.maxStudents} students · {subscription.maxTeachers} staff
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Valid Until</p>
            <p className="text-sm font-mono mt-0.5">{subscription.expiresAt.slice(0, 10)}</p>
          </div>
        </div>
      )}

      {festival.active && festival.bannerEnabled && (
        <div
          className={`p-4 rounded-xl border ${festival.theme.bannerBgClass} ${festival.theme.bannerBorderClass} ${festival.theme.bannerTextClass} flex flex-wrap items-center justify-between gap-3`}
        >
          <div className="flex items-center gap-3">
            <Sparkles className="w-5 h-5 shrink-0" />
            <div>
              <p className="text-sm font-bold">
                {festival.theme.symbol} {festival.festivalName}
              </p>
              <p className="text-xs opacity-90">{festival.bannerText}</p>
            </div>
          </div>
          {festival.discountPercent > 0 && (
            <span className="text-xs font-bold shrink-0">
              · {festival.discountPercent}% Festival Savings Applied
            </span>
          )}
        </div>
      )}

      {feedbackMsg && (
        <div className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-sm flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
          <span>{feedbackMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="p-4 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-sm flex items-start gap-3">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Plan Selection */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-base">Select or Renew Subscription Plan</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Every new school begins with a 7-day trial. Plan pricing and limits are configured in NPR.
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-900 rounded-lg">
            <button
              type="button"
              onClick={() => setBillingCycle('monthly')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                billingCycle === 'monthly'
                  ? 'bg-white dark:bg-slate-800 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle('annual')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                billingCycle === 'annual'
                  ? 'bg-white dark:bg-slate-800 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Annual
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {plans.filter((p) => p.active).map((plan) => {
            const basePrice = billingCycle === 'monthly' ? plan.monthlyPriceNpr : plan.annualPriceNpr;
            const pricing = computeFestivalPricing(basePrice, festival.discountPercent);
            return (
              <div
                key={plan.id}
                className={`p-5 rounded-xl border bg-white dark:bg-[#0E1A2F] flex flex-col justify-between space-y-5 ${
                  festival.active && festival.discountPercent > 0
                    ? festival.theme.cardAccentClass
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-lg font-bold">{plan.name}</h3>
                      <p className="text-xs text-slate-500 mt-0.5">{plan.tagline}</p>
                    </div>
                    {festival.active && pricing.discountPercent > 0 && (
                      <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 shrink-0">
                        -{pricing.discountPercent}%
                      </span>
                    )}
                  </div>
                  <div className="space-y-0.5">
                    {pricing.discountPercent > 0 && (
                      <div className="text-xs font-mono text-slate-400 line-through">
                        NPR {pricing.baseAmountNpr.toLocaleString()} /{billingCycle}
                      </div>
                    )}
                    <div className="text-2xl font-bold font-mono tabular-nums">
                      NPR {pricing.finalAmountNpr.toLocaleString()}{' '}
                      <span className="text-xs font-normal text-slate-500">/{billingCycle}</span>
                    </div>
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                    {plan.features.map((f, idx) => (
                      <li key={idx}>· {f}</li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-2 pt-2">
                  {providerConfig.esewaQrEnabled ? (
                    <button
                      type="button"
                      onClick={() => void handleStartOrder(plan, 'esewa_manual_qr')}
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                    >
                      <QrCode className="w-4 h-4" />
                      Pay via eSewa Manual QR
                    </button>
                  ) : (
                    <p className="text-xs text-slate-400 text-center">eSewa QR currently disabled</p>
                  )}

                  <button
                    type="button"
                    onClick={() => void handleStartOrder(plan, 'card_gateway')}
                    disabled={!cardReady}
                    className={`w-full inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-semibold border ${
                      cardReady
                        ? 'bg-[#0A1628] text-white border-[#0A1628]'
                        : 'border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/50 cursor-not-allowed opacity-75'
                    }`}
                  >
                    {cardReady ? <CreditCard className="w-4 h-4" /> : <Lock className="w-3.5 h-3.5" />}
                    {cardReady
                      ? `Pay with Card (${gatewayStatus?.providerName})`
                      : 'Debit / Credit Card (Not Available Yet)'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* eSewa Manual QR Checkout Modal */}
      {activeOrder && paymentMethod === 'esewa_manual_qr' && selectedPlan && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="max-w-lg w-full bg-white dark:bg-[#0E1A2F] border border-slate-200 dark:border-slate-800 rounded-xl p-6 max-h-[90vh] overflow-y-auto space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">eSewa Manual QR Subscription Payment</h2>
              <button type="button" onClick={() => setActiveOrder(null)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-900 text-xs space-y-1">
              <p>
                <span className="text-slate-500">Order ID:</span>{' '}
                <span className="font-mono">{activeOrder.id}</span>
              </p>
              <p>
                <span className="text-slate-500">School:</span> {school.name}
              </p>
              <p>
                <span className="text-slate-500">Plan:</span> {activeOrder.planName} ({activeOrder.billingCycle})
              </p>
              <p className="text-sm font-bold pt-1">
                Expected Amount (Locked):{' '}
                <span className="font-mono text-emerald-600 dark:text-emerald-400">
                  NPR {activeOrder.amountNpr.toLocaleString()}
                </span>
              </p>
            </div>

            <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 space-y-3 text-center">
              <p className="text-xs font-semibold">{providerConfig.esewaAccountName}</p>
              {providerConfig.esewaQrImageDataUrl || '/assets/aistudio/IMG_20261202_190043_f000d38b.png' ? (
                <img
                  src={providerConfig.esewaQrImageDataUrl || '/assets/aistudio/IMG_20261202_190043_f000d38b.png'}
                  alt="VisionLance eSewa QR"
                  className="w-52 h-52 mx-auto object-contain bg-[#1c2329] p-2 rounded-lg border border-slate-700"
                />
              ) : null}
              <p className="text-xs text-slate-600 dark:text-slate-300 text-left">
                {providerConfig.esewaInstructions}
              </p>
            </div>

            <form onSubmit={handleSubmitManualQrProof} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    eSewa Transaction ID / Reference Code
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., 08ABC92XYZ"
                    value={txId}
                    onChange={(e) => setTxId(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Amount Paid on eSewa (NPR)
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={submittedAmountStr}
                    onChange={(e) => setSubmittedAmountStr(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                  />
                </div>
              </div>

              {submittedAmountStr &&
                Number(submittedAmountStr) !== activeOrder.amountNpr && (
                  <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs">
                    Note: The entered amount (NPR {Number(submittedAmountStr).toLocaleString()}) does not match the expected plan amount (NPR {activeOrder.amountNpr.toLocaleString()}). Super Admin will flag and review this mismatch.
                  </div>
                )}

              <div>
                <label className="block text-xs font-medium mb-1">Upload Payment Proof Screenshot</label>
                <input
                  type="file"
                  accept="image/*"
                  required
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    try {
                      setProofUrl(await fileToDataUrl(f, 200000));
                    } catch (err) {
                      setErrorMsg(err instanceof Error ? err.message : 'Proof image too large.');
                    }
                  }}
                  className="text-xs"
                />
                {proofUrl && (
                  <img
                    src={proofUrl}
                    alt="Uploaded eSewa proof preview"
                    className="mt-2 max-h-36 rounded-lg border border-slate-200 dark:border-slate-700 object-contain"
                  />
                )}
              </div>
              <p className="text-[11px] text-slate-500">
                Your subscription does not activate automatically upon upload. VisionLance Super Admin must first confirm receipt in VisionLance&apos;s official eSewa account.
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
              >
                {submitting ? 'Submitting Proof...' : 'Submit Payment Proof for Verification'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Payment & Order History */}
      <div className="space-y-3">
        <h2 className="font-semibold text-base">Subscription Payment History</h2>
        <div className="bg-white dark:bg-[#0E1A2F] border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
          {payments.length === 0 && orders.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No subscription payment requests submitted yet.
            </div>
          ) : (
            <table className="w-full text-sm text-left">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                <tr>
                  <th className="py-3 px-4 font-semibold">Plan &amp; Order</th>
                  <th className="py-3 px-4 font-semibold">Transaction &amp; Date</th>
                  <th className="py-3 px-4 font-semibold">Amount</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {payments.map((p) => {
                  const expectedAmt = p.expectedAmountNpr ?? p.amountNpr;
                  const statusLabel =
                    p.status === 'pending_verification'
                      ? 'Pending'
                      : p.status === 'approved'
                        ? 'Approved'
                        : p.status === 'rejected'
                          ? 'Rejected'
                          : 'Failed';
                  return (
                    <tr key={p.id}>
                      <td className="py-3 px-4">
                        <div className="font-medium">
                          {p.planName} ({p.billingCycle})
                        </div>
                        <div className="text-[11px] font-mono text-slate-500">{p.orderId}</div>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <div>{p.method === 'esewa_manual_qr' ? 'eSewa Manual QR' : 'Card Gateway'}</div>
                        <div className="font-mono text-slate-500">{p.transactionId}</div>
                        <div className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                          <Clock className="w-3 h-3" />
                          {p.createdAt.slice(0, 16).replace('T', ' ')}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs">
                        <div>Expected: NPR {expectedAmt.toLocaleString()}</div>
                        {typeof p.submittedAmountNpr === 'number' && p.submittedAmountNpr !== expectedAmt && (
                          <div className="text-amber-600 dark:text-amber-400">
                            Submitted: NPR {p.submittedAmountNpr.toLocaleString()}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <span
                          className={`inline-block px-2 py-0.5 rounded font-semibold ${
                            p.status === 'approved'
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                              : p.status === 'rejected' || p.status === 'failed'
                                ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                                : 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                          }`}
                        >
                          {statusLabel}
                        </span>
                        {p.reviewNote && (
                          <div className="text-[11px] text-slate-500 mt-1 max-w-xs">{p.reviewNote}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {p.status === 'approved' && p.receiptNumber ? (
                          <button
                            type="button"
                            onClick={() => setReceiptView(p)}
                            className="text-xs font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
                          >
                            {p.receiptNumber}
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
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

      {/* Receipt Modal */}
      {receiptView && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white dark:bg-[#0E1A2F] border border-slate-200 dark:border-slate-800 rounded-xl p-6 max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h2 className="font-bold text-base">VisionLance — Steward Receipt</h2>
                <p className="text-xs text-slate-500">Official Subscription Tax/Billing Receipt</p>
              </div>
              <button type="button" onClick={() => setReceiptView(null)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Receipt No</span>
                <span className="font-mono font-semibold">{receiptView.receiptNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">School</span>
                <span className="font-medium">{receiptView.schoolName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Plan</span>
                <span>
                  {receiptView.planName} ({receiptView.billingCycle})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Transaction Ref</span>
                <span className="font-mono">{receiptView.transactionId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Verified By</span>
                <span>{receiptView.reviewedByEmail || 'VisionLance Billing'}</span>
              </div>
              <div className="flex justify-between text-sm font-bold pt-2 border-t border-slate-200 dark:border-slate-800">
                <span>Total Paid</span>
                <span className="font-mono">NPR {receiptView.amountNpr.toLocaleString()}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-[#0A1628] text-white text-xs font-semibold"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Subscription Receipt
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
