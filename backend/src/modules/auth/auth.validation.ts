
import { z } from "zod";

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must contain at least 2 characters")
    .max(50, "Name cannot exceed 50 characters"),

  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Please provide a valid email address")
    .max(254, "Email is too long"),

  password: z
    .string()
    .min(8, "Password must contain at least 8 characters")
    .max(72, "Password cannot exceed 72 characters"),

  timezone: z
    .string()
    .trim()
    .min(1, "Timezone is required")
    .max(100, "Invalid timezone")
    .optional(),
});


export const verifyEmailSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Please provide a valid email address"),

  otp: z
    .string()
    .regex(/^\d{6}$/, "OTP must contain exactly 6 digits"),
});

export const resendVerificationSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Please provide a valid email address"),
});

export type ResendVerificationInput = z.infer<
  typeof resendVerificationSchema
>;


export type VerifyEmailInput = z.infer<
  typeof verifyEmailSchema
>;


export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Please provide a valid email address"),

  password: z
    .string()
    .min(1, "Password is required")
    .max(72, "Invalid password"),
});

export const forgotPasswordSchema = z.object({
  email: z.string()
    .trim()
    .toLowerCase()
    .email("Please provide a valid email address"),
});

export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const verifyResetOtpSchema = z.object({
  email: z.string()
    .trim()
    .toLowerCase()
    .email("Please provide a valid email address"),
  otp: z.string()
    .regex(/^\d{6}$/, "OTP must contain exactly 6 digits"),
});

export type VerifyResetOtpInput = z.infer<typeof verifyResetOtpSchema>;

export const resetPasswordSchema = z.object({
  email: z.string()
    .trim()
    .toLowerCase()
    .email("Please provide a valid email address"),
  otp: z.string()
    .regex(/^\d{6}$/, "OTP must contain exactly 6 digits"),
  newPassword: z.string()
    .min(8, "Password must contain at least 8 characters")
    .max(72, "Password cannot exceed 72 characters"),
});

export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export type LoginInput = z.infer<typeof loginSchema>;


export type RegisterInput = z.infer<typeof registerSchema>;
