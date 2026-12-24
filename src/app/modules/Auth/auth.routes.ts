import { UserRole } from "@prisma/client";
import express from "express";
import auth from "../../middlewares/auth";
import { validateRequest } from "../../middlewares/validateRequest";
import { AuthControllers } from "./auth.controller";
import { AuthValidation } from "./auth.validation";

const router = express.Router();

router.post(
  "/login",
  validateRequest(AuthValidation.login),
  AuthControllers.loginUser
);

router.post(
  "/google",
  validateRequest(AuthValidation.googleLogin),
  AuthControllers.googleLogin
);

router.post("/refreshtoken", AuthControllers.refreshToken);
router.post("/refresh-token", AuthControllers.refreshToken);

router.post(
  "/forgot-password",
  validateRequest(AuthValidation.forgotPassword),
  AuthControllers.forgotPasword
);

const allAuthenticatedRoles = [
  UserRole.ADMIN,
  UserRole.DOCTOR,
  UserRole.PATIENT,
];

router.post(
  "/change-password",
  auth(...allAuthenticatedRoles),
  validateRequest(AuthValidation.changePassword),
  AuthControllers.changePasword
);

router.patch(
  "/change-password",
  auth(...allAuthenticatedRoles),
  validateRequest(AuthValidation.changePassword),
  AuthControllers.changePasword
);

router.put(
  "/change-password",
  auth(...allAuthenticatedRoles),
  validateRequest(AuthValidation.changePassword),
  AuthControllers.changePasword
);

router.post(
  "/reset-password",
  validateRequest(AuthValidation.resetPassword),
  AuthControllers.resetPassword
);

router.patch(
  "/reset-password",
  validateRequest(AuthValidation.resetPassword),
  AuthControllers.resetPassword
);

router.put(
  "/reset-password",
  validateRequest(AuthValidation.resetPassword),
  AuthControllers.resetPassword
);

export const LoginRoutes = router;
