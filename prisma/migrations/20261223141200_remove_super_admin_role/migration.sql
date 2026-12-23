-- Convert any existing SUPER_ADMIN users to ADMIN before updating enum
UPDATE "User"
SET "role" = 'ADMIN'
WHERE "role"::text = 'SUPER_ADMIN';

-- Recreate UserRole enum with only the 3 supported roles: ADMIN, DOCTOR, PATIENT
ALTER TYPE "UserRole" RENAME TO "UserRole_old";

CREATE TYPE "UserRole" AS ENUM ('ADMIN', 'DOCTOR', 'PATIENT');

ALTER TABLE "User"
  ALTER COLUMN "role" TYPE "UserRole"
  USING ("role"::text::"UserRole");

DROP TYPE "UserRole_old";
