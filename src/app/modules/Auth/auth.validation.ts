import { z } from "zod";

const login = z.object({
  body: z.object({
    email: z
      .string({ message: "Email is required" })
      .trim()
      .email("Please provide a valid email address"),
    password: z
      .string({ message: "Password is required" })
      .min(1, "Password is required"),
  }),
});

const forgotPassword = z.object({
  body: z.object({
    email: z
      .string({ message: "Email is required" })
      .trim()
      .email("Please provide a valid email address"),
  }),
});

const resetPassword = z.object({
  body: z
    .object({
      id: z.string().trim().nullable().optional(),
      userId: z.string().trim().nullable().optional(),
      token: z.string().trim().nullable().optional(),
      password: z
        .string()
        .min(6, "New password must be at least 6 characters")
        .optional(),
      newPassword: z
        .string()
        .min(6, "New password must be at least 6 characters")
        .optional(),
    })
    .refine((data) => Boolean(data.password || data.newPassword), {
      message: "New password is required (provide 'password' or 'newPassword')",
      path: ["newPassword"],
    }),
});

const changePassword = z.object({
  body: z
    .object({
      oldPassword: z.string().min(1, "Current password is required").optional(),
      currentPassword: z
        .string()
        .min(1, "Current password is required")
        .optional(),
      newPassword: z
        .string({ message: "New password is required" })
        .min(6, "New password must be at least 6 characters"),
    })
    .refine((data) => Boolean(data.oldPassword || data.currentPassword), {
      message:
        "Current password is required (provide 'oldPassword' or 'currentPassword')",
      path: ["oldPassword"],
    }),
});

export const AuthValidation = {
  login,
  forgotPassword,
  resetPassword,
  changePassword,
};
