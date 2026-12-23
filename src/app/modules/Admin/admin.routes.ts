import express from "express";
import { AdminController } from "./admin.controller";
import { validateRequest } from "../../middlewares/validateRequest";
import { AdminValidationSchema } from "./admin.validation";
import auth from "../../middlewares/auth";
import { UserRole } from "@prisma/client";
import { fileUploader } from "../../../helpars/fileUploder";

const router = express.Router();

router.get("/", auth(UserRole.ADMIN), AdminController.getAllAdmins);
router.get("/:id", auth(UserRole.ADMIN), AdminController.getAdminById);
router.patch(
  "/:id",
  auth(UserRole.ADMIN),
  fileUploader.uploadProfileImage,
  fileUploader.attachUploadedProfilePhoto,
  validateRequest(AdminValidationSchema.updateAdminValdation.filterAdmin),
  AdminController.updateAdmin
);
router.delete("/soft/:id", auth(UserRole.ADMIN), AdminController.softDeleteAdmin);
router.delete("/:id", auth(UserRole.ADMIN), AdminController.deleteAdmin);

export const AdminRoutes = router;
