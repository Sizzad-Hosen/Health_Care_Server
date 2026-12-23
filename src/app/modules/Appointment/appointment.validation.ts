import { AppointmentStatus } from "@prisma/client";
import { z } from "zod";

const createAppointment = z.object({
  body: z.object({
    doctorId: z.string().min(1, "Doctor Id is required!"),
    scheduleId: z.string().min(1, "Doctor schedule id is required!"),
    skipPaymentInit: z.boolean().optional(),
  }),
});

const updateStatus = z.object({
  body: z.object({
    status: z.enum([
      AppointmentStatus.SCHEDULED,
      AppointmentStatus.INPROGRESS,
      AppointmentStatus.COMPLETED,
      AppointmentStatus.CANCELED,
    ]),
  }),
});

export const AppointmentValidation = {
  createAppointment,
  updateStatus,
};
