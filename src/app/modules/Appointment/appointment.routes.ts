import { UserRole } from "@prisma/client";
import express from "express";
import auth from "../../middlewares/auth";
import { validateRequest } from "../../middlewares/validateRequest";
import { AppointmentController } from "./appointment.controller";
import { AppointmentValidation } from "./appointment.validation";

const router = express.Router();

// Admin: Get all appointments with filtering & payment info
router.get("/", auth(UserRole.ADMIN), AppointmentController.getAllFromDB);

// Patient & Doctor: Get own booking history with payment status, prescriptions & reviews
router.get(
  "/my-appointment",
  auth(UserRole.PATIENT, UserRole.DOCTOR),
  AppointmentController.getMyAppointment
);

// Single booking details (ownership-checked for Patient & Doctor, full access for Admin)
router.get(
  "/:id",
  auth(UserRole.ADMIN, UserRole.DOCTOR, UserRole.PATIENT),
  AppointmentController.getByIdFromDB
);

// Patient: Book a doctor's schedule slot & immediately initiate SSLCommerz payment session
router.post(
  "/",
  auth(UserRole.PATIENT),
  validateRequest(AppointmentValidation.createAppointment),
  AppointmentController.createAppointment
);

// Role-enforced status workflow (ADMIN, DOCTOR, or PATIENT canceling own SCHEDULED booking)
router.patch(
  "/status/:id",
  auth(UserRole.ADMIN, UserRole.DOCTOR, UserRole.PATIENT),
  validateRequest(AppointmentValidation.updateStatus),
  AppointmentController.changeAppointmentStatus
);

// Shortcut cancel endpoint releasing doctor schedule slot
router.patch(
  "/:id/cancel",
  auth(UserRole.ADMIN, UserRole.DOCTOR, UserRole.PATIENT),
  AppointmentController.cancelAppointment
);

export const AppointmentRoutes = router;
