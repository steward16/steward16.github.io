export type UserRole =
  | 'super_admin'
  | 'school_admin'
  | 'principal'
  | 'teacher'
  | 'student'
  | 'parent'
  | 'accountant'
  | 'staff';

export const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: 'Platform Super Admin',
  school_admin: 'School Administrator',
  principal: 'Principal',
  teacher: 'Teacher',
  student: 'Student',
  parent: 'Parent / Guardian',
  accountant: 'School Accountant',
  staff: 'School Staff',
};

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  schoolId?: string;
  schoolName?: string;
  status: 'active' | 'inactive' | 'pending';
  phone?: string;
  linkedStudentId?: string;
  inviteId?: string;
  photoUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface GradingRule {
  grade: string;
  minPercent: number;
  maxPercent: number;
  gpa: number;
  remark: string;
}

export interface School {
  id: string;
  name: string;
  slug: string;
  tagline?: string;
  email: string;
  phone?: string;
  address?: string;
  city?: string;
  country?: string;
  logoUrl?: string;
  ownerUid: string;
  status: 'active' | 'inactive' | 'suspended' | 'pending';
  gradingScale?: GradingRule[];
  createdAt: string;
  updatedAt: string;
}

export interface SchoolInvite {
  id: string;
  schoolId: string;
  schoolName: string;
  email: string;
  fullName: string;
  role: Exclude<UserRole, 'super_admin'>;
  linkedStudentId?: string;
  status: 'pending' | 'claimed' | 'revoked';
  createdByUid: string;
  createdAt: string;
}

export interface SchoolClass {
  id: string;
  schoolId: string;
  name: string;
  section: string;
  academicYear: string;
  classTeacherId?: string;
  room?: string;
  capacity?: number;
  createdAt: string;
}

export interface Subject {
  id: string;
  schoolId: string;
  name: string;
  code: string;
  classId?: string;
  teacherId?: string;
  fullMarks?: number;
  passMarks?: number;
  createdAt: string;
}

export interface Student {
  id: string;
  schoolId: string;
  studentCode: string;
  fullName: string;
  classId: string;
  className: string;
  section: string;
  rollNumber: string;
  gender?: string;
  dob?: string;
  photoUrl?: string;
  guardianName: string;
  guardianPhone: string;
  guardianEmail?: string;
  emergencyContact?: string;
  address?: string;
  admissionDate?: string;
  status: 'active' | 'inactive' | 'graduated';
  userId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StaffMember {
  id: string;
  schoolId: string;
  employeeCode: string;
  staffType: 'teacher' | 'principal' | 'accountant' | 'staff';
  fullName: string;
  email: string;
  phone: string;
  qualification?: string;
  subjectsSummary?: string;
  classesSummary?: string;
  scheduleSummary?: string;
  status: 'active' | 'inactive';
  userId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AttendanceRecord {
  id: string;
  schoolId: string;
  targetType: 'student' | 'teacher';
  targetId: string;
  targetName: string;
  classId?: string;
  date: string;
  status: 'present' | 'absent' | 'late';
  remarks?: string;
  markedByUid: string;
  createdAt: string;
}

export interface ExamSubjectSpec {
  subjectName: string;
  maxMarks: number;
  passMarks: number;
  examDate: string;
}

export interface Examination {
  id: string;
  schoolId: string;
  title: string;
  term?: string;
  classId: string;
  className: string;
  startDate: string;
  endDate: string;
  subjects: ExamSubjectSpec[];
  published: boolean;
  status: 'scheduled' | 'ongoing' | 'completed';
  createdAt: string;
}

export interface SubjectScore {
  subjectName: string;
  obtained: number;
  maxMarks: number;
  passMarks: number;
}

export interface ExamMark {
  id: string;
  schoolId: string;
  examId: string;
  examTitle: string;
  studentId: string;
  studentName: string;
  classId: string;
  rollNumber?: string;
  scores: SubjectScore[];
  totalObtained: number;
  totalMax: number;
  percentage: number;
  grade: string;
  published: boolean;
  enteredByUid: string;
  updatedAt: string;
}

export interface Homework {
  id: string;
  schoolId: string;
  title: string;
  description: string;
  classId: string;
  className: string;
  subjectName: string;
  dueDate: string;
  attachmentName?: string;
  attachmentDataUrl?: string;
  teacherUid: string;
  teacherName: string;
  createdAt: string;
}

export interface AssignmentSubmission {
  id: string;
  schoolId: string;
  homeworkId: string;
  studentId: string;
  studentName: string;
  studentUid: string;
  submissionText: string;
  fileName?: string;
  fileDataUrl?: string;
  status: 'submitted' | 'reviewed' | 'completed';
  feedback?: string;
  grade?: string;
  submittedAt: string;
  reviewedAt?: string;
}

export interface TimetableSlot {
  id: string;
  schoolId: string;
  classId: string;
  className: string;
  dayOfWeek: 'Sunday' | 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday';
  periodNumber: number;
  startTime: string;
  endTime: string;
  subjectName: string;
  teacherId: string;
  teacherName: string;
  room: string;
  createdAt: string;
}

export interface FeeStructure {
  id: string;
  schoolId: string;
  title: string;
  classId: string;
  className: string;
  admissionFee: number;
  tuitionFee: number;
  examFee: number;
  transportFee: number;
  otherFee: number;
  currency: string;
  frequency: 'monthly' | 'term' | 'annual' | 'one_time';
  createdAt: string;
}

export interface InvoiceItem {
  label: string;
  amount: number;
}

export interface Invoice {
  id: string;
  schoolId: string;
  invoiceNumber: string;
  studentId: string;
  studentName: string;
  classId: string;
  guardianEmail?: string;
  title: string;
  items: InvoiceItem[];
  totalAmount: number;
  paidAmount: number;
  dueDate: string;
  status: 'unpaid' | 'partial' | 'paid' | 'overdue';
  createdAt: string;
  updatedAt: string;
}

export interface SchoolPayment {
  id: string;
  schoolId: string;
  invoiceId: string;
  invoiceNumber: string;
  studentId: string;
  studentName: string;
  amount: number;
  currency: string;
  method: 'esewa' | 'khalti' | 'card' | 'bank_transfer' | 'manual_qr' | 'cash';
  transactionRef: string;
  status: 'pending_verification' | 'verified' | 'rejected';
  receiptNumber?: string;
  paidByUid: string;
  verifiedByUid?: string;
  notes?: string;
  createdAt: string;
}

export interface SchoolPaymentSettings {
  schoolId: string;
  esewaEnabled: boolean;
  esewaMerchantCode?: string;
  esewaDisplayName?: string;
  khaltiEnabled: boolean;
  khaltiMerchantName?: string;
  cardEnabled: boolean;
  cardProviderNote?: string;
  bankTransferEnabled: boolean;
  bankDetails?: string;
  manualQrEnabled: boolean;
  manualQrImage?: string;
  manualQrInstructions?: string;
  updatedAt: string;
}

export interface SubscriptionPlan {
  id: string;
  code: string;
  name: string;
  tagline: string;
  monthlyPriceNpr: number;
  annualPriceNpr: number;
  maxStudents: number;
  maxTeachers: number;
  websiteBuilderEnabled: boolean;
  examModuleEnabled: boolean;
  feeModuleEnabled: boolean;
  parentPortalEnabled: boolean;
  features: string[];
  active: boolean;
  updatedAt: string;
}

export interface SchoolSubscription {
  schoolId: string;
  planId: string;
  planCode: string;
  planName: string;
  billingCycle: 'monthly' | 'annual' | 'trial';
  status: 'trial' | 'active' | 'pending_payment' | 'expired' | 'suspended' | 'cancelled';
  startDate: string;
  expiresAt: string;
  maxStudents: number;
  maxTeachers: number;
  websiteBuilderEnabled: boolean;
  examModuleEnabled: boolean;
  feeModuleEnabled: boolean;
  parentPortalEnabled: boolean;
  autoRenew?: boolean;
  updatedAt: string;
}

export type FestivalPresetId =
  | 'auto'
  | 'none'
  | 'new_year'
  | 'nepali_new_year'
  | 'christmas'
  | 'dashain'
  | 'tihar'
  | 'eid'
  | 'holi'
  | 'custom';

export interface FestivalConfig {
  id: string;
  mode: 'auto' | 'manual' | 'off';
  preset: FestivalPresetId;
  customName?: string;
  customGreeting?: string;
  customBadge?: string;
  discountPercent: number;
  bannerEnabled: boolean;
  updatedAt: string;
  updatedByUid?: string;
}

export interface SubscriptionOrder {
  id: string;
  schoolId: string;
  schoolName: string;
  planId: string;
  planCode: string;
  planName: string;
  billingCycle: 'monthly' | 'annual';
  amountNpr: number;
  baseAmountNpr?: number;
  discountPercent?: number;
  festivalId?: string;
  festivalName?: string;
  currency: 'NPR';
  paymentMethod: 'esewa_manual_qr' | 'card_gateway';
  status: 'pending' | 'pending_verification' | 'paid' | 'rejected' | 'failed' | 'cancelled';
  createdByUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface SubscriptionPayment {
  id: string;
  schoolId: string;
  schoolName: string;
  orderId: string;
  planId: string;
  planName: string;
  billingCycle: 'monthly' | 'annual';
  amountNpr: number;
  expectedAmountNpr?: number;
  submittedAmountNpr?: number;
  baseAmountNpr?: number;
  discountPercent?: number;
  festivalId?: string;
  festivalName?: string;
  currency: 'NPR';
  method: 'esewa_manual_qr' | 'card_gateway';
  transactionId: string;
  normalizedTransactionId?: string;
  proofImageDataUrl?: string;
  status: 'pending_verification' | 'approved' | 'rejected' | 'failed';
  receiptNumber?: string;
  submittedByUid: string;
  esewaReceiptConfirmed?: boolean;
  reviewedByUid?: string;
  reviewedByEmail?: string;
  reviewNote?: string;
  reviewedAt?: string;
  createdAt: string;
}

export interface StewardPaymentProviderConfig {
  esewaQrEnabled: boolean;
  esewaAccountName: string;
  esewaInstructions: string;
  esewaQrImageDataUrl?: string;
  cardGatewayEnabled: boolean;
  cardGatewayName: string;
  cardGatewayMode?: 'unconfigured' | 'test' | 'live';
  currency: 'NPR';
  updatedAt: string;
  updatedBy?: string;
}

export interface WebsiteFacility {
  title: string;
  description: string;
}

export interface WebsiteNewsItem {
  title: string;
  date: string;
  summary: string;
}

export interface WebsiteCustomSection {
  id: string;
  page: 'home' | 'about' | 'admissions' | 'facilities';
  type: 'text' | 'banner' | 'two_column' | 'cta' | 'highlights';
  title: string;
  subtitle?: string;
  body: string;
  imageUrl?: string;
  buttonLabel?: string;
  buttonTarget?: 'admissions' | 'about' | 'contact' | 'notices';
}

export interface SchoolWebsite {
  schoolId: string;
  slug: string;
  customDomain?: string;
  template: 'himalayan_crest' | 'modern_academy' | 'classic_heritage';
  published: boolean;
  suspended?: boolean;
  schoolName: string;
  tagline?: string;
  logoUrl?: string;
  primaryColor?: string;
  accentColor?: string;
  heroTitle?: string;
  heroSubtitle?: string;
  heroImageUrl?: string;
  aboutTitle?: string;
  aboutBody?: string;
  principalName?: string;
  principalTitle?: string;
  principalMessage?: string;
  admissionsInfo?: string;
  contactEmail?: string;
  contactPhone?: string;
  contactAddress?: string;
  facilities?: WebsiteFacility[];
  galleryImages?: { caption: string; imageUrl: string }[];
  newsEvents?: WebsiteNewsItem[];
  customSections?: WebsiteCustomSection[];
  hiddenPages?: string[];
  updatedAt: string;
}

export interface Notice {
  id: string;
  schoolId: string;
  title: string;
  body: string;
  category: 'announcement' | 'exam' | 'holiday' | 'event' | 'fee';
  audience: 'all' | 'teachers' | 'students' | 'parents';
  publishedToWebsite: boolean;
  authorUid: string;
  authorName: string;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  schoolId: string;
  recipientUid: string;
  recipientRole?: string;
  title: string;
  message: string;
  type: string;
  read: boolean;
  linkTab?: string;
  createdAt: string;
}

export interface PlatformNotification {
  id: string;
  title: string;
  message: string;
  category: 'announcement' | 'update' | 'maintenance' | 'alert';
  senderUid: string;
  senderName: string;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  schoolId: string;
  schoolName: string;
  createdByUid: string;
  createdByEmail: string;
  subject: string;
  category: string;
  priority: 'low' | 'medium' | 'high';
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  attachmentName?: string;
  attachmentDataUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SupportMessage {
  id: string;
  ticketId: string;
  schoolId: string;
  senderUid: string;
  senderName: string;
  senderRole: string;
  body: string;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  actorRole: string;
  schoolId?: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  createdAt: string;
}

export interface GatewayStatusResponse {
  cardGatewayConfigured: boolean;
  providerName: string;
  mode: 'unconfigured' | 'test' | 'live';
  supportedCurrency: 'NPR';
  missingRequirements: string[];
}

export interface SuperAdminSecurityConfig {
  saltHex: string;
  hashHex: string;
  iterations: number;
  algorithm: 'PBKDF2-SHA256';
  allowedEmail: string;
  configuredByUid: string;
  configuredByEmail: string;
  updatedAt: string;
}

export interface BackendSuperAdminAccount {
  id: string;
  email: string;
  name: string;
  status: 'active' | 'suspended';
  createdAt: string;
  createdBy?: string;
  lastLoginAt?: string;
}

export interface SuperAdminSessionState {
  token: string;
  expiresAt: string;
  inactivityTimeoutMinutes: number;
  admin: BackendSuperAdminAccount;
}

export interface PlatformSettings {
  platformName: string;
  supportEmail: string;
  defaultCountry: string;
  defaultTrialDays: number;
  requireSchoolApproval: boolean;
  inactivityTimeoutMinutes: number;
  baseDomain: string;
  updatedAt: string;
}

export interface SecurityEvent {
  id: string;
  type: string;
  actorEmail: string;
  details: string;
  success: boolean;
  ip: string;
  createdAt: string;
}

