import type { RequestHandler } from "express";

import { registerUser } from "./auth.service.js";
import type { RegisterInput } from "./auth.validation.js";
import { verifyEmail } from "./auth.service.js";
import type { VerifyEmailInput } from "./auth.validation.js";
import { resendVerificationOtp } from "./auth.service.js";

import type {
  ResendVerificationInput,
} from "./auth.validation.js";

import { loginUser } from "./auth.service.js";

import {
  AUTH_COOKIE_NAME,
  authCookieOptions,
} from "./auth.cookie.js";



import type { LoginInput } from "./auth.validation.js";
import {
  forgotPassword as forgotPasswordService,
  verifyResetOtp as verifyResetOtpService,
  resetPassword as resetPasswordService,
} from "./auth.service.js";
import { resendResetOtpService } from "./auth.service.js";

export const register: RequestHandler = async (req, res) => {
  try {
    const input = req.body as RegisterInput;

    const result = await registerUser(input);

    return res.status(201).json({
      success: true,
      message: "Account created. Please verify your email.",
      data: result,
    });
  } catch (error) {
    console.error("Registration error:", error);

    if (!(error instanceof Error)) {
      return res.status(500).json({
        success: false,
        message: "Something went wrong.",
      });
    }

    if (error.message.includes("already exists")) {
      return res.status(409).json({
        success: false,
        message: error.message,
      });
    }

    if (error.message.includes("72")) {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    if (error.message.includes("verification email")) {
      return res.status(503).json({
        success: false,
        message: error.message,
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to create your account. Please try again.",
    });
  }
};

export const verifyEmailController: RequestHandler = async (
  req,
  res
) => {
  try {
    const input = req.body as VerifyEmailInput;

    await verifyEmail(input.email, input.otp);

    return res.status(200).json({
      success: true,
      message: "Email verified successfully. You can now log in.",
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Invalid email or OTP.") {
        return res.status(400).json({
          success: false,
          message: error.message,
        });
      }

      if (
        error.message.includes("Invalid or expired OTP") ||
        error.message.includes("Incorrect OTP")
      ) {
        return res.status(400).json({
          success: false,
          message: error.message,
        });
      }

      if (
        error.message.includes("Maximum OTP attempts")
      ) {
        return res.status(429).json({
          success: false,
          message: error.message,
        });
      }

      if (error.message.includes("already verified")) {
        return res.status(409).json({
          success: false,
          message: error.message,
        });
      }
    }

    console.error("Email verification error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to verify email. Please try again.",
    });
  }
};

export const resendVerification: RequestHandler = async (
  req,
  res
) => {
  try {
    const input = req.body as ResendVerificationInput;

    await resendVerificationOtp(input.email);

    return res.status(200).json({
      success: true,
      message:
        "If the account exists and needs verification, a verification email will be sent.",
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes("Please wait")) {
        return res.status(429).json({
          success: false,
          message: error.message,
        });
      }
    }

    console.error("Resend verification error:", error);

    return res.status(503).json({
      success: false,
      message:
        "Unable to send the verification email. Please try again later.",
    });
  }
};


export const login: RequestHandler = async (req, res) => {
  try {
    const input = req.body as LoginInput;

    const result = await loginUser(input);

    // Store JWT in an HTTP-only cookie.
    res.cookie(
      AUTH_COOKIE_NAME,
      result.token,
      authCookieOptions
    );

    return res.status(200).json({
      success: true,
      message: "Login successful.",
      data: {
        user: result.user,
      },
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Invalid email or password.") {
        return res.status(401).json({
          success: false,
          message: error.message,
        });
      }

      if (
        error.message.includes("verify your email") ||
        error.message.includes("blocked")
      ) {
        return res.status(403).json({
          success: false,
          message: error.message,
        });
      }
    }

    console.error("Login error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to log in. Please try again.",
    });
  }
};

export const logout: RequestHandler = (_req, res) => {
  const { httpOnly, secure, sameSite, path } =
    authCookieOptions;

  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly,
    secure,
    sameSite,
    path,
  });

  return res.status(200).json({
    success: true,
    message: "Logged out successfully.",
  });
};

export const getMe: RequestHandler = (req, res) => {
  const user = req.user;

  if (!user) {
    return res.status(401).json({
      success: false,
      message: "Authentication required.",
    });
  }

  return res.status(200).json({
    success: true,
    user: {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      timezone: user.timezone,
      emailVerifiedAt: user.emailVerifiedAt,
      proExpiresAt: user.proExpiresAt,
      skills: user.skills,
      settings: user.settings,
    },
  });
};

export const forgotPasswordController: RequestHandler = async (req, res) => {
  try {
    await forgotPasswordService(req.body);

    return res.status(200).json({
      success: true,
      message: "If an eligible account exists, a password reset OTP has been sent.",
    });
  } catch (error) {
    // Keep account-existence information out of the response.
    console.error("Forgot password error:", error);

    return res.status(200).json({
      success: true,
      message: "If an eligible account exists, a password reset OTP has been sent.",
    });
  }
};

export const verifyResetOtpController: RequestHandler = async (req, res) => {
  try {
    await verifyResetOtpService(req.body);

    return res.status(200).json({
      success: true,
      message: "OTP verified successfully.",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";

    if (message.includes("attempts")) {
      return res.status(429).json({
        success: false,
        message: "Too many incorrect attempts. Request a new OTP.",
      });
    }

    return res.status(400).json({
      success: false,
      message: "Invalid or expired OTP.",
    });
  }
};

export const resetPasswordController: RequestHandler = async (req, res) => {
  try {
    await resetPasswordService(req.body);

    return res.status(200).json({
      success: true,
      message: "Password reset successfully. Please log in again.",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";

    if (message.includes("72 bytes")) {
      return res.status(400).json({
        success: false,
        message: "Password cannot exceed 72 bytes.",
      });
    }

    if (message.includes("attempts")) {
      return res.status(429).json({
        success: false,
        message: "Too many incorrect attempts. Request a new OTP.",
      });
    }

    if (message.includes("OTP")) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired OTP.",
      });
    }

    console.error("Reset password error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to reset password. Please try again.",
    });
  }
};

export const resendResetOtpController: RequestHandler = async (
  req,
  res
) => {
  try {
    await resendResetOtpService(req.body);

    return res.status(200).json({
      success: true,
      message:
        "If an eligible account exists, a password reset OTP has been sent.",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";

    if (message.includes("Please wait")) {
      return res.status(429).json({
        success: false,
        message,
      });
    }

    console.error("Resend reset OTP error:", error);

    return res.status(200).json({
      success: true,
      message:
        "If an eligible account exists, a password reset OTP has been sent.",
    });
  }
};