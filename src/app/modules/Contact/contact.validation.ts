import { ContactStatus } from "@prisma/client";
import { z } from "zod";

const create = z.object({
  body: z
    .object({
      name: z.string().trim().min(1, "Name cannot be empty").optional(),
      fullName: z.string().trim().min(1, "Name cannot be empty").optional(),
      email: z
        .string({ message: "Email is required" })
        .trim()
        .email("Please provide a valid email address"),
      contactNumber: z.string().trim().optional(),
      phone: z.string().trim().optional(),
      phoneNumber: z.string().trim().optional(),
      subject: z.string().trim().optional(),
      message: z
        .string({ message: "Message is required" })
        .trim()
        .min(1, "Message is required"),
    })
    .refine((data) => Boolean(data.name || data.fullName), {
      message: "Name is required",
      path: ["name"],
    }),
});

const update = z.object({
  body: z.object({
    status: z
      .enum([
        ContactStatus.PENDING,
        ContactStatus.IN_PROGRESS,
        ContactStatus.RESOLVED,
        ContactStatus.CLOSED,
      ])
      .optional(),
    adminReply: z.string().trim().min(1, "Reply cannot be empty").optional(),
    subject: z.string().trim().min(1, "Subject cannot be empty").optional(),
  }),
});

export const ContactValidation = {
  create,
  update,
};
