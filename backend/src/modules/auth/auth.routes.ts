import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import {
  register,
  verifyEmailController,
  resendVerification,
  login,
  logout,
  getMe,
} from "./auth.controller.js";

import {
  registerSchema,
  verifyEmailSchema,
  resendVerificationSchema,
  loginSchema,
} from "./auth.validation.js";

import { validateBody } from "../../middleware/validate.js";

import {
  forgotPasswordController,
  verifyResetOtpController,
  resetPasswordController,
} from "./auth.controller.js";

import {
  forgotPasswordSchema,
  verifyResetOtpSchema,
  resetPasswordSchema,
} from "./auth.validation.js";

import {
  resendResetOtpController,
} from "./auth.controller.js";

const router = Router();

router.post(
  "/register",
  validateBody(registerSchema),
  register
);

router.post(
  "/verify-email",
  validateBody(verifyEmailSchema),
  verifyEmailController
);

router.post(
  "/resend-verification",
  validateBody(resendVerificationSchema),
  resendVerification
);

router.post(
  "/login",
  validateBody(loginSchema),
  login
);

router.post(
  "/forgot-password",
  validateBody(forgotPasswordSchema),
  forgotPasswordController
);

router.post(
  "/verify-reset-otp",
  validateBody(verifyResetOtpSchema),
  verifyResetOtpController
);

router.post(
  "/resend-reset-otp",
  validateBody(forgotPasswordSchema),
  resendResetOtpController
);

router.post(
  "/reset-password",
  validateBody(resetPasswordSchema),
  resetPasswordController
);

router.get("/me", authenticate, getMe);

router.post("/logout", authenticate, logout);

export default router;