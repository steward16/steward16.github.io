import React, { useState } from 'react';
import {
  ArrowLeft,
  ShieldCheck,
  FileText,
  LifeBuoy,
  Mail,
  ExternalLink,
  Copy,
  Check,
  Sun,
  Moon,
  Send,
} from 'lucide-react';
import { StewardMark } from './StewardLogo';
import { VisionLanceSocialLinks } from './SocialLinks';
import { getEffectiveFestivalState } from '../lib/festivals';
import type { FestivalConfig } from '../types/steward';

export type LegalSection = 'privacy' | 'terms' | 'support';

interface LegalSupportViewProps {
  initialSection: LegalSection;
  festivalConfig?: FestivalConfig | null;
  darkMode: boolean;
  onToggleTheme: () => void;
  onChangeSection: (section: LegalSection) => void;
  onBackToHome: () => void;
}

export const LegalSupportView: React.FC<LegalSupportViewProps> = ({
  initialSection,
  festivalConfig,
  darkMode,
  onToggleTheme,
  onChangeSection,
  onBackToHome,
}) => {
  const festival = getEffectiveFestivalState(festivalConfig);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copiedInquiry, setCopiedInquiry] = useState(false);

  const [contactName, setContactName] = useState('');
  const [contactSchool, setContactSchool] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactTopic, setContactTopic] = useState('School Onboarding & Trial');
  const [contactMessage, setContactMessage] = useState('');

  const handleCopyEmail = () => {
    void navigator.clipboard.writeText('visionlance16@gmail.com').then(() => {
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2500);
    });
  };

  const buildMailtoHref = () => {
    const subject = `[Steward Support] ${contactTopic}${contactSchool.trim() ? ` — ${contactSchool.trim()}` : ''}`;
    const body = [
      `Name: ${contactName.trim() || 'N/A'}`,
      `School / Organization: ${contactSchool.trim() || 'N/A'}`,
      `Reply Email: ${contactEmail.trim() || 'N/A'}`,
      `Topic: ${contactTopic}`,
      '',
      contactMessage.trim(),
    ].join('\n');
    return `mailto:visionlance16@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  const handleCopyInquiry = () => {
    const formatted = [
      `To: visionlance16@gmail.com`,
      `Subject: [Steward Support] ${contactTopic}${contactSchool.trim() ? ` — ${contactSchool.trim()}` : ''}`,
      `Name: ${contactName.trim() || 'N/A'}`,
      `School / Organization: ${contactSchool.trim() || 'N/A'}`,
      `Reply Email: ${contactEmail.trim() || 'N/A'}`,
      '',
      contactMessage.trim(),
    ].join('\n');
    void navigator.clipboard.writeText(formatted).then(() => {
      setCopiedInquiry(true);
      window.setTimeout(() => setCopiedInquiry(false), 2500);
    });
  };

  const tabs: { id: LegalSection; label: string; icon: React.ReactNode }[] = [
    { id: 'privacy', label: 'Privacy Policy', icon: <ShieldCheck className="w-4 h-4" /> },
    { id: 'terms', label: 'Terms of Service', icon: <FileText className="w-4 h-4" /> },
    { id: 'support', label: 'Support Contact', icon: <LifeBuoy className="w-4 h-4" /> },
  ];

  return (
    <div className={`min-h-screen ${festival.theme.pageCanvasClass} text-slate-900 dark:text-slate-100 flex flex-col`}>
      {festival.active && festival.theme.garlandBarClass && (
        <div className={`h-1 w-full ${festival.theme.garlandBarClass}`} aria-hidden="true" />
      )}
      <header className="sticky top-0 z-20 border-b border-slate-200/90 dark:border-slate-800 bg-white/95 dark:bg-[#0B172A]/95 backdrop-blur-sm px-6 py-3.5">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBackToHome}
            className="flex items-center gap-2.5 text-left whitespace-nowrap"
          >
            <StewardMark size={28} />
            <span className="font-bold text-base font-display">Steward</span>
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle light or dark theme"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onBackToHome}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Return to Home
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-10 space-y-6">
        <div className="flex flex-wrap items-center gap-2 p-1.5 rounded-xl bg-white dark:bg-[#0E1A2F] border border-slate-200 dark:border-slate-800 w-fit">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onChangeSection(t.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
                initialSection === t.id
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>

        {initialSection === 'privacy' && (
          <article className="bg-white dark:bg-[#0E1A2F] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6 shadow-xs">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-4 space-y-1">
              <p className="text-xs font-semibold text-cyan-700 dark:text-cyan-400">
                Steward by VisionLance · Privacy &amp; Data Handling
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Privacy Policy</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Last updated: December 6, 2026 · Operated by VisionLance (Founder: Grish Bhat)
              </p>
            </div>

            <div className="space-y-5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              <section className="space-y-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  1. Information We Collect
                </h2>
                <p>
                  Steward collects only the operational information needed to run isolated school workspaces, authenticate authorized users, and verify Steward subscriptions:
                </p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>
                    <strong>School &amp; Institutional Records:</strong> School name, slug/subdomain, address (province, district, municipality), official email, phone number, academic classes, subjects, timetables, campus notices, and school website builder content.
                  </li>
                  <li>
                    <strong>Student &amp; Parent / Guardian Records:</strong> Student name, roll/student code, class and section, gender, date of birth (when entered by the school), guardian name, guardian phone, guardian email, emergency contact, attendance, homework submissions, exam marks, and school fee invoices.
                  </li>
                  <li>
                    <strong>Staff &amp; Educator Records:</strong> Teacher, Principal, Accountant, and Staff names, contact emails, phone numbers, role assignments, schedules, and Firebase user identifiers.
                  </li>
                  <li>
                    <strong>Platform Subscription Billing Records:</strong> Selected NPR subscription plans, festival discount records, manual eSewa transaction IDs, submitted payment amounts, uploaded payment confirmation screenshots, and security/audit trail logs.
                  </li>
                </ul>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  2. Why Information Is Collected
                </h2>
                <p>
                  Information is collected strictly to deliver Steward&apos;s school ERP and website features: verifying account sign-in and school invitation keys, recording daily attendance and academic results, managing parent-school tuition invoices, publishing school notices, verifying manual eSewa subscription payments, preventing duplicate transaction fraud, and responding to official support requests.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  3. How Information Is Stored and Protected
                </h2>
                <p>
                  Account authentication is handled through Google Firebase Authentication, and workspace records are stored in Google Cloud Firestore over HTTPS. Multi-tenant data isolation and role-based permissions are enforced directly through server-side Firestore Security Rules rather than client-side filtering alone. Payment proofs and duplicate transaction ID locks are stored strictly for administrative verification and auditability. While we apply technical safeguards aligned with Firebase best practices, no internet-hosted service can guarantee absolute immunity from every risk, and Steward does not claim external third-party compliance certifications beyond these controls.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  4. Who Can Access the Information
                </h2>
                <ul className="list-disc pl-5 space-y-1">
                  <li>
                    <strong>Strict School Boundary:</strong> Users of one school cannot read or write student, staff, attendance, exam, or fee records of another school.
                  </li>
                  <li>
                    <strong>Role-Based School Access:</strong> School Administrators and Principals manage institutional setup and directories; Teachers access classes, attendance, homework, and marks; Accountants manage fee plans and student receipts; Students and Parents may view only their own linked student attendance, published results, notices, and tuition invoices.
                  </li>
                  <li>
                    <strong>Tuition vs. Platform Payments:</strong> Student fee payments are configured and received directly by each school&apos;s own bank, QR, or merchant accounts. VisionLance processes only Steward software subscription payments.
                  </li>
                  <li>
                    <strong>VisionLance Super Admins:</strong> Authorized VisionLance platform administrators access school metadata, manual eSewa payment proofs, support tickets, and security logs solely to operate the platform, verify NPR subscriptions, and assist schools.
                  </li>
                </ul>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  5. Data Retention Policy
                </h2>
                <p>
                  School records remain retained for as long as the school&apos;s Steward workspace stays active so historical attendance, mark sheets, and fee receipts stay available across academic terms. If a school workspace or individual user account is deleted, active operational workspace records are removed promptly, while minimal financial verification records (such as approved transaction IDs) and security audit logs may be retained to prevent duplicate payment reuse and maintain accounting integrity.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  6. How Schools Can Export or Delete Data
                </h2>
                <p>
                  School Administrators and Principals can download a complete school JSON backup (from Workspace Settings) and module CSV reports (for students, staff, attendance, fees, and classes) at any time prior to changes or cancellation. Users may permanently delete their personal account in Workspace Settings (excluding protected Steward Super Admin platform accounts), and School Administrators may permanently delete their entire school workspace—which also removes its published school website—or request export/deletion assistance directly from VisionLance support.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  7. Privacy Contact
                </h2>
                <p>
                  For privacy questions, data correction requests, school export assistance, or account deletion support, contact VisionLance at{' '}
                  <a
                    href="mailto:visionlance16@gmail.com"
                    className="font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
                  >
                    visionlance16@gmail.com
                  </a>{' '}
                  or use the Support Contact page.
                </p>
              </section>
            </div>
          </article>
        )}

        {initialSection === 'terms' && (
          <article className="bg-white dark:bg-[#0E1A2F] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6 shadow-xs">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-4 space-y-1">
              <p className="text-xs font-semibold text-cyan-700 dark:text-cyan-400">
                Steward by VisionLance · Platform Terms
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Terms of Service</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Last updated: December 6, 2026 · Operated by VisionLance
              </p>
            </div>

            <div className="space-y-5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              <section className="space-y-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  1. School Responsibilities &amp; Workspace Authority
                </h2>
                <p>
                  By registering a school or using Steward, School Administrators confirm they are authorized by their institution to enter and manage student, parent, staff, academic, and fee records. Schools are responsible for issuing invitation keys only to verified members, securing institutional devices, maintaining accurate student/parent contacts, obtaining appropriate institutional permissions for student records, and verifying family tuition receipts independently before marking invoices settled.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  2. 7-Day Trial, NPR Plans &amp; Manual eSewa Verification
                </h2>
                <p>
                  Every new school begins with a 7-day full-featured trial. Paid plans are billed in Nepalese Rupees (NPR) monthly or annually (plus any active seasonal festival discount configured by Steward Administration). For manual eSewa QR payments, schools must submit their exact school name, expected NPR amount, unique eSewa transaction ID, and payment screenshot. Uploaded screenshots alone never auto-activate plans—every payment stays in <span className="font-semibold">Pending Verification</span> until a Steward Super Admin confirms actual settlement in VisionLance&apos;s eSewa account. Duplicate transaction IDs are rejected globally across all schools. Automated card checkout is only offered when a verified payment gateway is explicitly configured on the server.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  3. Subscription Cancellation Rules
                </h2>
                <p>
                  Subscriptions do not auto-charge payment wallets without user submission. Schools may cancel or choose not to renew at any time prior to the next billing cycle by refraining from submitting a renewal payment or emailing{' '}
                  <a
                    href="mailto:visionlance16@gmail.com"
                    className="font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
                  >
                    visionlance16@gmail.com
                  </a>{' '}
                  before expiry. Existing active plan access continues until the end of the approved billing period unless suspended for policy violations or deleted by the School Administrator.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  4. Refund &amp; Payment Dispute Procedures
                </h2>
                <p>
                  Because subscriptions activate after manual verification, approved subscription periods are generally non-refundable once activated. However, if a school experiences a verified duplicate payment, accidental overpayment, or rejected settlement discrepancy, the School Administrator may open a dispute within 14 calendar days by emailing{' '}
                  <a
                    href="mailto:visionlance16@gmail.com"
                    className="font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
                  >
                    visionlance16@gmail.com
                  </a>{' '}
                  with the School Name, Order ID, Transaction ID, and eSewa/bank statement evidence. VisionLance reviews and responds within 3–5 business days and returns confirmed duplicate or unallocated funds to the originating verified account.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  5. Account &amp; School Suspension Procedures
                </h2>
                <p>
                  Steward Administration may temporarily suspend or terminate a school workspace or individual user account if falsified payment screenshots, reused transaction IDs, unauthorized cross-tenant access attempts, or unlawful published content are detected, or if a school workspace enters extended non-payment. Whenever a school is suspended or deleted by its School Administrator or Steward Administration, its public school website is also immediately suspended or permanently removed. Schools may appeal suspensions via official support email.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  6. Data Ownership &amp; Deletion Rules
                </h2>
                <p>
                  Each school retains full ownership of all institutional data, student directories, exam records, fee ledgers, and school website content it creates on Steward. Schools are strongly advised to export CSV reports and download a Full JSON School Backup from Workspace Settings before performing any deletion. Permanent school workspace deletion removes operational workspace records and the published school website irreversibly.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  7. Acceptable Use, Availability &amp; Maintenance Limitations
                </h2>
                <p>
                  Users must not attempt to bypass authentication, probe another institution&apos;s workspace, upload malicious scripts, impersonate school staff, or submit fabricated billing proofs. Official platform announcements inside the notification bell are issued solely by authorized Steward Admins. While VisionLance works to keep Steward dependable for daily school operations, Steward is provided on an as-available basis and may experience brief scheduled maintenance windows or upstream cloud/network interruptions.
                </p>
              </section>
            </div>
          </article>
        )}

        {initialSection === 'support' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-5 bg-white dark:bg-[#0E1A2F] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5 shadow-xs">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-cyan-700 dark:text-cyan-400">
                  VisionLance &amp; Steward Support Desk
                </p>
                <h1 className="text-2xl font-bold tracking-tight">Support Contact</h1>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Reach the VisionLance team for school onboarding, NPR subscription verification, custom domain setup, or security inquiries.
                </p>
              </div>

              <div className="space-y-3 text-xs">
                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 space-y-2">
                  <p className="font-semibold text-slate-900 dark:text-white">Official Support Email</p>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <a
                      href="mailto:visionlance16@gmail.com"
                      className="inline-flex items-center gap-1.5 font-mono font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      visionlance16@gmail.com
                    </a>
                    <button
                      type="button"
                      onClick={handleCopyEmail}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-300 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800 font-semibold"
                    >
                      {copiedEmail ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                      {copiedEmail ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 space-y-1.5">
                  <p className="font-semibold text-slate-900 dark:text-white">VisionLance Website</p>
                  <a
                    href="https://visionlance.github.io/"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 font-semibold text-blue-600 dark:text-cyan-400 hover:underline"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    visionlance.github.io
                  </a>
                </div>

                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 space-y-2">
                  <p className="font-semibold text-slate-900 dark:text-white">
                    Official Social Channels
                  </p>
                  <VisionLanceSocialLinks compact />
                </div>

                <div className="p-3.5 rounded-xl border border-blue-200/80 dark:border-slate-800 bg-blue-50/60 dark:bg-slate-900/50 space-y-1">
                  <p className="font-semibold text-slate-900 dark:text-white">
                    For Teachers, Students &amp; Parents
                  </p>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                    Need a school invitation key, grade update, or tuition receipt verification? Please contact your School Administrator directly inside your school&apos;s contact details.
                  </p>
                </div>
              </div>
            </section>

            <section className="lg:col-span-7 bg-white dark:bg-[#0E1A2F] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 shadow-xs">
              <div>
                <h2 className="text-lg font-bold">Send a Support Message</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Prepare your inquiry to open directly in your email app or copy it for quick sending. (Already signed in as a School Admin? You can also submit live tickets inside your School Workspace under Notices &amp; Support.)
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-medium mb-1">Your Name</label>
                  <input
                    type="text"
                    placeholder="e.g., Sita Sharma"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">School / Institution Name</label>
                  <input
                    type="text"
                    placeholder="e.g., Himalayan Model School"
                    value={contactSchool}
                    onChange={(e) => setContactSchool(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Reply Email</label>
                  <input
                    type="email"
                    placeholder="you@school.edu.np"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Support Topic</label>
                  <select
                    value={contactTopic}
                    onChange={(e) => setContactTopic(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="School Onboarding & Trial">School Onboarding &amp; 7-Day Trial</option>
                    <option value="Subscription & eSewa Verification">Subscription &amp; eSewa Verification</option>
                    <option value="Website Builder & Domain">Website Builder &amp; Custom Domain</option>
                    <option value="Privacy, Account or School Deletion">Privacy, Account or School Deletion</option>
                    <option value="Technical Support">Technical Support</option>
                  </select>
                </div>
              </div>

              <div className="text-xs">
                <label className="block font-medium mb-1">Message</label>
                <textarea
                  rows={5}
                  placeholder="Describe how VisionLance support can help your school..."
                  value={contactMessage}
                  onChange={(e) => setContactMessage(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href={buildMailtoHref()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                  Email Support Desk
                </a>
                <button
                  type="button"
                  onClick={handleCopyInquiry}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold transition-colors"
                >
                  {copiedInquiry ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedInquiry ? 'Copied Message' : 'Copy Support Message'}
                </button>
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
};
