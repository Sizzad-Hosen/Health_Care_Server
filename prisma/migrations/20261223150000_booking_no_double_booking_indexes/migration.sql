-- Drop single-column unique index on appointments.scheduleId so different doctors can share a time slot
-- and canceled appointments remain in booking history after releasing the slot
DROP INDEX IF EXISTS "appointments_scheduleId_key";

-- Enforce at database level: a doctor cannot have more than one active (non-canceled) appointment for the same schedule slot
CREATE UNIQUE INDEX IF NOT EXISTS "appointments_active_doctor_schedule_key"
ON "appointments"("doctorId", "scheduleId")
WHERE "status" <> 'CANCELED';

-- Supporting query indexes for patient/doctor booking history and admin payment/status dashboards
CREATE INDEX IF NOT EXISTS "appointments_patientId_idx" ON "appointments"("patientId");
CREATE INDEX IF NOT EXISTS "appointments_doctorId_idx" ON "appointments"("doctorId");
CREATE INDEX IF NOT EXISTS "appointments_scheduleId_idx" ON "appointments"("scheduleId");
CREATE INDEX IF NOT EXISTS "appointments_status_paymentStatus_idx" ON "appointments"("status", "paymentStatus");
CREATE INDEX IF NOT EXISTS "payments_status_idx" ON "payments"("status");
CREATE INDEX IF NOT EXISTS "payments_createdAt_idx" ON "payments"("createdAt");
