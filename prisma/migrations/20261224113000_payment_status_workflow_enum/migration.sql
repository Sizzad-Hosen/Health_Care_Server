-- Safe enum migration: PaymentStatus (PAID, UNPAID) -> (PENDING, PAID, APPROVED, COMPLETED, CANCELLED)
-- Preserves all existing appointment and payment rows by mapping UNPAID -> PENDING.

CREATE TYPE "PaymentStatus_new" AS ENUM ('PENDING', 'PAID', 'APPROVED', 'COMPLETED', 'CANCELLED');

ALTER TABLE "appointments" ALTER COLUMN "paymentStatus" DROP DEFAULT;
ALTER TABLE "payments" ALTER COLUMN "status" DROP DEFAULT;

ALTER TABLE "appointments"
  ALTER COLUMN "paymentStatus" TYPE "PaymentStatus_new"
  USING (
    CASE
      WHEN "paymentStatus"::text = 'UNPAID' THEN 'PENDING'
      ELSE "paymentStatus"::text
    END
  )::"PaymentStatus_new";

ALTER TABLE "payments"
  ALTER COLUMN "status" TYPE "PaymentStatus_new"
  USING (
    CASE
      WHEN "status"::text = 'UNPAID' THEN 'PENDING'
      ELSE "status"::text
    END
  )::"PaymentStatus_new";

ALTER TYPE "PaymentStatus" RENAME TO "PaymentStatus_old";
ALTER TYPE "PaymentStatus_new" RENAME TO "PaymentStatus";
DROP TYPE "PaymentStatus_old";

ALTER TABLE "appointments" ALTER COLUMN "paymentStatus" SET DEFAULT 'PENDING';
ALTER TABLE "payments" ALTER COLUMN "status" SET DEFAULT 'PENDING';
