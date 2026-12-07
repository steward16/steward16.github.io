import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  KeyRound,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowLeft,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  UserCheck,
  Copy,
} from 'lucide-react';
import { auth, googleProvider, signInWithPopup } from '../lib/firebase';
import type { SuperAdminSessionState } from '../types/steward';
import { StewardFullLogo, StewardMark } from './StewardLogo';

interface SuperAdminAuthPageProps {
  initialGateToken?: string | null;
  onAuthenticated: (session: SuperAdminSessionState) => void;
  onBackToSite: () => void;
}

interface AdminBackendStatus {
  pinConfigured: boolean;
  pinViaEnv: boolean;
  initialAdminConfigured: boolean;
  adminCount: number;
  inactivityTimeoutMinutes: number;
}

export const SuperAdminAuthPage: React.FC<SuperAdminAuthPageProps> = ({
  initialGateToken = null,
  onAuthenticated,
  onBackToSite,
}) => {
  const [status, setStatus] = useState<AdminBackendStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [gateToken, setGateToken] = useState<string | null>(initialGateToken);

  // PIN gate / first-run PIN setup
  const [pinInput, setPinInput] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [showPin, setShowPin] = useState(false);

  // Super Admin login / initial setup / forgot password
  const [viewMode, setViewMode] = useState<'login' | 'forgot'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Forgot password verification
  const [recoveryKeyInput, setRecoveryKeyInput] = useState('');
  const [newResetPassword, setNewResetPassword] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [verifyViaGoogle, setVerifyViaGoogle] = useState(false);

  // One-time recovery key display after initial setup or password reset
  const [issuedRecoveryKey, setIssuedRecoveryKey] = useState('');
  const [pendingSession, setPendingSession] = useState<SuperAdminSessionState | null>(null);
  const [copiedRecovery, setCopiedRecovery] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const fetchStatus = async () => {
    setLoadingStatus(true);
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch('/api/superadmin/status', { signal: controller.signal });
      const data = (await res.json()) as AdminBackendStatus;
      setStatus(data);
    } catch {
      setErrorMsg('Unable to reach Steward Super Admin backend. Please retry.');
    } finally {
      window.clearTimeout(timer);
      setLoadingStatus(false);
    }
  };

  useEffect(() => {
    void fetchStatus();
  }, []);

  const handleClaimInitialPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (pinInput.trim().length < 6) {
      setErrorMsg('Admin PIN must be at least 6 characters.');
      return;
    }
    if (pinInput !== pinConfirm) {
      setErrorMsg('Admin PINs do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/superadmin/setup-pin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: pinInput.trim() }),
      });
      const data = (await res.json()) as { gateToken?: string; error?: string };
      if (!res.ok || !data.gateToken) {
        setErrorMsg(data.error || 'Could not configure Admin PIN.');
        return;
      }
      setGateToken(data.gateToken);
      setPinInput('');
      setPinConfirm('');
      await fetchStatus();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to configure Admin PIN.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/superadmin/verify-pin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: pinInput.trim() }),
      });
      const data = (await res.json()) as {
        verified?: boolean;
        gateToken?: string;
        error?: string;
        needsSetup?: boolean;
      };
      if (!res.ok || !data.gateToken) {
        if (data.needsSetup) await fetchStatus();
        setErrorMsg(data.error || 'Incorrect Admin Access PIN.');
        return;
      }
      setGateToken(data.gateToken);
      setPinInput('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'PIN verification failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleInitialAdminSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gateToken) return;
    setErrorMsg('');
    if (password.length < 8) {
      setErrorMsg('Super Admin password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/superadmin/setup-initial', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gateToken,
          name: name.trim(),
          email: email.trim(),
          password,
        }),
      });
      const data = (await res.json()) as {
        sessionToken?: string;
        expiresAt?: string;
        recoveryKey?: string;
        admin?: SuperAdminSessionState['admin'];
        inactivityTimeoutMinutes?: number;
        error?: string;
      };
      if (!res.ok || !data.sessionToken || !data.admin) {
        setErrorMsg(data.error || 'Failed to provision initial Super Admin.');
        return;
      }
      const nextSession: SuperAdminSessionState = {
        token: data.sessionToken,
        expiresAt: data.expiresAt || '',
        inactivityTimeoutMinutes: data.inactivityTimeoutMinutes || 15,
        admin: data.admin,
      };
      if (data.recoveryKey) {
        setIssuedRecoveryKey(data.recoveryKey);
        setPendingSession(nextSession);
      } else {
        onAuthenticated(nextSession);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Initial setup failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSuperAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gateToken) return;
    setErrorMsg('');
    setInfoMsg('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/superadmin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gateToken,
          email: email.trim(),
          password,
        }),
      });
      const data = (await res.json()) as {
        sessionToken?: string;
        expiresAt?: string;
        admin?: SuperAdminSessionState['admin'];
        inactivityTimeoutMinutes?: number;
        error?: string;
      };
      if (!res.ok || !data.sessionToken || !data.admin) {
        if (res.status === 401 && data.error?.includes('PIN')) {
          setGateToken(null);
        }
        setErrorMsg(data.error || 'Authentication failed.');
        return;
      }
      onAuthenticated({
        token: data.sessionToken,
        expiresAt: data.expiresAt || '',
        inactivityTimeoutMinutes: data.inactivityTimeoutMinutes || 15,
        admin: data.admin,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    if (!email.trim() || newResetPassword.length < 8) {
      setErrorMsg('Enter your registered Super Admin email and a new 8+ character password.');
      return;
    }
    setSubmitting(true);
    try {
      let firebaseIdToken: string | undefined;
      if (verifyViaGoogle) {
        const cred = await signInWithPopup(auth, googleProvider);
        firebaseIdToken = await cred.user.getIdToken();
      }
      const res = await fetch('/api/superadmin/forgot-password/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          recoveryKey: recoveryKeyInput.trim() || undefined,
          gateToken: gateToken || undefined,
          firebaseIdToken,
          newPassword: newResetPassword,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        recoveryKey?: string;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || 'Password reset verification failed.');
        return;
      }
      setInfoMsg(
        data.recoveryKey
          ? `Password updated! Save your new Recovery Key securely: ${data.recoveryKey}`
          : data.message || 'Password updated successfully.'
      );
      setRecoveryKeyInput('');
      setNewResetPassword('');
      setViewMode('login');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Password reset failed.');
    } finally {
      setSubmitting(false);
    }
  };

  // Show one-time recovery key backup screen after initial setup
  if (issuedRecoveryKey && pendingSession) {
    return (
      <div className="min-h-screen bg-[#071120] text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-[#0E1A2F] border border-cyan-500/40 rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-3">
            <StewardMark size={34} />
            <div>
              <h1 className="text-xl font-bold font-display">Save Your Super Admin Recovery Key</h1>
              <p className="text-xs text-slate-400">
                Shown once for secure backend password recovery. Keep this offline in a safe place.
              </p>
            </div>
          </div>
          <div className="p-4 rounded-xl bg-[#071120] border border-slate-700 flex items-center justify-between gap-3">
            <code className="text-base font-mono font-bold text-cyan-400 tracking-wide">
              {issuedRecoveryKey}
            </code>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(issuedRecoveryKey);
                setCopiedRecovery(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold"
            >
              <Copy className="w-3.5 h-3.5" />
              {copiedRecovery ? 'Copied' : 'Copy'}
            </button>
          </div>
          <button
            type="button"
            onClick={() => onAuthenticated(pendingSession)}
            className="w-full py-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
          >
            I Have Saved This Key — Enter Super Admin Console
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#071120] text-slate-100 flex flex-col">
      <header className="border-b border-slate-800 bg-[#0A1628] px-6 py-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <StewardMark size={30} />
            <span className="font-bold text-base font-display">Steward · Admin Portal</span>
          </div>
          <button
            type="button"
            onClick={onBackToSite}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-cyan-400"
          >
            <ArrowLeft className="w-4 h-4" />
            Return to Home
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#0E1A2F] border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6 shadow-xl">
          <StewardFullLogo className="w-48 mx-auto h-auto" />

          {errorMsg && (
            <div className="p-3.5 rounded-lg bg-rose-950/60 border border-rose-800 text-rose-200 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}
          {infoMsg && (
            <div className="p-3.5 rounded-lg bg-emerald-950/60 border border-emerald-800 text-emerald-200 text-xs flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{infoMsg}</span>
            </div>
          )}

          {loadingStatus ? (
            <p className="text-center text-sm text-slate-400 py-8">Checking backend security status...</p>
          ) : !gateToken ? (
            status?.pinConfigured ? (
              <form onSubmit={handleVerifyPin} className="space-y-4">
                <div className="text-center space-y-1">
                  <h1 className="text-lg font-bold font-display">Admin Portal</h1>
                  <p className="text-xs text-slate-400">
                    Enter the VisionLance Admin Access PIN to unlock the Super Admin portal.
                  </p>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Admin Access PIN
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type={showPin ? 'text' : 'password'}
                      required
                      value={pinInput}
                      onChange={(e) => setPinInput(e.target.value)}
                      placeholder="Enter secret admin PIN"
                      className="w-full pl-9 pr-10 py-2.5 text-sm rounded-lg border border-slate-700 bg-[#071120] text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPin((s) => !s)}
                      aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-200"
                    >
                      {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {submitting ? 'Verifying PIN...' : 'Verify Admin PIN'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            ) : (
              <form onSubmit={handleClaimInitialPin} className="space-y-4">
                <div className="text-center space-y-1">
                  <h1 className="text-lg font-bold font-display">First-Run Admin PIN Setup</h1>
                  <p className="text-xs text-slate-400">
                    Claim your private Admin Entry PIN now (hashed on the server with scrypt). Once claimed, this setup locks automatically.
                  </p>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Set Admin Access PIN
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type={showPin ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={pinInput}
                      onChange={(e) => setPinInput(e.target.value)}
                      placeholder="Enter your chosen Admin PIN"
                      className="w-full pl-9 pr-10 py-2.5 text-sm rounded-lg border border-slate-700 bg-[#071120] text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPin((s) => !s)}
                      aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-200"
                    >
                      {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Confirm Admin Access PIN
                  </label>
                  <input
                    type={showPin ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={pinConfirm}
                    onChange={(e) => setPinConfirm(e.target.value)}
                    placeholder="Re-enter Admin PIN"
                    className="w-full px-3 py-2.5 text-sm rounded-lg border border-slate-700 bg-[#071120] text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-sm font-semibold disabled:opacity-60"
                >
                  {submitting ? 'Securing PIN...' : 'Claim & Lock Admin PIN'}
                </button>
              </form>
            )
          ) : !status?.initialAdminConfigured ? (
            <form onSubmit={handleInitialAdminSetup} className="space-y-4">
              <div className="text-center space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-400">
                  <ShieldCheck className="w-4 h-4" />
                  One-Time Initial Setup
                </div>
                <h1 className="text-lg font-bold font-display">Configure Owner Super Admin Account</h1>
                <p className="text-xs text-slate-400">
                  Create the primary Super Admin account on the backend. Public registration is disabled permanently once created.
                </p>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Owner Full Name</label>
                <div className="relative">
                  <UserCheck className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Grish Bhat"
                    className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border border-slate-700 bg-[#071120] text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Private Admin Email</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="owner@visionlance.com"
                    className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border border-slate-700 bg-[#071120] text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Password (min 8 characters)
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Strong private password"
                    className="w-full pl-9 pr-10 py-2.5 text-sm rounded-lg border border-slate-700 bg-[#071120] text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Confirm Password</label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat password"
                  className="w-full px-3 py-2.5 text-sm rounded-lg border border-slate-700 bg-[#071120] text-white"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-60"
              >
                {submitting ? 'Provisioning Owner Account...' : 'Create Initial Super Admin'}
              </button>
            </form>
          ) : viewMode === 'login' ? (
            <form onSubmit={handleSuperAdminLogin} className="space-y-4">
              <div className="text-center space-y-1">
                <h1 className="text-lg font-bold font-display">Admin Portal Sign In</h1>
                <p className="text-xs text-slate-400">
                  Authorized VisionLance platform operators only. Public registration is disabled.
                </p>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Private Email</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@visionlance.com"
                    className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border border-slate-700 bg-[#071120] text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
                  />
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-slate-300">Password</label>
                  <button
                    type="button"
                    onClick={() => {
                      setViewMode('forgot');
                      setErrorMsg('');
                      setInfoMsg('');
                    }}
                    className="text-xs font-semibold text-cyan-400 hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter Super Admin password"
                    className="w-full pl-9 pr-10 py-2.5 text-sm rounded-lg border border-slate-700 bg-[#071120] text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {submitting ? 'Signing In...' : 'Sign In to Super Admin'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          ) : (
            <form onSubmit={handleForgotPasswordReset} className="space-y-4">
              <div className="text-center space-y-1">
                <h1 className="text-lg font-bold font-display">Super Admin Password Reset</h1>
                <p className="text-xs text-slate-400">
                  Verify using your Recovery Key or authorized Google account ownership alongside the Admin PIN.
                </p>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Registered Admin Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@visionlance.com"
                  className="w-full px-3 py-2.5 text-sm rounded-lg border border-slate-700 bg-[#071120] text-white"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={verifyViaGoogle}
                  onChange={(e) => setVerifyViaGoogle(e.target.checked)}
                />
                Verify via matching Google Account popup instead of Recovery Key
              </label>
              {!verifyViaGoogle && (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Recovery Key</label>
                  <input
                    type="text"
                    required={!verifyViaGoogle}
                    value={recoveryKeyInput}
                    onChange={(e) => setRecoveryKeyInput(e.target.value)}
                    placeholder="STW-REC-..."
                    className="w-full px-3 py-2.5 text-sm rounded-lg border border-slate-700 bg-[#071120] text-white font-mono"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">New Password (min 8 chars)</label>
                <div className="relative">
                  <input
                    type={showResetPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={newResetPassword}
                    onChange={(e) => setNewResetPassword(e.target.value)}
                    placeholder="Enter new strong password"
                    className="w-full px-3 pr-10 py-2.5 text-sm rounded-lg border border-slate-700 bg-[#071120] text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetPassword((s) => !s)}
                    aria-label={showResetPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-200"
                  >
                    {showResetPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-sm font-semibold disabled:opacity-60"
              >
                {submitting ? 'Verifying & Resetting...' : 'Verify & Reset Password'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewMode('login');
                  setErrorMsg('');
                }}
                className="w-full py-2 text-xs text-slate-400 hover:text-white"
              >
                Back to Super Admin Sign In
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
};
