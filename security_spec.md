# Steward Security Specification & Threat Model

## 1. Data Invariants
1. **Strict Tenant Isolation**: Every school-scoped document (`students`, `teachers`, `classes`, `subjects`, `attendance`, `examinations`, `marks`, `homework`, `assignments`, `timetables`, `feeStructures`, `invoices`, `schoolPayments`, `schoolPaymentSettings`, `websites`, `notices`, `supportTickets`) must carry an immutable `schoolId` matching an existing `/schools/{schoolId}` document.
2. **Role Integrity & No Self-Elevation**: No user may create or update their `/users/{uid}` document to assign `role: "super_admin"`, alter their `schoolId`, or elevate their own `role`/`status` after creation. Only Platform Super Admin (`senseispider17@gmail.com` verified or `/superAdmins/{uid}`) may grant `super_admin`.
3. **Subscription Payment Separation**: School fee payments (`/schoolPayments`) go strictly to each school's configured account. Steward subscription payments (`/subscriptionOrders`, `/subscriptionPayments`) go strictly to VisionLance. Neither collection may cross-reference or mutate the other.
4. **No Client-Side Subscription Activation or Arbitrary Discounts**: School users can create `/subscriptionOrders` (validated against `/subscriptionPlans` and `/platformConfig/festivalConfig`) and submit `/subscriptionPayments` with `status: "pending_verification"` and an atomic `/pendingTransactionIds/{normTx}` lock. Only Platform Super Admin may set `status: "approved"` or `"rejected"`, atomically lock `/usedTransactionIds/{txId}`, and activate `/subscriptions/{schoolId}`.
5. **Unpublished Exam Result Privacy**: Students and parents may only read `/marks/{markId}` and `/examinations/{examId}` results when `published == true`.
6. **PII & Finance Isolation**: `/users/{uid}`, `/students/{studentId}`, `/attendance`, `/invoices`, `/schoolPayments`, and `/schoolInvites` enforce strict role- and ownership-based access controls; parents and students can only access their own or linked student's records.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Cross-Tenant Student Read**: School A Admin attempts `get(/students/schoolB_student1)` -> Denied (`userSchoolId() != resource.data.schoolId`).
2. **Self-Promotion to Super Admin**: Authenticated user creates `/users/{uid}` with `role: "super_admin"` -> Denied.
3. **Role Escalation Update**: Teacher updates own `/users/{uid}` changing `role` from `"teacher"` to `"school_admin"` -> Denied (`affectedKeys()` forbids `role`/`schoolId`/`status` self-edits).
4. **Client-Side Subscription Activation**: School Admin updates `/subscriptions/{schoolId}` setting `status: "active"` or `planCode: "enterprise"` -> Denied (`isSuperAdmin()` required).
5. **Manual QR Self-Approval**: School Admin updates `/subscriptionPayments/{paymentId}` setting `status: "approved"` -> Denied (`isSuperAdmin()` required).
6. **Duplicate Transaction ID Replay**: Re-submitting or re-approving an already pending/used `transactionId` in `/pendingTransactionIds/{txId}` or `/usedTransactionIds/{txId}` -> Denied (`create` only when `!exists`).
7. **Unpublished Marks Snooping**: Student reads `/marks/{markId}` where `published == false` -> Denied.
8. **Shadow Field Injection**: Malicious client adds `isVerified: true` or `adminOverride: true` to a `/students` or `/invoices` write -> Denied (`hasOnly` validation blueprint).
9. **ID Poisoning Attack**: Writing document with 1,500-character document ID containing `/` or spaces -> Denied (`isValidId()` regex + size check).
10. **Blanket User Directory Scraping**: Unprivileged user executes `list(/users)` without tenant/owner scope -> Denied.
11. **Unverified Email Admin Spoof**: Token with `email: "senseispider17@gmail.com"` and `email_verified: false` -> Denied (`email_verified == true` enforced).
12. **Audit Log Tampering**: Any user attempts `update` or `delete` on `/auditLogs/{logId}` -> Denied (append-only).
