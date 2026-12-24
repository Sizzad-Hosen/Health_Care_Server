# CareFlow — Health Care Server (Backend API)

A production-ready TypeScript, Express.js, Prisma, and PostgreSQL backend for **CareFlow**, a digital healthcare appointment, consultation, prescription, and online payment platform.

---

## Live Links & Repositories

| Resource | URL |
| --- | --- |
| **Frontend App (Local / Live)** | `http://localhost:3000` *(update with deployed Vercel URL)* |
| **Backend API (Local / Live)** | `http://localhost:5000` *(update with deployed Render/Railway URL)* |
| **API Health Check** | `GET /health` |
| **Backend Repository** | https://github.com/Sizzad-Hosen/Health_Care_Server |
| **Frontend Repository** | https://github.com/Sizzad-Hosen/health-care-client |

---

## The Problem

Many clinics and healthcare providers still rely on phone bookings, manual registers, disconnected payment confirmation, and paper prescriptions. That leads to:

- **Double-booked doctor slots** when multiple patients attempt to book the same consultation window.
- **Unverified payment states** where appointments are confirmed before payment is validated on the server.
- **Scattered clinical records** where patient appointments, prescriptions, reviews, and payment receipts live in separate tools.
- **Weak access control** without clear boundaries between Patients, Doctors, and Administrators.

**CareFlow** solves this with a single role-based platform that enforces slot integrity, server-verified SSLCommerz online checkout, structured prescriptions, and full administrative oversight.

---

## User Roles

The platform enforces **3 strict roles** (`UserRole`: `PATIENT`, `DOCTOR`, `ADMIN`):

| Role | Capabilities |
| --- | --- |
| **Patient (`PATIENT`)** | Browse & filter doctors by specialty, view available schedules, book slots, pay online via SSLCommerz, view booking & payment history (with payment methods & receipts), cancel own `PENDING` bookings, view prescriptions, submit doctor reviews, and update profile/avatar. |
| **Doctor (`DOCTOR`)** | Manage assigned schedules, view patient appointments, approve/complete paid consultations (`PAID → APPROVED → COMPLETED`), issue digital prescriptions with follow-up dates, view earnings/payments, and manage profile. |
| **Admin (`ADMIN`)** | View platform analytics & revenue, view all users, **change user roles** (`PATIENT` / `DOCTOR` / `ADMIN`), **block/unblock users**, manage doctors, patients, specialties, schedules, appointments, payments (`APPROVED` / `COMPLETED` / `CANCELLED`), prescriptions, and contact inquiries. |

---

## Core Features

- **Authentication & Security:**
  - Email/password login & registration (`bcryptjs` hashing)
  - Native **Google OAuth 2.0** (`POST /api/v1/auth/google`) verifying Google `idToken` audience & verified email
  - Forgot password (Gmail SMTP email delivery), reset password, and change password
  - Role-based JWT authorization middleware (`auth(UserRole.ADMIN | DOCTOR | PATIENT)`)
- **Booking & SSLCommerz Sandbox Checkout Flow:**
  - Browse doctors & specialties → open doctor details → pick available time slot → create `PENDING` booking → redirect to SSLCommerz sandbox checkout → server-to-server validation via SSLCommerz Validation API (`val_id`, `tran_id`, full amount check) before confirming `PAID`.
- **Role-Enforced `PaymentStatus` Workflow:**
  - Enum: `PENDING | PAID | APPROVED | COMPLETED | CANCELLED` (`PATCH /api/v1/payments/:id/status`)
  - **No Double Booking:** Atomic conditional slot lock (`DoctorSchedules.isBooked`) + PostgreSQL partial unique index on active `(doctorId, scheduleId)` appointments.
  - Cancelling a booking/payment atomically releases the doctor's schedule slot.
- **Clinical & Support Modules:**
  - Digital prescriptions (only allowed for settled & completed consultations)
  - Patient reviews & doctor ratings
  - Cloudinary profile & specialty image uploads
  - Contact inquiry module (`/api/v1/contact`) with admin replies & status tracking
  - Modular database seeder (`npm run seed`) with 22 specialties, 40 doctors, 16 patients, schedules, appointments, payments, prescriptions, and reviews.

---

## Tech Stack

- **Runtime & Framework:** Node.js, Express.js, TypeScript
- **Database & ORM:** PostgreSQL, Prisma ORM
- **Validation:** Zod
- **Auth & Security:** JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, `cookie-parser`, Google OAuth 2.0 token verification
- **Payments:** SSLCommerz Sandbox API (server-side validation & IPN/callbacks)
- **Media & Email:** Multer, Cloudinary, Nodemailer (Gmail SMTP)
- **Testing:** Node Test Runner (`node --test`), Supertest

---

## Demo & Admin Login Credentials

Seed the database with `npm run seed`, then sign in with any of the accounts below:

| Role | Email | Password |
| --- | --- | --- |
| **Admin** | `admin@healthcare.com` | `Admin@1234` |
| **Doctor** | `dr.arif.rahman@healthcare.com` | `Doctor@1234` |
| **Patient** | `rakibul.hasan@patient.com` | `Patient@1234` |

---

## Secrets & Token Storage (Where Tokens Live and Why)

### 1. Environment Variables
All secrets (database URL, JWT secrets, SSLCommerz store credentials, Cloudinary API keys, Gmail App Password, Google OAuth Client Secret) live exclusively in `.env` (gitignored). Only key names are documented in [`.env.example`](.env.example). Environment variables are validated on startup via Zod in [`src/app/config/index.ts`](src/app/config/index.ts).

### 2. Where JWT Tokens Are Stored — and Why
Access and refresh JWTs are stored in **`httpOnly` cookies** rather than `localStorage` or `sessionStorage`:

| Cookie | Purpose | Flags |
| --- | --- | --- |
| `accessToken` *(Express)* / `hc_access_token` *(Next.js BFF)* | Authorizes protected API requests | `httpOnly`, `SameSite=Lax`, `Secure` (production), `Path=/` |
| `refreshToken` *(Express)* / `hc_refresh_token` *(Next.js BFF)* | Silently issues fresh access tokens via `POST /api/v1/auth/refreshtoken` | `httpOnly`, `SameSite=Lax`, `Secure` (production), `Path=/` |

**Why `httpOnly` cookies instead of `localStorage`:**
1. **XSS Resistance:** Client-side JavaScript (including third-party scripts or an injected XSS payload) cannot read `httpOnly` cookies via `document.cookie`, preventing token exfiltration.
2. **Server-Side Route Enforcement:** Cookies are sent automatically on same-origin requests, enabling both Next.js middleware/proxy and Express middleware (`src/app/middlewares/auth.ts`) to verify identity and role before returning protected data.
3. **CSRF Protection:** `SameSite=Lax` blocks cross-site POST requests from attaching session cookies silently.
4. **Silent Rotation:** Expired access tokens are refreshed server-side using the `httpOnly` refresh cookie without exposing raw tokens to client JavaScript.

---

## Key Design Decision & Why

### Atomic Slot Locking + Server-Verified Payment State Machine

**Decision:** Instead of trusting client-side booking confirmation or SSLCommerz redirect query parameters, appointment creation uses an **atomic Prisma transaction** (`updateMany` where `isBooked = false`) backed by a **PostgreSQL partial unique index** on active `(doctorId, scheduleId)` rows, and payment confirmation is **only** allowed after a server-to-server call to SSLCommerz's Validation API verifying `status`, `tran_id`, and exact `amount`. Payment status transitions (`PENDING → PAID → APPROVED → COMPLETED / CANCELLED`) are enforced by a role-based state machine on the server.

**Why:**
- Prevents race-condition double bookings when two patients click "Confirm Booking" on the same slot at the exact same millisecond.
- Eliminates price tampering and spoofed `PAID` callbacks (a user cannot manually call `/payments/:id/status` with `PAID` or fake a `/payment/success` URL).
- Automatically releases the doctor's schedule slot whenever a `PENDING` booking is cancelled or expires after 30 minutes, keeping availability accurate without manual admin intervention.

---

## Local Setup & Scripts

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env
# Fill in DATABASE_URL, JWT secrets, SSLCommerz, Cloudinary, Gmail SMTP, and Google OAuth keys

# 3. Run migrations & generate Prisma client
npx prisma migrate deploy
npx prisma generate

# 4. Seed sample data (Admin, Doctors, Patients, Specialties, Schedules, Payments)
npm run seed

# 5. Start development server (http://localhost:5000)
npm run dev
```

### Useful Scripts

```bash
npm run dev        # Start Express dev server
npm run typecheck  # TypeScript check (tsc --noEmit)
npm test           # Run unit & API tests
npm run build      # Compile TypeScript to dist/
npm run seed       # Run modular Prisma database seeder
```
