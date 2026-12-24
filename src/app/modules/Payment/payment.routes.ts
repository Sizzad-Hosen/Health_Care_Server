import { UserRole } from "@prisma/client";
import express from "express";
import auth from "../../middlewares/auth";
import { validateRequest } from "../../middlewares/validateRequest";
import { PaymentController } from "./payment.controller";
import { PaymentValidation } from "./payment.validation";

const router = express.Router();

// Admin dashboard: list & filter all payments with revenue summary
router.get("/", auth(UserRole.ADMIN), PaymentController.getAllFromDB);

// Role-based payment status workflow (Pending -> Paid -> Approved -> Completed / Cancelled)
router.patch(
  "/:id/status",
  auth(UserRole.ADMIN, UserRole.DOCTOR, UserRole.PATIENT),
  validateRequest(PaymentValidation.updatePaymentStatus),
  PaymentController.updatePaymentStatus
);

// Patient / Doctor payment history
router.get(
  "/my-payments",
  auth(UserRole.PATIENT, UserRole.DOCTOR),
  PaymentController.getMyPayments
);

// Payment receipt lookup by transactionId, appointmentId, or paymentId
router.get("/verify/:transactionId", PaymentController.getPaymentReceipt);

// SSLCommerz IPN & Redirect Callbacks (SSLCommerz sends POST form-urlencoded; GET supported too)
router.get("/ipn", PaymentController.validatePayment);
router.post("/ipn", PaymentController.validatePayment);

router.post("/success", PaymentController.paymentSuccessCallback);
router.get("/success", PaymentController.paymentSuccessCallback);

router.post("/fail", PaymentController.paymentFailCallback);
router.get("/fail", PaymentController.paymentFailCallback);

router.post("/cancel", PaymentController.paymentCancelCallback);
router.get("/cancel", PaymentController.paymentCancelCallback);

// Initiate or retry SSLCommerz checkout for an unpaid appointment
router.post("/init-payment/:appointmentId", PaymentController.initPayment);

export const PaymentRoutes = router;
