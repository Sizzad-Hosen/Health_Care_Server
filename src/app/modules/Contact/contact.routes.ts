import { UserRole } from "@prisma/client";
import express from "express";
import auth from "../../middlewares/auth";
import { validateRequest } from "../../middlewares/validateRequest";
import { ContactController } from "./contact.controller";
import { ContactValidation } from "./contact.validation";

const router = express.Router();

// Public endpoint for submitting Contact Us form inquiries
router.post(
  "/",
  validateRequest(ContactValidation.create),
  ContactController.createContact
);

// Admin & Super Admin endpoints for managing contact inquiries
router.get(
  "/",
  auth(UserRole.SUPER_ADMIN, UserRole.ADMIN),
  ContactController.getAllFromDB
);

router.get(
  "/:id",
  auth(UserRole.SUPER_ADMIN, UserRole.ADMIN),
  ContactController.getByIdFromDB
);

router.patch(
  "/:id",
  auth(UserRole.SUPER_ADMIN, UserRole.ADMIN),
  validateRequest(ContactValidation.update),
  ContactController.updateIntoDB
);

router.delete(
  "/:id",
  auth(UserRole.SUPER_ADMIN, UserRole.ADMIN),
  ContactController.deleteFromDB
);

export const ContactRoutes = router;
