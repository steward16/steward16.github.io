import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  writeBatch,
  type DocumentReference,
} from 'firebase/firestore';
import {
  auth,
  db,
  deleteUser,
  signOut,
  isAuthorizedSuperAdminEmail,
  handleFirestoreError,
  OperationType,
  VISIONLANCE_ADMIN_EMAIL,
} from './firebase';
import { formatNepalSchoolAddress } from './nepalLocations';
import type {
  GradingRule,
  SubscriptionPlan,
  StewardPaymentProviderConfig,
  School,
  SchoolSubscription,
  SchoolWebsite,
  SchoolPaymentSettings,
  UserProfile,
  AuditLog,
  SuperAdminSecurityConfig,
} from '../types/steward';

export const DEFAULT_GRADING_SCALE: GradingRule[] = [
  { grade: 'A+', minPercent: 90, maxPercent: 100, gpa: 4.0, remark: 'Outstanding' },
  { grade: 'A', minPercent: 80, maxPercent: 89.99, gpa: 3.6, remark: 'Excellent' },
  { grade: 'B+', minPercent: 70, maxPercent: 79.99, gpa: 3.2, remark: 'Very Good' },
  { grade: 'B', minPercent: 60, maxPercent: 69.99, gpa: 2.8, remark: 'Good' },
  { grade: 'C+', minPercent: 50, maxPercent: 59.99, gpa: 2.4, remark: 'Satisfactory' },
  { grade: 'C', minPercent: 40, maxPercent: 49.99, gpa: 2.0, remark: 'Acceptable' },
  { grade: 'D', minPercent: 32, maxPercent: 39.99, gpa: 1.6, remark: 'Basic' },
  { grade: 'NG', minPercent: 0, maxPercent: 31.99, gpa: 0.0, remark: 'Not Graded' },
];

export const DEFAULT_SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    id: 'plan_basic',
    code: 'basic',
    name: 'Basic',
    tagline: 'For growing schools establishing core daily operations',
    monthlyPriceNpr: 1500,
    annualPriceNpr: 15000,
    maxStudents: 350,
    maxTeachers: 30,
    websiteBuilderEnabled: false,
    examModuleEnabled: false,
    feeModuleEnabled: false,
    parentPortalEnabled: false,
    features: [
      'Student & guardian directory (up to 350 students)',
      'Teacher & staff management (up to 30 staff)',
      'Daily student & teacher attendance',
      'Weekly class & teacher timetables',
      'Basic operational reports',
    ],
    active: true,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'plan_professional',
    code: 'professional',
    name: 'Professional',
    tagline: 'For established schools automating exams, homework, and fees',
    monthlyPriceNpr: 3000,
    annualPriceNpr: 30000,
    maxStudents: 1200,
    maxTeachers: 100,
    websiteBuilderEnabled: false,
    examModuleEnabled: true,
    feeModuleEnabled: true,
    parentPortalEnabled: true,
    features: [
      'Everything in Basic (up to 1,200 students)',
      'Examination management & report cards',
      'Homework & student assignment submissions',
      'Parent & student portals',
      'Complete fee structures, invoices & school payment tracking',
    ],
    active: true,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'plan_enterprise',
    code: 'enterprise',
    name: 'Enterprise',
    tagline: 'Full multi-campus suite with dedicated school website builder',
    monthlyPriceNpr: 5000,
    annualPriceNpr: 50000,
    maxStudents: 5000,
    maxTeachers: 400,
    websiteBuilderEnabled: true,
    examModuleEnabled: true,
    feeModuleEnabled: true,
    parentPortalEnabled: true,
    features: [
      'Everything in Professional (up to 5,000 students)',
      'No-code School Website Builder & custom domain/subdomain',
      'Custom school branding, gallery & admissions pages',
      'Priority VisionLance support & audit exports',
      'Configurable limits & advanced analytics',
    ],
    active: true,
    updatedAt: new Date().toISOString(),
  },
];

export const DEFAULT_ESEWA_QR_URL = '/assets/aistudio/IMG_20261202_190043_f000d38b.png';

export const DEFAULT_PAYMENT_PROVIDER_CONFIG: StewardPaymentProviderConfig = {
  esewaQrEnabled: true,
  esewaAccountName: 'VisionLance — Steward Subscriptions',
  esewaInstructions:
    'Scan the eSewa QR code using your eSewa app, enter the exact NPR order amount, include your School Name in remarks, then enter the eSewa Transaction ID and upload your payment screenshot for Super Admin verification.',
  esewaQrImageDataUrl: DEFAULT_ESEWA_QR_URL,
  cardGatewayEnabled: false,
  cardGatewayName: 'Nepal Card Payment Gateway',
  cardGatewayMode: 'unconfigured',
  currency: 'NPR',
  updatedAt: new Date().toISOString(),
};

export function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_');
}

export function normalizeTransactionId(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 120);
}

export function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'school'
  );
}

export function calculateGrade(percentage: number, scale?: GradingRule[]): string {
  const rules = scale && scale.length > 0 ? scale : DEFAULT_GRADING_SCALE;
  const matched = rules.find((r) => percentage >= r.minPercent && percentage <= r.maxPercent);
  return matched ? matched.grade : percentage >= 32 ? 'D' : 'NG';
}

export function exportToCsv(filename: string, rows: Record<string, unknown>[]): void {
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const csvLines = [
    headers.join(','),
    ...rows.map((row) =>
      headers
        .map((h) => {
          const val = row[h] ?? '';
          const escaped = String(val).replace(/"/g, '""');
          return `"${escaped}"`;
        })
        .join(',')
    ),
  ];
  const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function fileToDataUrl(file: File, maxBytes = 250000): Promise<string> {
  return new Promise((resolve, reject) => {
    if (file.size > maxBytes * 2) {
      reject(new Error('File size is too large. Please choose a file under 450 KB.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      if (result.length > 420000) {
        reject(new Error('Encoded image exceeds Firestore limit. Please upload a smaller image.'));
        return;
      }
      resolve(result);
    };
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
}

export async function logAudit(params: {
  actorUid: string;
  actorEmail: string;
  actorRole: string;
  schoolId?: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
}): Promise<void> {
  const id = makeId('audit');
  const payload: AuditLog = {
    id,
    actorUid: params.actorUid,
    actorEmail: params.actorEmail,
    actorRole: params.actorRole,
    ...(params.schoolId ? { schoolId: params.schoolId } : {}),
    action: params.action,
    targetType: params.targetType,
    targetId: params.targetId,
    details: params.details.slice(0, 1900),
    createdAt: new Date().toISOString(),
  };
  try {
    await setDoc(doc(db, 'auditLogs', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `auditLogs/${id}`);
  }
}

export async function fetchPublicPlans(): Promise<SubscriptionPlan[]> {
  try {
    const snap = await getDocs(collection(db, 'subscriptionPlans'));
    if (snap.empty) return DEFAULT_SUBSCRIPTION_PLANS;
    const plans = snap.docs.map((d) => d.data() as SubscriptionPlan);
    const order: Record<string, number> = { basic: 1, professional: 2, enterprise: 3 };
    return plans.sort((a, b) => (order[a.code] || 9) - (order[b.code] || 9));
  } catch {
    return DEFAULT_SUBSCRIPTION_PLANS;
  }
}

export async function ensureSuperAdminBootstrap(
  uid: string,
  email: string,
  displayName: string
): Promise<void> {
  const now = new Date().toISOString();
  try {
    const saRef = doc(db, 'superAdmins', uid);
    const saSnap = await getDoc(saRef);
    if (!saSnap.exists()) {
      await setDoc(saRef, {
        uid,
        email,
        name: displayName || 'Grish Bhat',
        grantedAt: now,
      });
    }

    const userRef = doc(db, 'users', uid);
    const userSnap = await getDoc(userRef);
    if (!userSnap.exists()) {
      const profile: UserProfile = {
        uid,
        email,
        displayName: displayName || 'VisionLance Super Admin',
        role: 'super_admin',
        status: 'active',
        createdAt: now,
        updatedAt: now,
      };
      await setDoc(userRef, profile);
    }

    // Seed subscription plans & payment provider config if missing
    const plansSnap = await getDocs(collection(db, 'subscriptionPlans'));
    if (plansSnap.empty) {
      const batch = writeBatch(db);
      for (const plan of DEFAULT_SUBSCRIPTION_PLANS) {
        batch.set(doc(db, 'subscriptionPlans', plan.id), { ...plan, updatedAt: now });
      }
      await batch.commit();
    }

    const providerRef = doc(db, 'paymentProviders', 'stewardConfig');
    const providerSnap = await getDoc(providerRef);
    if (!providerSnap.exists()) {
      await setDoc(providerRef, {
        ...DEFAULT_PAYMENT_PROVIDER_CONFIG,
        updatedAt: now,
        updatedBy: uid,
      });
    } else if (!providerSnap.data()?.esewaQrImageDataUrl) {
      await updateDoc(providerRef, {
        esewaQrImageDataUrl: DEFAULT_ESEWA_QR_URL,
        updatedAt: now,
        updatedBy: uid,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `superAdmins/${uid}`);
  }
}

export async function registerNewSchoolWorkspace(params: {
  ownerUid: string;
  ownerEmail: string;
  ownerName: string;
  schoolName: string;
  schoolEmail: string;
  phone: string;
  city: string;
  district?: string;
  province?: string;
  streetAddress?: string;
  country: string;
}): Promise<{ school: School; profile: UserProfile }> {
  const now = new Date().toISOString();
  const schoolId = makeId('sch');
  const slug = `${slugify(params.schoolName)}-${schoolId.slice(-4)}`;
  const trialExpiry = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const formattedAddress = formatNepalSchoolAddress({
    streetAddress: params.streetAddress,
    city: params.city,
    district: params.district,
    province: params.province,
  });

  const school: School = {
    id: schoolId,
    name: params.schoolName.trim(),
    slug,
    tagline: 'Committed to Academic Excellence',
    email: params.schoolEmail.trim().toLowerCase(),
    phone: params.phone.trim(),
    address: formattedAddress,
    city: params.city.trim(),
    country: params.country.trim() || 'Nepal',
    ownerUid: params.ownerUid,
    status: 'active',
    gradingScale: DEFAULT_GRADING_SCALE,
    createdAt: now,
    updatedAt: now,
  };

  const profile: UserProfile = {
    uid: params.ownerUid,
    email: params.ownerEmail.trim().toLowerCase(),
    displayName: params.ownerName.trim() || 'School Administrator',
    role: 'school_admin',
    schoolId,
    schoolName: school.name,
    status: 'active',
    phone: params.phone.trim(),
    createdAt: now,
    updatedAt: now,
  };

  const subscription: SchoolSubscription = {
    schoolId,
    planId: 'plan_enterprise',
    planCode: 'enterprise',
    planName: 'Enterprise (7-Day Trial)',
    billingCycle: 'trial',
    status: 'trial',
    startDate: now,
    expiresAt: trialExpiry,
    maxStudents: 5000,
    maxTeachers: 400,
    websiteBuilderEnabled: true,
    examModuleEnabled: true,
    feeModuleEnabled: true,
    parentPortalEnabled: true,
    autoRenew: false,
    updatedAt: now,
  };

  const paymentSettings: SchoolPaymentSettings = {
    schoolId,
    esewaEnabled: false,
    esewaDisplayName: school.name,
    khaltiEnabled: false,
    khaltiMerchantName: school.name,
    cardEnabled: false,
    bankTransferEnabled: true,
    bankDetails: `${school.name} Tuition Account — Configure your official bank details here.`,
    manualQrEnabled: false,
    manualQrInstructions: 'Scan the school QR and submit your fee receipt reference.',
    updatedAt: now,
  };

  const website: SchoolWebsite = {
    schoolId,
    slug,
    template: 'himalayan_crest',
    published: false,
    schoolName: school.name,
    tagline: school.tagline,
    primaryColor: '#0A1628',
    accentColor: '#0891B2',
    heroTitle: `Welcome to ${school.name}`,
    heroSubtitle: 'Shaping thoughtful, capable learners through disciplined academics and holistic mentorship.',
    heroImageUrl: '/src/assets/images/hero_steward_campus_1796262908213.jpg',
    aboutTitle: `About ${school.name}`,
    aboutBody: `${school.name} serves students and families across ${[params.city.trim(), params.district?.trim() ? `${params.district.trim()} District` : '', params.province?.trim()].filter(Boolean).join(', ') || 'Nepal'} with structured classroom instruction, modern laboratories, and transparent parent communication.`,
    principalName: 'Principal',
    principalTitle: 'Principal & Academic Head',
    principalMessage: `At ${school.name}, every student receives attentive guidance and measurable academic support throughout the school year.`,
    admissionsInfo: 'Admissions are open for the upcoming academic session. Visit our administrative office or reach out via phone or email to schedule an assessment.',
    contactEmail: school.email,
    contactPhone: school.phone || '',
    contactAddress: formattedAddress,
    facilities: [
      { title: 'STEM & Science Laboratories', description: 'Hands-on physics, chemistry, and biology labs.' },
      { title: 'Learning Commons & Library', description: 'Quiet study spaces and curated academic collections.' },
      { title: 'Digital Classrooms', description: 'Interactive learning tools and structured curriculum delivery.' },
    ],
    galleryImages: [
      { caption: 'Academic Campus Courtyard', imageUrl: '/src/assets/images/hero_steward_campus_1796262908213.jpg' },
      { caption: 'School Library Commons', imageUrl: '/src/assets/images/website_template_library_1796262908168.jpg' },
      { caption: 'STEM Science Laboratory', imageUrl: '/src/assets/images/website_template_science_1796262909817.jpg' },
    ],
    newsEvents: [
      { title: 'New Academic Session Admissions Open', date: now.slice(0, 10), summary: 'Inquire at the admissions desk for grade availability and entrance dates.' },
    ],
    updatedAt: now,
  };

  try {
    // Write school first so security rules verify ownerUid on user & trial subscription creation
    await setDoc(doc(db, 'schools', schoolId), school);
    await setDoc(doc(db, 'users', params.ownerUid), profile);
    await setDoc(doc(db, 'subscriptions', schoolId), subscription);
    await setDoc(doc(db, 'schoolPaymentSettings', schoolId), paymentSettings);
    await setDoc(doc(db, 'websites', schoolId), website);
    await logAudit({
      actorUid: params.ownerUid,
      actorEmail: params.ownerEmail,
      actorRole: 'school_admin',
      schoolId,
      action: 'SCHOOL_REGISTERED',
      targetType: 'school',
      targetId: schoolId,
      details: `Registered school workspace ${school.name} (${slug}) with 7-day trial.`,
    });
    return { school, profile };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `schools/${schoolId}`);
  }
}

export async function findPendingInvitesForEmail(email: string) {
  try {
    const q = query(
      collection(db, 'schoolInvites'),
      where('email', '==', email.trim().toLowerCase()),
      where('status', '==', 'pending')
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as import('../types/steward').SchoolInvite);
  } catch {
    return [];
  }
}

export async function claimSchoolInvite(params: {
  uid: string;
  email: string;
  displayName: string;
  inviteId: string;
}): Promise<UserProfile> {
  const now = new Date().toISOString();
  const inviteRef = doc(db, 'schoolInvites', params.inviteId.trim());
  let inviteSnap;
  try {
    inviteSnap = await getDoc(inviteRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `schoolInvites/${params.inviteId}`);
  }
  if (!inviteSnap.exists()) {
    throw new Error('Invitation code not found. Please check with your School Administrator.');
  }
  const invite = inviteSnap.data() as import('../types/steward').SchoolInvite;
  if (invite.status !== 'pending') {
    throw new Error('This invitation has already been claimed or revoked.');
  }
  if (invite.email.toLowerCase() !== params.email.toLowerCase()) {
    throw new Error(`This invitation is issued for ${invite.email}. Sign in with that verified email to claim it.`);
  }

  const profile: UserProfile = {
    uid: params.uid,
    email: params.email,
    displayName: params.displayName || invite.fullName,
    role: invite.role,
    schoolId: invite.schoolId,
    schoolName: invite.schoolName,
    status: 'active',
    inviteId: invite.id,
    ...(invite.linkedStudentId ? { linkedStudentId: invite.linkedStudentId } : {}),
    createdAt: now,
    updatedAt: now,
  };

  try {
    await setDoc(doc(db, 'users', params.uid), profile);
    await updateDoc(inviteRef, { status: 'claimed' });
    return profile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${params.uid}`);
  }
}

export async function safeDeleteDoc(collectionName: string, id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, collectionName, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${collectionName}/${id}`);
  }
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim();
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

async function derivePbkdf2Hex(
  password: string,
  saltHex: string,
  iterations: number
): Promise<string> {
  const enc = new TextEncoder();
  const keyMaterial = await window.crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const saltBytes = hexToBytes(saltHex);
  const derived = await window.crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes.buffer as ArrayBuffer,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return bytesToHex(new Uint8Array(derived));
}

export async function getSuperAdminSecurityConfig(): Promise<SuperAdminSecurityConfig | null> {
  try {
    const snap = await getDoc(doc(db, 'superAdminSecurity', 'config'));
    return snap.exists() ? (snap.data() as SuperAdminSecurityConfig) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'superAdminSecurity/config');
  }
}

export async function setSuperAdminPassword(params: {
  uid: string;
  email: string;
  newPassword: string;
}): Promise<SuperAdminSecurityConfig> {
  const trimmed = params.newPassword.trim();
  if (trimmed.length < 8) {
    throw new Error('Super Password must be at least 8 characters.');
  }
  const salt = new Uint8Array(16);
  window.crypto.getRandomValues(salt);
  const saltHex = bytesToHex(salt);
  const iterations = 100000;
  const hashHex = await derivePbkdf2Hex(trimmed, saltHex, iterations);
  const now = new Date().toISOString();

  const payload: SuperAdminSecurityConfig = {
    saltHex,
    hashHex,
    iterations,
    algorithm: 'PBKDF2-SHA256',
    allowedEmail: VISIONLANCE_ADMIN_EMAIL,
    configuredByUid: params.uid,
    configuredByEmail: params.email,
    updatedAt: now,
  };

  try {
    await setDoc(doc(db, 'superAdminSecurity', 'config'), payload);
    await logAudit({
      actorUid: params.uid,
      actorEmail: params.email,
      actorRole: 'super_admin',
      action: 'SUPER_PASSWORD_UPDATED',
      targetType: 'superAdminSecurity',
      targetId: 'config',
      details: `Updated VisionLance Super Password configuration for ${VISIONLANCE_ADMIN_EMAIL}.`,
    });
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'superAdminSecurity/config');
  }
}

export async function verifySuperAdminPassword(candidatePassword: string): Promise<{
  configured: boolean;
  valid: boolean;
}> {
  const cfg = await getSuperAdminSecurityConfig();
  if (!cfg) {
    return { configured: false, valid: false };
  }
  const computed = await derivePbkdf2Hex(candidatePassword, cfg.saltHex, cfg.iterations);
  if (computed.length !== cfg.hashHex.length) {
    return { configured: true, valid: false };
  }
  let diff = 0;
  for (let i = 0; i < computed.length; i += 1) {
    diff |= computed.charCodeAt(i) ^ cfg.hashHex.charCodeAt(i);
  }
  return { configured: true, valid: diff === 0 };
}

export function markSuperSessionVerified(uid: string): void {
  try {
    sessionStorage.setItem(`steward_sa_verified_${uid}`, '1');
  } catch {
    // Ignore storage issues
  }
}

export function isSuperSessionVerified(uid: string): boolean {
  try {
    return sessionStorage.getItem(`steward_sa_verified_${uid}`) === '1';
  } catch {
    return false;
  }
}

export function clearSuperSessionVerified(uid?: string): void {
  try {
    if (uid) {
      sessionStorage.removeItem(`steward_sa_verified_${uid}`);
    } else {
      Object.keys(sessionStorage).forEach((k) => {
        if (k.startsWith('steward_sa_verified_')) sessionStorage.removeItem(k);
      });
    }
  } catch {
    // Ignore storage issues
  }
}

async function commitBatchDeletes(refs: DocumentReference[]): Promise<void> {
  const CHUNK_SIZE = 400;
  for (let i = 0; i < refs.length; i += CHUNK_SIZE) {
    const chunk = refs.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    chunk.forEach((ref) => batch.delete(ref));
    await batch.commit();
  }
}

export async function deleteSchoolAndWorkspace(params: {
  school: School;
  actorUid: string;
  actorEmail: string;
  actorRole: UserProfile['role'];
  removeActorProfile?: boolean;
}): Promise<{ deletedDocsCount: number }> {
  const { school, actorUid, actorEmail, actorRole, removeActorProfile = false } = params;
  const schoolId = school.id;
  const childCollections = [
    'classes',
    'subjects',
    'students',
    'teachers',
    'attendance',
    'examinations',
    'marks',
    'homework',
    'assignments',
    'timetables',
    'feeStructures',
    'invoices',
    'schoolPayments',
    'schoolInvites',
    'notices',
    'supportTickets',
    'supportMessages',
  ];

  const refsToDelete: DocumentReference[] = [];

  try {
    for (const colName of childCollections) {
      const snap = await getDocs(query(collection(db, colName), where('schoolId', '==', schoolId)));
      snap.docs.forEach((d) => refsToDelete.push(d.ref));
    }

    // Remove non-Super-Admin user profiles scoped to this school (defer actorUid until after school delete)
    const usersSnap = await getDocs(query(collection(db, 'users'), where('schoolId', '==', schoolId)));
    usersSnap.docs.forEach((d) => {
      const u = d.data() as UserProfile;
      if (u.uid === actorUid) return;
      if (u.role === 'super_admin' || isAuthorizedSuperAdminEmail(u.email)) return;
      refsToDelete.push(d.ref);
    });

    await commitBatchDeletes(refsToDelete);

    const singletonCols = ['websites', 'schoolPaymentSettings', 'subscriptions'] as const;
    const singletonRefMap = new Map<string, DocumentReference>();
    for (const colName of singletonCols) {
      const snap = await getDoc(doc(db, colName, schoolId));
      if (snap.exists()) {
        singletonRefMap.set(snap.ref.path, snap.ref);
      }
    }
    const extraWebsitesSnap = await getDocs(
      query(collection(db, 'websites'), where('schoolId', '==', schoolId))
    );
    extraWebsitesSnap.docs.forEach((d) => {
      singletonRefMap.set(d.ref.path, d.ref);
    });
    const singletonRefs = Array.from(singletonRefMap.values());
    if (singletonRefs.length > 0) {
      await commitBatchDeletes(singletonRefs);
    }

    // Record immutable audit entry before removing the school record & actor membership
    await logAudit({
      actorUid,
      actorEmail,
      actorRole,
      schoolId,
      action: 'SCHOOL_DELETED',
      targetType: 'school',
      targetId: schoolId,
      details: `Permanently deleted school "${school.name}" (${school.slug}) and ${refsToDelete.length + singletonRefs.length} workspace records.`,
    });

    await deleteDoc(doc(db, 'schools', schoolId));

    // If a School Admin deleted their own school, also remove their orphaned user workspace doc (never Super Admin)
    if (
      removeActorProfile &&
      actorRole !== 'super_admin' &&
      !isAuthorizedSuperAdminEmail(actorEmail)
    ) {
      const actorSnap = await getDoc(doc(db, 'users', actorUid));
      if (actorSnap.exists()) {
        const actorData = actorSnap.data() as UserProfile;
        if (actorData.role !== 'super_admin' && !isAuthorizedSuperAdminEmail(actorData.email)) {
          await deleteDoc(doc(db, 'users', actorUid));
        }
      }
    }

    return { deletedDocsCount: refsToDelete.length + singletonRefs.length + 1 };
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `schools/${schoolId}`);
  }
}

export async function deleteOwnAccount(params: { profile: UserProfile }): Promise<void> {
  const { profile } = params;
  if (profile.role === 'super_admin' || isAuthorizedSuperAdminEmail(profile.email)) {
    throw new Error('Steward Admin accounts cannot be deleted.');
  }

  if (profile.schoolId) {
    try {
      const schoolSnap = await getDoc(doc(db, 'schools', profile.schoolId));
      if (schoolSnap.exists()) {
        const schoolData = schoolSnap.data() as School;
        if (schoolData.ownerUid === profile.uid && profile.role === 'school_admin') {
          throw new Error(
            'You are the primary owner of this school. Please delete the school first in Settings before deleting your account.'
          );
        }
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes('primary owner')) {
        throw err;
      }
    }
  }

  try {
    await logAudit({
      actorUid: profile.uid,
      actorEmail: profile.email,
      actorRole: profile.role,
      schoolId: profile.schoolId,
      action: 'ACCOUNT_SELF_DELETED',
      targetType: 'user',
      targetId: profile.uid,
      details: `User ${profile.email} (${profile.role}) permanently deleted their Steward account.`,
    });

    await deleteDoc(doc(db, 'users', profile.uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${profile.uid}`);
  }

  const fbUser = auth.currentUser;
  if (fbUser && fbUser.uid === profile.uid) {
    try {
      await deleteUser(fbUser);
    } catch {
      // If Firebase Auth requires recent login, sign out cleanly after Firestore account removal
      await signOut(auth);
    }
  } else {
    await signOut(auth);
  }
}

export async function deleteAccountByAdmin(params: {
  targetUser: UserProfile;
  actorUid: string;
  actorEmail: string;
  actorRole: UserProfile['role'];
}): Promise<void> {
  const { targetUser, actorUid, actorEmail, actorRole } = params;
  if (targetUser.role === 'super_admin' || isAuthorizedSuperAdminEmail(targetUser.email)) {
    throw new Error('Steward Admin accounts are protected and cannot be deleted.');
  }
  if (targetUser.uid === actorUid) {
    throw new Error('Use your own Account Settings if you wish to delete your personal account.');
  }

  try {
    await logAudit({
      actorUid,
      actorEmail,
      actorRole,
      schoolId: targetUser.schoolId,
      action: 'USER_ACCOUNT_DELETED',
      targetType: 'user',
      targetId: targetUser.uid,
      details: `Deleted ${targetUser.role} account ${targetUser.email} (${targetUser.displayName}) from ${targetUser.schoolName || targetUser.schoolId || 'Steward'}.`,
    });
    await deleteDoc(doc(db, 'users', targetUser.uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${targetUser.uid}`);
  }
}


export function downloadSchoolJsonBackup(payload: {
  school: School;
  subscription: SchoolSubscription | null;
  website: SchoolWebsite | null;
  classes: unknown[];
  subjects: unknown[];
  students: unknown[];
  staff: unknown[];
  attendance: unknown[];
  examinations: unknown[];
  marks: unknown[];
  feeStructures: unknown[];
  invoices: unknown[];
  schoolPayments: unknown[];
  notices: unknown[];
}): void {
  const exportedAt = new Date().toISOString();
  const backup = {
    schemaVersion: 'steward-backup-v1',
    exportedAt,
    schoolId: payload.school.id,
    schoolName: payload.school.name,
    data: payload,
  };
  const blob = new Blob([JSON.stringify(backup, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${payload.school.slug || 'school'}_steward_backup_${exportedAt.slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function seedPilotDemoSchool(params: {
  actorUid: string;
  actorEmail: string;
}): Promise<{ schoolId: string; schoolName: string; slug: string }> {
  const { actorUid, actorEmail } = params;
  const now = new Date().toISOString();
  const today = now.slice(0, 10);
  const trialExpiry = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const schoolId = 'sch_pilot_demo';
  const schoolName = 'Sagarmatha Demo Secondary School';
  const slug = 'sagarmatha-demo';

  const school: School = {
    id: schoolId,
    name: schoolName,
    slug,
    tagline: 'Fictional Pilot Demonstration Campus · Nepal',
    email: 'demo-office@demo.steward.example',
    phone: '+977-9800000100',
    address: 'Lakeside Road, Pokhara, Kaski District, Gandaki Province, Nepal',
    city: 'Pokhara',
    country: 'Nepal',
    ownerUid: actorUid,
    status: 'active',
    gradingScale: DEFAULT_GRADING_SCALE,
    createdAt: now,
    updatedAt: now,
  };

  const subscription: SchoolSubscription = {
    schoolId,
    planId: 'plan_enterprise',
    planCode: 'enterprise',
    planName: 'Enterprise (7-Day Trial)',
    billingCycle: 'trial',
    status: 'trial',
    startDate: now,
    expiresAt: trialExpiry,
    maxStudents: 5000,
    maxTeachers: 400,
    websiteBuilderEnabled: true,
    examModuleEnabled: true,
    feeModuleEnabled: true,
    parentPortalEnabled: true,
    autoRenew: false,
    updatedAt: now,
  };

  const paymentSettings: SchoolPaymentSettings = {
    schoolId,
    esewaEnabled: false,
    esewaDisplayName: schoolName,
    khaltiEnabled: false,
    khaltiMerchantName: schoolName,
    cardEnabled: false,
    bankTransferEnabled: true,
    bankDetails: 'Demo Fictional Bank · Account 000-DEMO-000 (Pilot Demonstration Only)',
    manualQrEnabled: false,
    manualQrInstructions: 'Fictional pilot demonstration fee instructions.',
    updatedAt: now,
  };

  const website: SchoolWebsite = {
    schoolId,
    slug,
    template: 'himalayan_crest',
    published: true,
    suspended: false,
    schoolName,
    tagline: school.tagline,
    primaryColor: '#0A1628',
    accentColor: '#0891B2',
    heroTitle: 'Sagarmatha Demo Secondary School',
    heroSubtitle:
      'A fictional pilot demonstration campus showcasing Steward admissions, notices, classes, and transparent academic reporting.',
    heroImageUrl: '/src/assets/images/hero_steward_campus_1796262908213.jpg',
    aboutTitle: 'About Sagarmatha Demo Secondary School',
    aboutBody:
      'This demonstration school uses strictly fictional records to help principals and school administrators evaluate Steward by VisionLance safely before live onboarding.',
    principalName: 'Demo Principal (Fictional)',
    principalTitle: 'Principal & Academic Lead',
    principalMessage:
      'Welcome to our demonstration campus portal. Every student, guardian, invoice, and report card shown here is synthetic pilot sample data.',
    admissionsInfo:
      'Fictional Pilot Admissions Notice: Contact the demo school office to preview admissions workflows.',
    contactEmail: school.email,
    contactPhone: school.phone,
    contactAddress: school.address,
    facilities: [
      { title: 'STEM & Computer Lab', description: 'Modern science & digital computing classrooms.' },
      { title: 'School Library', description: 'Quiet study hall and curriculum archive.' },
      { title: 'Sports & Activities', description: 'Structured athletics and leadership clubs.' },
    ],
    galleryImages: [
      { caption: 'Campus Courtyard', imageUrl: '/src/assets/images/hero_steward_campus_1796262908213.jpg' },
      { caption: 'Library Commons', imageUrl: '/src/assets/images/website_template_library_1796262908168.jpg' },
      { caption: 'Science Lab', imageUrl: '/src/assets/images/website_template_science_1796262909817.jpg' },
    ],
    newsEvents: [
      {
        title: 'First Terminal Demo Schedule Published',
        date: today,
        summary: 'Sample examination notice for the fictional Grade 9 and Grade 10 pilot classes.',
      },
    ],
    updatedAt: now,
  };

  try {
    await setDoc(doc(db, 'schools', schoolId), school);

    const batch = writeBatch(db);
    batch.set(doc(db, 'subscriptions', schoolId), subscription);
    batch.set(doc(db, 'schoolPaymentSettings', schoolId), paymentSettings);
    batch.set(doc(db, 'websites', schoolId), website);

    batch.set(doc(db, 'classes', 'demo_cls_9a'), {
      id: 'demo_cls_9a',
      schoolId,
      name: 'Grade 9',
      section: 'A',
      academicYear: '2026',
      room: '201',
      capacity: 40,
      createdAt: now,
    });
    batch.set(doc(db, 'classes', 'demo_cls_10a'), {
      id: 'demo_cls_10a',
      schoolId,
      name: 'Grade 10',
      section: 'A',
      academicYear: '2026',
      room: '204',
      capacity: 40,
      createdAt: now,
    });

    const demoSubjects = [
      { id: 'demo_sub_math', name: 'Mathematics', code: 'MATH-10', classId: 'demo_cls_10a' },
      { id: 'demo_sub_sci', name: 'Science', code: 'SCI-10', classId: 'demo_cls_10a' },
      { id: 'demo_sub_eng', name: 'English', code: 'ENG-10', classId: 'demo_cls_10a' },
    ];
    for (const sub of demoSubjects) {
      batch.set(doc(db, 'subjects', sub.id), {
        ...sub,
        schoolId,
        fullMarks: 100,
        passMarks: 32,
        createdAt: now,
      });
    }

    const demoStaff = [
      {
        id: 'demo_stf_1',
        employeeCode: 'EMP-001',
        staffType: 'principal',
        fullName: 'Ramesh Demo Adhikari',
        email: 'demo.principal@demo.steward.example',
        phone: '+977-9800000101',
        qualification: 'M.Ed. Educational Leadership',
        subjectsSummary: 'Administration',
        classesSummary: 'All Grades',
      },
      {
        id: 'demo_stf_2',
        employeeCode: 'EMP-002',
        staffType: 'teacher',
        fullName: 'Sita Demo Koirala',
        email: 'demo.teacher@demo.steward.example',
        phone: '+977-9800000102',
        qualification: 'M.Sc. Mathematics',
        subjectsSummary: 'Mathematics, Science',
        classesSummary: 'Grade 9 A, Grade 10 A',
      },
      {
        id: 'demo_stf_3',
        employeeCode: 'EMP-003',
        staffType: 'accountant',
        fullName: 'Nabin Demo Shrestha',
        email: 'demo.accountant@demo.steward.example',
        phone: '+977-9800000103',
        qualification: 'BBS Accounting',
        subjectsSummary: 'Accounts & Billing',
        classesSummary: 'Finance Office',
      },
    ];
    for (const stf of demoStaff) {
      batch.set(doc(db, 'teachers', stf.id), {
        ...stf,
        schoolId,
        scheduleSummary: 'Sun–Fri · 09:00–16:00',
        status: 'active',
        createdAt: now,
        updatedAt: now,
      });
    }

    const demoStudents = [
      {
        id: 'demo_stu_1',
        studentCode: 'DEMO-0001',
        fullName: 'Aarav Demo Bhattarai',
        classId: 'demo_cls_10a',
        className: 'Grade 10',
        section: 'A',
        rollNumber: '1',
        gender: 'Male',
        dob: '2011-05-14',
        guardianName: 'Hari Demo Bhattarai',
        guardianPhone: '+977-9800000201',
        guardianEmail: 'demo.guardian1@demo.steward.example',
        emergencyContact: '+977-9800000291',
        address: 'Demo Ward 6, Pokhara',
      },
      {
        id: 'demo_stu_2',
        studentCode: 'DEMO-0002',
        fullName: 'Prativa Demo Gurung',
        classId: 'demo_cls_10a',
        className: 'Grade 10',
        section: 'A',
        rollNumber: '2',
        gender: 'Female',
        dob: '2011-08-22',
        guardianName: 'Maya Demo Gurung',
        guardianPhone: '+977-9800000202',
        guardianEmail: 'demo.guardian2@demo.steward.example',
        emergencyContact: '+977-9800000292',
        address: 'Demo Ward 8, Pokhara',
      },
      {
        id: 'demo_stu_3',
        studentCode: 'DEMO-0003',
        fullName: 'Bikash Demo Tamang',
        classId: 'demo_cls_9a',
        className: 'Grade 9',
        section: 'A',
        rollNumber: '1',
        gender: 'Male',
        dob: '2012-02-11',
        guardianName: 'Pemba Demo Tamang',
        guardianPhone: '+977-9800000203',
        guardianEmail: 'demo.guardian3@demo.steward.example',
        emergencyContact: '+977-9800000293',
        address: 'Demo Ward 11, Pokhara',
      },
    ];
    for (const stu of demoStudents) {
      batch.set(doc(db, 'students', stu.id), {
        ...stu,
        schoolId,
        admissionDate: '2026-04-14',
        status: 'active',
        createdAt: now,
        updatedAt: now,
      });
      batch.set(doc(db, 'attendance', `demo_att_${stu.id}_${today}`), {
        id: `demo_att_${stu.id}_${today}`,
        schoolId,
        targetType: 'student',
        targetId: stu.id,
        targetName: stu.fullName,
        classId: stu.classId,
        date: today,
        status: 'present',
        markedByUid: actorUid,
        createdAt: now,
      });
    }

    batch.set(doc(db, 'examinations', 'demo_exm_1'), {
      id: 'demo_exm_1',
      schoolId,
      title: 'First Terminal Pilot Exam 2026',
      term: 'Term 1',
      classId: 'demo_cls_10a',
      className: 'Grade 10 A',
      startDate: today,
      endDate: today,
      subjects: [
        { subjectName: 'Mathematics', maxMarks: 100, passMarks: 32, examDate: today },
        { subjectName: 'Science', maxMarks: 100, passMarks: 32, examDate: today },
        { subjectName: 'English', maxMarks: 100, passMarks: 32, examDate: today },
      ],
      published: true,
      status: 'completed',
      createdAt: now,
    });

    batch.set(doc(db, 'marks', 'demo_exm_1_demo_stu_1'), {
      id: 'demo_exm_1_demo_stu_1',
      schoolId,
      examId: 'demo_exm_1',
      examTitle: 'First Terminal Pilot Exam 2026',
      studentId: 'demo_stu_1',
      studentName: 'Aarav Demo Bhattarai',
      classId: 'demo_cls_10a',
      rollNumber: '1',
      scores: [
        { subjectName: 'Mathematics', obtained: 88, maxMarks: 100, passMarks: 32 },
        { subjectName: 'Science', obtained: 84, maxMarks: 100, passMarks: 32 },
        { subjectName: 'English', obtained: 82, maxMarks: 100, passMarks: 32 },
      ],
      totalObtained: 254,
      totalMax: 300,
      percentage: 84.67,
      grade: 'A',
      published: true,
      enteredByUid: actorUid,
      updatedAt: now,
    });

    batch.set(doc(db, 'feeStructures', 'demo_fs_1'), {
      id: 'demo_fs_1',
      schoolId,
      title: 'Grade 10 Monthly Tuition (Demo)',
      classId: 'demo_cls_10a',
      className: 'Grade 10 A',
      admissionFee: 0,
      tuitionFee: 3500,
      examFee: 500,
      transportFee: 0,
      otherFee: 0,
      currency: 'NPR',
      frequency: 'monthly',
      createdAt: now,
    });

    batch.set(doc(db, 'invoices', 'demo_inv_1'), {
      id: 'demo_inv_1',
      schoolId,
      invoiceNumber: 'DEMO-INV-001',
      studentId: 'demo_stu_1',
      studentName: 'Aarav Demo Bhattarai',
      classId: 'demo_cls_10a',
      guardianEmail: 'demo.guardian1@demo.steward.example',
      title: 'Grade 10 Monthly Tuition (Demo)',
      items: [
        { label: 'Tuition Fee', amount: 3500 },
        { label: 'Exam Fee', amount: 500 },
      ],
      totalAmount: 4000,
      paidAmount: 0,
      dueDate: today,
      status: 'unpaid',
      createdAt: now,
      updatedAt: now,
    });

    batch.set(doc(db, 'notices', 'demo_ntc_1'), {
      id: 'demo_ntc_1',
      schoolId,
      title: 'Welcome to the Steward Pilot Demo Campus',
      body: 'This school workspace displays fictional demonstration data only. No real student or parent records are stored here.',
      category: 'announcement',
      audience: 'all',
      publishedToWebsite: true,
      authorUid: actorUid,
      authorName: 'VisionLance Super Admin',
      createdAt: now,
    });

    await batch.commit();

    await logAudit({
      actorUid,
      actorEmail,
      actorRole: 'super_admin',
      schoolId,
      action: 'PILOT_DEMO_SCHOOL_SEEDED',
      targetType: 'school',
      targetId: schoolId,
      details: `Seeded fictional Pilot Demo School "${schoolName}" (${slug}) with synthetic students, staff, classes, exams, invoices, and website.`,
    });

    return { schoolId, schoolName, slug };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `schools/${schoolId}`);
  }
}
