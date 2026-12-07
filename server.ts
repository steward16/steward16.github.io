import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load firebase-applet-config.json safely for token verification (no IAM required)
let firebaseProjectId = '';
try {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const rawCfg = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as { projectId?: string };
    firebaseProjectId = rawCfg.projectId || '';
  }
} catch {
  firebaseProjectId = '';
}

const adminApp = firebaseProjectId
  ? (getApps().length ? getApp() : initializeApp({ projectId: firebaseProjectId }))
  : null;

const RECEIPT_SIGNING_SECRET =
  process.env.STEWARD_RECEIPT_SIGNING_SECRET || crypto.randomBytes(32).toString('hex');
const SUPERADMIN_SESSION_SECRET =
  process.env.SUPERADMIN_SESSION_SECRET || crypto.randomBytes(32).toString('hex');

// Server-only salted hash store (no plaintext credentials stored)
const AUTH_STORE_PATH = path.resolve(__dirname, '.steward-auth.json');

interface StoredScryptHash {
  saltHex: string;
  hashHex: string;
}

interface StoredSuperAdminAccount {
  id: string;
  email: string;
  name: string;
  passwordHash: StoredScryptHash;
  recoveryHash: StoredScryptHash;
  status: 'active' | 'suspended';
  createdAt: string;
  createdBy: string;
  lastLoginAt?: string;
}

interface PlatformSettingsState {
  platformName: string;
  supportEmail: string;
  defaultCountry: string;
  defaultTrialDays: number;
  requireSchoolApproval: boolean;
  inactivityTimeoutMinutes: number;
  baseDomain: string;
  updatedAt: string;
}

interface SecurityEventRecord {
  id: string;
  type: string;
  actorEmail: string;
  details: string;
  success: boolean;
  ip: string;
  createdAt: string;
}

interface ServerAuthStore {
  pinHash?: StoredScryptHash;
  admins: StoredSuperAdminAccount[];
  platformSettings: PlatformSettingsState;
  securityEvents: SecurityEventRecord[];
}

const DEFAULT_PLATFORM_SETTINGS: PlatformSettingsState = {
  platformName: 'Steward by VisionLance',
  supportEmail: 'visionlance16@gmail.com',
  defaultCountry: 'Nepal',
  defaultTrialDays: 7,
  requireSchoolApproval: false,
  inactivityTimeoutMinutes: 15,
  baseDomain: 'steward.example',
  updatedAt: new Date().toISOString(),
};

function loadAuthStore(): ServerAuthStore {
  try {
    if (fs.existsSync(AUTH_STORE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(AUTH_STORE_PATH, 'utf-8')) as Partial<ServerAuthStore>;
      return {
        pinHash: parsed.pinHash,
        admins: Array.isArray(parsed.admins) ? parsed.admins : [],
        platformSettings: {
          ...DEFAULT_PLATFORM_SETTINGS,
          ...(parsed.platformSettings || {}),
          defaultCountry: 'Nepal',
        },
        securityEvents: Array.isArray(parsed.securityEvents) ? parsed.securityEvents : [],
      };
    }
  } catch {
    // Fallback to clean store
  }
  return {
    admins: [],
    platformSettings: { ...DEFAULT_PLATFORM_SETTINGS },
    securityEvents: [],
  };
}

function saveAuthStore(store: ServerAuthStore): void {
  store.securityEvents = store.securityEvents.slice(0, 200);
  fs.writeFileSync(AUTH_STORE_PATH, JSON.stringify(store, null, 2), { mode: 0o600 });
}

function hashSecret(secret: string): StoredScryptHash {
  const saltHex = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(secret, saltHex, 64);
  return { saltHex, hashHex: derived.toString('hex') };
}

function verifySecretHash(candidate: string, stored: StoredScryptHash): boolean {
  try {
    const derived = crypto.scryptSync(candidate, stored.saltHex, 64);
    const expected = Buffer.from(stored.hashHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function timingSafeCompareStrings(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function recordSecurityEvent(
  store: ServerAuthStore,
  event: Omit<SecurityEventRecord, 'id' | 'createdAt'>
): void {
  store.securityEvents.unshift({
    id: `sec_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    createdAt: new Date().toISOString(),
    ...event,
  });
  saveAuthStore(store);
}

interface SignedPayload {
  kind: 'gate' | 'super_session';
  jti: string;
  sub?: string;
  email?: string;
  name?: string;
  exp: number;
}

const revokedTokenJtis = new Set<string>();

function signToken(payload: SignedPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SUPERADMIN_SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string, expectedKind: 'gate' | 'super_session'): SignedPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', SUPERADMIN_SESSION_SECRET)
      .update(encoded)
      .digest('base64url');
    if (!timingSafeCompareStrings(sig, expectedSig)) return null;
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as SignedPayload;
    if (payload.kind !== expectedKind) return null;
    if (typeof payload.exp !== 'number' || Date.now() > payload.exp) return null;
    if (revokedTokenJtis.has(payload.jti)) return null;
    return payload;
  } catch {
    return null;
  }
}

interface CardGatewayConfig {
  configured: boolean;
  providerName: string;
  mode: 'unconfigured' | 'test' | 'live';
  merchantId: string;
  secretKey: string;
  webhookSecret: string;
  checkoutUrl: string;
}

function getCardGatewayConfig(): CardGatewayConfig {
  const providerName = (process.env.CARD_GATEWAY_PROVIDER_NAME || '').trim();
  const modeRaw = (process.env.CARD_GATEWAY_MODE || 'unconfigured').trim().toLowerCase();
  const merchantId = (process.env.CARD_GATEWAY_MERCHANT_ID || '').trim();
  const secretKey = (process.env.CARD_GATEWAY_SECRET_KEY || '').trim();
  const webhookSecret = (process.env.CARD_GATEWAY_WEBHOOK_SECRET || '').trim();
  const checkoutUrl = (process.env.CARD_GATEWAY_CHECKOUT_URL || '').trim();

  const mode: 'unconfigured' | 'test' | 'live' =
    modeRaw === 'live' ? 'live' : modeRaw === 'test' ? 'test' : 'unconfigured';

  const configured = Boolean(
    providerName &&
      merchantId &&
      secretKey &&
      webhookSecret &&
      checkoutUrl &&
      mode !== 'unconfigured'
  );

  return {
    configured,
    providerName: providerName || 'Nepal Card Payment Gateway',
    mode: configured ? mode : 'unconfigured',
    merchantId,
    secretKey,
    webhookSecret,
    checkoutUrl,
  };
}

// In-memory rate limiter for sensitive endpoints
const rateBucket = new Map<string, { count: number; resetAt: number }>();
function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    if (rateBucket.size > 2000) {
      for (const [k, v] of rateBucket.entries()) {
        if (now > v.resetAt) rateBucket.delete(k);
      }
    }
    const key = `${req.ip || 'unknown'}:${req.path}`;
    const entry = rateBucket.get(key);
    if (!entry || now > entry.resetAt) {
      rateBucket.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (entry.count >= maxRequests) {
      res.status(429).json({ error: 'Too many requests. Please wait a moment before retrying.' });
      return;
    }
    entry.count += 1;
    next();
  };
}

interface VerifiedCardTransaction {
  orderId: string;
  transactionId: string;
  schoolId: string;
  amountNpr: number;
  currency: string;
  status: 'paid' | 'failed' | 'cancelled' | 'pending';
  webhookEventId: string;
  verifiedAt: string;
}

const verifiedCardTransactions = new Map<string, VerifiedCardTransaction>();
const processedWebhookEvents = new Set<string>();

interface AuthenticatedRequest extends Request {
  authUser?: {
    uid: string;
    email?: string;
    emailVerified?: boolean;
  };
  superAdmin?: {
    id: string;
    email: string;
    name: string;
    jti: string;
    exp: number;
  };
}

async function requireFirebaseAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!adminApp) {
    res.status(503).json({ error: 'Firebase project configuration unavailable on server.' });
    return;
  }
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing Bearer authentication token.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: 'Empty authentication token.' });
    return;
  }
  try {
    const decoded = await getAuth(adminApp).verifyIdToken(token);
    req.authUser = {
      uid: decoded.uid,
      email: decoded.email,
      emailVerified: decoded.email_verified,
    };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

function requireSuperAdminSession(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing Super Admin session token.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const payload = verifyToken(token, 'super_session');
  if (!payload || !payload.sub || !payload.email) {
    res.status(401).json({ error: 'Super Admin session expired or invalid.' });
    return;
  }
  const store = loadAuthStore();
  const admin = store.admins.find((a) => a.id === payload.sub && a.status === 'active');
  if (!admin) {
    res.status(403).json({ error: 'Super Admin account is suspended or no longer authorized.' });
    return;
  }
  req.superAdmin = {
    id: admin.id,
    email: admin.email,
    name: admin.name,
    jti: payload.jti,
    exp: payload.exp,
  };
  next();
}

function verifyAdminPinAgainstServer(candidatePin: string, store: ServerAuthStore): {
  configured: boolean;
  valid: boolean;
} {
  const envPin = (process.env.STEWARD_ADMIN_PIN || '').trim();
  if (envPin) {
    return {
      configured: true,
      valid: timingSafeCompareStrings(candidatePin, envPin),
    };
  }
  if (store.pinHash) {
    return {
      configured: true,
      valid: verifySecretHash(candidatePin, store.pinHash),
    };
  }
  return { configured: false, valid: false };
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);

  app.use(
    express.json({
      limit: '1mb',
      verify: (req: Request & { rawBody?: Buffer }, _res, buf) => {
        req.rawBody = buf;
      },
    })
  );

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'steward-platform', timestamp: new Date().toISOString() });
  });

  // Publicly safe non-secret gateway readiness check
  app.get('/api/payments/gateway-status', (_req: Request, res: Response) => {
    const cfg = getCardGatewayConfig();
    const missingRequirements: string[] = [];
    if (!cfg.providerName || !process.env.CARD_GATEWAY_PROVIDER_NAME) {
      missingRequirements.push('CARD_GATEWAY_PROVIDER_NAME');
    }
    if (!cfg.merchantId) missingRequirements.push('CARD_GATEWAY_MERCHANT_ID');
    if (!cfg.secretKey) missingRequirements.push('CARD_GATEWAY_SECRET_KEY');
    if (!cfg.webhookSecret) missingRequirements.push('CARD_GATEWAY_WEBHOOK_SECRET');
    if (!cfg.checkoutUrl) missingRequirements.push('CARD_GATEWAY_CHECKOUT_URL');
    if (cfg.mode === 'unconfigured') missingRequirements.push('CARD_GATEWAY_MODE (test or live)');

    res.json({
      cardGatewayConfigured: cfg.configured,
      providerName: cfg.providerName,
      mode: cfg.mode,
      supportedCurrency: 'NPR',
      missingRequirements,
    });
  });

  // ---------------------------------------------------------------------------
  // Super Admin PIN Gate & Independent Backend Authentication Routes
  // ---------------------------------------------------------------------------

  app.get('/api/superadmin/status', (_req: Request, res: Response) => {
    const store = loadAuthStore();
    const envPinSet = Boolean((process.env.STEWARD_ADMIN_PIN || '').trim());
    const pinConfigured = envPinSet || Boolean(store.pinHash);
    res.json({
      pinConfigured,
      pinViaEnv: envPinSet,
      initialAdminConfigured: store.admins.length > 0,
      adminCount: store.admins.length,
      inactivityTimeoutMinutes: store.platformSettings.inactivityTimeoutMinutes || 15,
    });
  });

  // First-run PIN setup (locks permanently once claimed or when STEWARD_ADMIN_PIN env is set)
  app.post('/api/superadmin/setup-pin', rateLimit(10, 300_000), (req: Request, res: Response) => {
    const store = loadAuthStore();
    const envPinSet = Boolean((process.env.STEWARD_ADMIN_PIN || '').trim());
    if (envPinSet || store.pinHash) {
      res.status(403).json({ error: 'Admin Entry PIN is already configured.' });
      return;
    }
    const { pin } = req.body as { pin?: string };
    if (typeof pin !== 'string' || pin.trim().length < 6 || pin.trim().length > 128) {
      res.status(400).json({ error: 'Admin PIN must be between 6 and 128 characters.' });
      return;
    }
    store.pinHash = hashSecret(pin.trim());
    recordSecurityEvent(store, {
      type: 'ADMIN_PIN_CLAIMED',
      actorEmail: 'owner-setup',
      details: 'Initial Admin Entry PIN configured and locked via first-run backend setup.',
      success: true,
      ip: req.ip || 'unknown',
    });
    const gateToken = signToken({
      kind: 'gate',
      jti: crypto.randomBytes(12).toString('hex'),
      exp: Date.now() + 15 * 60_000,
    });
    res.json({ ok: true, gateToken });
  });

  // Verify Admin Entry PIN (used by Login Page Admin Option and /superadmin gate)
  app.post('/api/superadmin/verify-pin', rateLimit(12, 300_000), (req: Request, res: Response) => {
    const store = loadAuthStore();
    const { pin } = req.body as { pin?: string };
    if (typeof pin !== 'string' || !pin.trim()) {
      res.status(400).json({ error: 'Admin PIN is required.' });
      return;
    }
    const check = verifyAdminPinAgainstServer(pin.trim(), store);
    if (!check.configured) {
      res.status(428).json({ error: 'Admin PIN has not been claimed or configured yet.', needsSetup: true });
      return;
    }
    if (!check.valid) {
      recordSecurityEvent(store, {
        type: 'ADMIN_PIN_FAILED',
        actorEmail: 'unknown',
        details: 'Incorrect Admin Entry PIN attempt blocked.',
        success: false,
        ip: req.ip || 'unknown',
      });
      res.status(401).json({ error: 'Incorrect Admin Access PIN.' });
      return;
    }
    recordSecurityEvent(store, {
      type: 'ADMIN_PIN_VERIFIED',
      actorEmail: 'admin-gate',
      details: 'Admin Access PIN verified to open /superadmin portal.',
      success: true,
      ip: req.ip || 'unknown',
    });
    const gateToken = signToken({
      kind: 'gate',
      jti: crypto.randomBytes(12).toString('hex'),
      exp: Date.now() + 15 * 60_000,
    });
    res.json({ verified: true, gateToken });
  });

  // One-time Initial Super Admin Account creation (requires verified gateToken & 0 existing admins)
  app.post('/api/superadmin/setup-initial', rateLimit(8, 300_000), (req: Request, res: Response) => {
    const store = loadAuthStore();
    if (store.admins.length > 0) {
      res.status(403).json({
        error: 'Initial Super Admin account already exists. Public registration is disabled.',
      });
      return;
    }

    const { gateToken, name, email, password } = req.body as {
      gateToken?: string;
      name?: string;
      email?: string;
      password?: string;
    };

    const verifiedGate = typeof gateToken === 'string' ? verifyToken(gateToken, 'gate') : null;
    if (!verifiedGate) {
      res.status(401).json({ error: 'Verified Admin Access PIN session is required for initial setup.' });
      return;
    }

    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const cleanName = typeof name === 'string' ? name.trim() : '';
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      res.status(400).json({ error: 'A valid private administrator email is required.' });
      return;
    }
    if (!cleanName || cleanName.length < 2) {
      res.status(400).json({ error: 'Administrator name is required.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 8) {
      res.status(400).json({ error: 'Super Admin password must be at least 8 characters.' });
      return;
    }

    const recoveryKey = `STW-REC-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    const adminId = `sa_${crypto.randomBytes(8).toString('hex')}`;
    const now = new Date().toISOString();

    const newAdmin: StoredSuperAdminAccount = {
      id: adminId,
      email: cleanEmail,
      name: cleanName,
      passwordHash: hashSecret(password),
      recoveryHash: hashSecret(recoveryKey),
      status: 'active',
      createdAt: now,
      createdBy: 'initial-setup',
      lastLoginAt: now,
    };

    store.admins.push(newAdmin);
    recordSecurityEvent(store, {
      type: 'INITIAL_SUPERADMIN_CREATED',
      actorEmail: cleanEmail,
      details: `Initial Super Admin account (${cleanEmail}) provisioned via secure backend setup.`,
      success: true,
      ip: req.ip || 'unknown',
    });

    const timeoutMs = (store.platformSettings.inactivityTimeoutMinutes || 15) * 60_000;
    const exp = Date.now() + Math.max(timeoutMs, 15 * 60_000) * 4;
    const sessionToken = signToken({
      kind: 'super_session',
      jti: crypto.randomBytes(16).toString('hex'),
      sub: newAdmin.id,
      email: newAdmin.email,
      name: newAdmin.name,
      exp,
    });

    res.status(201).json({
      sessionToken,
      expiresAt: new Date(exp).toISOString(),
      recoveryKey,
      admin: {
        id: newAdmin.id,
        email: newAdmin.email,
        name: newAdmin.name,
        status: newAdmin.status,
        createdAt: newAdmin.createdAt,
      },
      inactivityTimeoutMinutes: store.platformSettings.inactivityTimeoutMinutes || 15,
    });
  });

  // Super Admin Login (Private Email + Password verified on backend)
  app.post('/api/superadmin/login', rateLimit(10, 300_000), (req: Request, res: Response) => {
    const store = loadAuthStore();
    const { email, password, gateToken } = req.body as {
      email?: string;
      password?: string;
      gateToken?: string;
    };

    const verifiedGate = typeof gateToken === 'string' ? verifyToken(gateToken, 'gate') : null;
    if (!verifiedGate) {
      res.status(401).json({ error: 'Verify Admin Access PIN before signing in.' });
      return;
    }

    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!cleanEmail || typeof password !== 'string' || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const admin = store.admins.find((a) => a.email === cleanEmail);
    if (!admin || !verifySecretHash(password, admin.passwordHash)) {
      recordSecurityEvent(store, {
        type: 'SUPERADMIN_LOGIN_FAILED',
        actorEmail: cleanEmail || 'unknown',
        details: 'Failed Super Admin email/password login attempt.',
        success: false,
        ip: req.ip || 'unknown',
      });
      res.status(401).json({ error: 'Invalid Super Admin email or password.' });
      return;
    }

    if (admin.status !== 'active') {
      recordSecurityEvent(store, {
        type: 'SUPERADMIN_SUSPENDED_BLOCKED',
        actorEmail: cleanEmail,
        details: 'Blocked login attempt for suspended Super Admin account.',
        success: false,
        ip: req.ip || 'unknown',
      });
      res.status(403).json({ error: 'This Super Admin account is currently suspended.' });
      return;
    }

    admin.lastLoginAt = new Date().toISOString();
    recordSecurityEvent(store, {
      type: 'SUPERADMIN_LOGIN_SUCCESS',
      actorEmail: admin.email,
      details: `Super Admin signed into console (${admin.email}).`,
      success: true,
      ip: req.ip || 'unknown',
    });

    const timeoutMs = (store.platformSettings.inactivityTimeoutMinutes || 15) * 60_000;
    const exp = Date.now() + Math.max(timeoutMs, 15 * 60_000) * 4;
    const sessionToken = signToken({
      kind: 'super_session',
      jti: crypto.randomBytes(16).toString('hex'),
      sub: admin.id,
      email: admin.email,
      name: admin.name,
      exp,
    });

    res.json({
      sessionToken,
      expiresAt: new Date(exp).toISOString(),
      admin: {
        id: admin.id,
        email: admin.email,
        name: admin.name,
        status: admin.status,
        createdAt: admin.createdAt,
        lastLoginAt: admin.lastLoginAt,
      },
      inactivityTimeoutMinutes: store.platformSettings.inactivityTimeoutMinutes || 15,
    });
  });

  // Secure Super Admin Forgot-Password Reset (requires Recovery Key OR verified Admin PIN + Google Firebase ID token)
  app.post(
    '/api/superadmin/forgot-password/reset',
    rateLimit(8, 300_000),
    async (req: Request, res: Response) => {
      const store = loadAuthStore();
      const { email, recoveryKey, gateToken, firebaseIdToken, newPassword } = req.body as {
        email?: string;
        recoveryKey?: string;
        gateToken?: string;
        firebaseIdToken?: string;
        newPassword?: string;
      };

      const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
      if (!cleanEmail || typeof newPassword !== 'string' || newPassword.length < 8) {
        res.status(400).json({ error: 'Valid email and new password (8+ characters) are required.' });
        return;
      }

      const admin = store.admins.find((a) => a.email === cleanEmail && a.status === 'active');
      if (!admin) {
        res.status(404).json({ error: 'No active Super Admin account found for that email.' });
        return;
      }

      let authorized = false;

      if (typeof recoveryKey === 'string' && recoveryKey.trim()) {
        authorized = verifySecretHash(recoveryKey.trim(), admin.recoveryHash);
      }

      if (!authorized && typeof gateToken === 'string' && typeof firebaseIdToken === 'string' && adminApp) {
        const verifiedGate = verifyToken(gateToken, 'gate');
        if (verifiedGate) {
          try {
            const decoded = await getAuth(adminApp).verifyIdToken(firebaseIdToken);
            const fbEmail = (decoded.email || '').trim().toLowerCase();
            if (decoded.email_verified && fbEmail === cleanEmail) {
              authorized = true;
            }
          } catch {
            authorized = false;
          }
        }
      }

      if (!authorized) {
        recordSecurityEvent(store, {
          type: 'SUPERADMIN_RESET_DENIED',
          actorEmail: cleanEmail,
          details: 'Password reset failed verification checks.',
          success: false,
          ip: req.ip || 'unknown',
        });
        res.status(401).json({
          error:
            'Security verification failed. Provide the valid Recovery Key or verify matching Google account ownership with the Admin PIN.',
        });
        return;
      }

      const nextRecoveryKey = `STW-REC-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
      admin.passwordHash = hashSecret(newPassword);
      admin.recoveryHash = hashSecret(nextRecoveryKey);

      recordSecurityEvent(store, {
        type: 'SUPERADMIN_PASSWORD_RESET',
        actorEmail: admin.email,
        details: 'Super Admin password reset completed and recovery key rotated.',
        success: true,
        ip: req.ip || 'unknown',
      });

      res.json({
        ok: true,
        recoveryKey: nextRecoveryKey,
        message: 'Super Admin password updated and recovery key rotated.',
      });
    }
  );

  // Validate active Super Admin session
  app.get('/api/superadmin/session', requireSuperAdminSession, (req: AuthenticatedRequest, res: Response) => {
    const store = loadAuthStore();
    res.json({
      authenticated: true,
      admin: {
        id: req.superAdmin!.id,
        email: req.superAdmin!.email,
        name: req.superAdmin!.name,
      },
      inactivityTimeoutMinutes: store.platformSettings.inactivityTimeoutMinutes || 15,
    });
  });

  // Logout & revoke server session token
  app.post('/api/superadmin/logout', requireSuperAdminSession, (req: AuthenticatedRequest, res: Response) => {
    revokedTokenJtis.add(req.superAdmin!.jti);
    const store = loadAuthStore();
    recordSecurityEvent(store, {
      type: 'SUPERADMIN_LOGOUT',
      actorEmail: req.superAdmin!.email,
      details: `Super Admin session ended (${req.body?.reason || 'manual_logout'}).`,
      success: true,
      ip: req.ip || 'unknown',
    });
    res.json({ ok: true });
  });

  // List Super Admins (only accessible to authenticated Super Admin)
  app.get('/api/superadmin/admins', requireSuperAdminSession, (_req: AuthenticatedRequest, res: Response) => {
    const store = loadAuthStore();
    res.json({
      admins: store.admins.map((a) => ({
        id: a.id,
        email: a.email,
        name: a.name,
        status: a.status,
        createdAt: a.createdAt,
        createdBy: a.createdBy,
        lastLoginAt: a.lastLoginAt,
      })),
    });
  });

  // Authorize additional Super Admin account (only existing Super Admin can invoke)
  app.post('/api/superadmin/admins', requireSuperAdminSession, (req: AuthenticatedRequest, res: Response) => {
    const store = loadAuthStore();
    const { name, email, password } = req.body as {
      name?: string;
      email?: string;
      password?: string;
    };
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const cleanName = typeof name === 'string' ? name.trim() : '';

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      res.status(400).json({ error: 'Valid email is required.' });
      return;
    }
    if (!cleanName || cleanName.length < 2) {
      res.status(400).json({ error: 'Name is required.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 8) {
      res.status(400).json({ error: 'Initial password must be at least 8 characters.' });
      return;
    }
    if (store.admins.some((a) => a.email === cleanEmail)) {
      res.status(409).json({ error: 'An authorized Super Admin account already exists for that email.' });
      return;
    }

    const recoveryKey = `STW-REC-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    const newAdmin: StoredSuperAdminAccount = {
      id: `sa_${crypto.randomBytes(8).toString('hex')}`,
      email: cleanEmail,
      name: cleanName,
      passwordHash: hashSecret(password),
      recoveryHash: hashSecret(recoveryKey),
      status: 'active',
      createdAt: new Date().toISOString(),
      createdBy: req.superAdmin!.email,
    };
    store.admins.push(newAdmin);
    recordSecurityEvent(store, {
      type: 'SUPERADMIN_AUTHORIZED',
      actorEmail: req.superAdmin!.email,
      details: `Authorized additional Super Admin account: ${cleanEmail}.`,
      success: true,
      ip: req.ip || 'unknown',
    });

    res.status(201).json({
      admin: {
        id: newAdmin.id,
        email: newAdmin.email,
        name: newAdmin.name,
        status: newAdmin.status,
        createdAt: newAdmin.createdAt,
        createdBy: newAdmin.createdBy,
      },
      recoveryKey,
    });
  });

  // Update Super Admin status (activate / suspend)
  app.patch(
    '/api/superadmin/admins/:id',
    requireSuperAdminSession,
    (req: AuthenticatedRequest, res: Response) => {
      const store = loadAuthStore();
      const targetId = String(req.params.id || '');
      const { status } = req.body as { status?: 'active' | 'suspended' };
      if (status !== 'active' && status !== 'suspended') {
        res.status(400).json({ error: 'Status must be active or suspended.' });
        return;
      }
      if (targetId === req.superAdmin!.id && status === 'suspended') {
        res.status(400).json({ error: 'You cannot suspend your own active session.' });
        return;
      }
      const target = store.admins.find((a) => a.id === targetId);
      if (!target) {
        res.status(404).json({ error: 'Super Admin account not found.' });
        return;
      }
      target.status = status;
      recordSecurityEvent(store, {
        type: 'SUPERADMIN_STATUS_CHANGED',
        actorEmail: req.superAdmin!.email,
        details: `Set Super Admin ${target.email} status to ${status}.`,
        success: true,
        ip: req.ip || 'unknown',
      });
      res.json({ ok: true });
    }
  );

  // Platform settings
  app.get(
    '/api/superadmin/platform-settings',
    requireSuperAdminSession,
    (_req: AuthenticatedRequest, res: Response) => {
      const store = loadAuthStore();
      res.json({ settings: store.platformSettings });
    }
  );

  app.post(
    '/api/superadmin/platform-settings',
    requireSuperAdminSession,
    (req: AuthenticatedRequest, res: Response) => {
      const store = loadAuthStore();
      const body = req.body as Partial<PlatformSettingsState>;
      const timeout = Number(body.inactivityTimeoutMinutes);
      const trialDays = Number(body.defaultTrialDays);
      store.platformSettings = {
        platformName:
          typeof body.platformName === 'string' && body.platformName.trim()
            ? body.platformName.trim().slice(0, 120)
            : store.platformSettings.platformName,
        supportEmail:
          typeof body.supportEmail === 'string' && body.supportEmail.trim()
            ? body.supportEmail.trim().slice(0, 160)
            : store.platformSettings.supportEmail,
        defaultCountry: 'Nepal',
        defaultTrialDays: Number.isFinite(trialDays) && trialDays >= 1 && trialDays <= 90 ? trialDays : 7,
        requireSchoolApproval: Boolean(body.requireSchoolApproval),
        inactivityTimeoutMinutes:
          Number.isFinite(timeout) && timeout >= 2 && timeout <= 120 ? timeout : 15,
        baseDomain:
          typeof body.baseDomain === 'string' && body.baseDomain.trim()
            ? body.baseDomain.trim().slice(0, 80)
            : store.platformSettings.baseDomain,
        updatedAt: new Date().toISOString(),
      };
      recordSecurityEvent(store, {
        type: 'PLATFORM_SETTINGS_UPDATED',
        actorEmail: req.superAdmin!.email,
        details: `Updated platform settings (timeout: ${store.platformSettings.inactivityTimeoutMinutes}m, approval required: ${store.platformSettings.requireSchoolApproval}).`,
        success: true,
        ip: req.ip || 'unknown',
      });
      res.json({ settings: store.platformSettings });
    }
  );

  // Security monitoring events
  app.get(
    '/api/superadmin/security-events',
    requireSuperAdminSession,
    (_req: AuthenticatedRequest, res: Response) => {
      const store = loadAuthStore();
      res.json({ events: store.securityEvents });
    }
  );

  // ---------------------------------------------------------------------------
  // Card Payment Checkout & Receipt Signing
  // ---------------------------------------------------------------------------

  app.post(
    '/api/payments/card/create-checkout',
    rateLimit(25, 60_000),
    requireFirebaseAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const cfg = getCardGatewayConfig();
      if (!cfg.configured) {
        res.status(503).json({
          error:
            'Debit and credit card payments are not configured yet. VisionLance merchant approval and server-side gateway credentials are required before card checkout can be initiated.',
          cardGatewayConfigured: false,
        });
        return;
      }

      const { orderId, schoolId, planId, amountNpr, currency } = req.body as {
        orderId?: string;
        schoolId?: string;
        planId?: string;
        amountNpr?: number;
        currency?: string;
      };

      if (
        typeof orderId !== 'string' ||
        !orderId.trim() ||
        typeof schoolId !== 'string' ||
        !schoolId.trim() ||
        typeof planId !== 'string' ||
        !planId.trim() ||
        typeof amountNpr !== 'number' ||
        amountNpr <= 0 ||
        currency !== 'NPR'
      ) {
        res.status(400).json({ error: 'Invalid subscription order payload.' });
        return;
      }

      const timestamp = Date.now().toString();
      const canonical = `${cfg.merchantId}|${orderId}|${amountNpr}|${currency}|${timestamp}`;
      const signature = crypto
        .createHmac('sha256', cfg.secretKey)
        .update(canonical)
        .digest('hex');

      let parsedCheckout: URL;
      try {
        parsedCheckout = new URL(cfg.checkoutUrl);
      } catch {
        res.status(500).json({ error: 'Configured CARD_GATEWAY_CHECKOUT_URL is invalid.' });
        return;
      }

      if (parsedCheckout.protocol !== 'https:' && parsedCheckout.protocol !== 'http:') {
        res.status(500).json({ error: 'Unsupported gateway URL protocol.' });
        return;
      }

      parsedCheckout.searchParams.set('merchantId', cfg.merchantId);
      parsedCheckout.searchParams.set('orderId', orderId);
      parsedCheckout.searchParams.set('amount', String(amountNpr));
      parsedCheckout.searchParams.set('currency', currency);
      parsedCheckout.searchParams.set('timestamp', timestamp);
      parsedCheckout.searchParams.set('signature', signature);

      res.json({
        checkoutUrl: parsedCheckout.toString(),
        orderId,
        providerName: cfg.providerName,
        mode: cfg.mode,
      });
    }
  );

  app.post(
    '/api/payments/card/webhook',
    rateLimit(60, 60_000),
    (req: Request & { rawBody?: Buffer }, res: Response) => {
      const cfg = getCardGatewayConfig();
      if (!cfg.configured || !cfg.webhookSecret) {
        res.status(503).json({ error: 'Card payment gateway webhook is not configured.' });
        return;
      }

      const sigHeader = String(req.headers['x-gateway-signature'] || '');
      if (!sigHeader || !req.rawBody) {
        res.status(401).json({ error: 'Missing webhook signature.' });
        return;
      }

      const expectedSig = crypto
        .createHmac('sha256', cfg.webhookSecret)
        .update(req.rawBody)
        .digest('hex');

      const sigBuf = Buffer.from(sigHeader, 'utf8');
      const expBuf = Buffer.from(expectedSig, 'utf8');
      if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
        res.status(401).json({ error: 'Invalid webhook signature.' });
        return;
      }

      const payload = req.body as {
        eventId?: string;
        orderId?: string;
        transactionId?: string;
        schoolId?: string;
        amountNpr?: number;
        currency?: string;
        status?: 'paid' | 'failed' | 'cancelled' | 'pending';
      };

      if (
        typeof payload.eventId !== 'string' ||
        typeof payload.orderId !== 'string' ||
        typeof payload.transactionId !== 'string' ||
        typeof payload.schoolId !== 'string' ||
        typeof payload.amountNpr !== 'number' ||
        payload.currency !== 'NPR' ||
        !['paid', 'failed', 'cancelled', 'pending'].includes(String(payload.status))
      ) {
        res.status(400).json({ error: 'Malformed webhook payload.' });
        return;
      }

      if (processedWebhookEvents.has(payload.eventId)) {
        res.json({ received: true, duplicate: true, orderId: payload.orderId });
        return;
      }

      processedWebhookEvents.add(payload.eventId);
      verifiedCardTransactions.set(payload.orderId, {
        orderId: payload.orderId,
        transactionId: payload.transactionId,
        schoolId: payload.schoolId,
        amountNpr: payload.amountNpr,
        currency: payload.currency,
        status: payload.status!,
        webhookEventId: payload.eventId,
        verifiedAt: new Date().toISOString(),
      });

      res.json({ received: true, orderId: payload.orderId, status: payload.status });
    }
  );

  app.get(
    '/api/payments/card/status/:orderId',
    rateLimit(60, 60_000),
    requireFirebaseAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const orderId = String(req.params.orderId || '').trim();
      if (!orderId) {
        res.status(400).json({ error: 'Order ID is required.' });
        return;
      }
      const record = verifiedCardTransactions.get(orderId) || null;
      res.json({ orderId, verified: Boolean(record && record.status === 'paid'), transaction: record });
    }
  );

  app.post(
    '/api/payments/sign-receipt',
    rateLimit(60, 60_000),
    requireFirebaseAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const { receiptNumber, paymentId, schoolId, amount, currency } = req.body as {
        receiptNumber?: string;
        paymentId?: string;
        schoolId?: string;
        amount?: number;
        currency?: string;
      };
      if (
        typeof receiptNumber !== 'string' ||
        !/^[a-zA-Z0-9_-]{3,64}$/.test(receiptNumber.trim()) ||
        typeof paymentId !== 'string' ||
        !/^[a-zA-Z0-9_-]{3,128}$/.test(paymentId.trim()) ||
        typeof schoolId !== 'string' ||
        !/^[a-zA-Z0-9_-]{3,128}$/.test(schoolId.trim()) ||
        typeof amount !== 'number' ||
        !Number.isFinite(amount) ||
        amount <= 0 ||
        amount > 10_000_000 ||
        currency !== 'NPR'
      ) {
        res.status(400).json({ error: 'Invalid receipt signing payload.' });
        return;
      }
      const digest = crypto
        .createHmac('sha256', RECEIPT_SIGNING_SECRET)
        .update(`${receiptNumber.trim()}|${paymentId.trim()}|${schoolId.trim()}|${amount}|${currency}`)
        .digest('hex')
        .slice(0, 16)
        .toUpperCase();
      res.json({ verificationCode: `STW-${digest}` });
    }
  );

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Steward server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Steward server:', err);
  process.exit(1);
});
