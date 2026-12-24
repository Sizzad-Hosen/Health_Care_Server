import { PaymentStatus } from "@prisma/client";
import { z } from "zod";

const updatePaymentStatus = z.object({
  body: z.object({
    status: z.enum(
      [
        PaymentStatus.PENDING,
        PaymentStatus.PAID,
        PaymentStatus.APPROVED,
        PaymentStatus.COMPLETED,
        PaymentStatus.CANCELLED,
      ],
      {
        error:
          "Status must be one of PENDING, PAID, APPROVED, COMPLETED, or CANCELLED",
      }
    ),
  }),
});

export const PaymentValidation = {
  updatePaymentStatus,
};
