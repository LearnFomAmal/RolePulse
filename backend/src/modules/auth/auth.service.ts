import bcrypt from "bcrypt";

import User from "../users/users.model.js";
import OTP from "./otp.model.js";

import {
  issueOtp,
  verifyOtp,
  consumeOtp,
} from "./otp.service.js";
import { sendOtpEmail } from "../../common/email/email.service.js";

import type { RegisterInput } from "./auth.validation.js";
import type { RegisterResult } from "./auth.types.js";

import jwt from "jsonwebtoken";
import type { LoginInput } from "./auth.validation.js";
import type {
  ForgotPasswordInput,
  VerifyResetOtpInput,
  ResetPasswordInput,
} from "./auth.validation.js";


 export const SALT_ROUNDS = 12;

export const registerUser = async (
  input: RegisterInput
): Promise<RegisterResult> => {
  const normalizedEmail = input.email.trim().toLowerCase();

  // Check whether the email already exists.
  const existingUser = await User.findOne({
    email: normalizedEmail,
  });

  if (existingUser) {
    throw new Error("An account with this email already exists.");
  }

  // bcrypt supports a maximum of 72 bytes.
  if (Buffer.byteLength(input.password, "utf8") > 72) {
    throw new Error("Password cannot exceed 72 bytes.");
  }

  // Hash the password before storing it.
  const passwordHash = await bcrypt.hash(
    input.password,
    SALT_ROUNDS
  );

  // Create the user.
  let user;

  try {
    user = await User.create({
      name: input.name,
      email: normalizedEmail,
      passwordHash,
      timezone: input.timezone ?? "UTC",
    });
  } catch (error) {
    // Handle duplicate email caused by simultaneous registrations.
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      throw new Error("An account with this email already exists.");
    }

    throw error;
  }

  // Generate and save the email verification OTP.
  const { otp } = await issueOtp(
    user._id.toString(),
    "verify_email"
  );

  try {
    // Send the original OTP to the user's email.
    await sendOtpEmail(
      user.email,
      user.name,
      otp,
      "verify_email"
    );
  } catch (error) {
    // Remove the OTP if email delivery fails.
    await OTP.deleteOne({
      userId: user._id,
      purpose: "verify_email",
    });

    throw new Error(
      "Your account was created, but the verification email could not be sent. Please request a new verification email."
    );
  }

  return {
    userId: user._id.toString(),
    name: user.name,
    email: user.email,
    emailVerificationRequired: true,
  };
};

export const verifyEmail = async (
  email: string,
  submittedOtp: string
): Promise<void> => {
  const normalizedEmail = email.trim().toLowerCase();

  const user = await User.findOne({
    email: normalizedEmail,
  });

  if (!user) {
    throw new Error("Invalid email or OTP.");
  }

  if (user.emailVerifiedAt) {
    throw new Error("Email address is already verified.");
  }

  // Validate the OTP without consuming it yet.
  const verifiedHash = await verifyOtp(
    user._id.toString(),
    "verify_email",
    submittedOtp
  );

  // Update only if the email is still unverified.
  const result = await User.updateOne(
    {
      _id: user._id,
      emailVerifiedAt: null,
    },
    {
      $set: {
        emailVerifiedAt: new Date(),
      },
    }
  );

  if (result.modifiedCount !== 1) {
    throw new Error("Email verification could not be completed.");
  }

  // Consume the OTP after successful verification.
  try {
    await consumeOtp(
      user._id.toString(),
      "verify_email",
      verifiedHash
    );
  } catch (error) {
    // The account is already verified. OTP cleanup can be retried;
    // a verified account cannot use this OTP again.
    console.error("OTP cleanup failed:", error);
  }
};


export const resendVerificationOtp = async (
  email: string
): Promise<void> => {
  const normalizedEmail = email.trim().toLowerCase();

  const user = await User.findOne({
    email: normalizedEmail,
  });

  // Do not reveal whether an email exists or is already verified.
  if (!user || user.emailVerifiedAt) {
    return;
  }

  // Generate or replace the existing OTP.
  const { otp } = await issueOtp(
    user._id.toString(),
    "verify_email"
  );

  // Send the new OTP.
  await sendOtpEmail(
    user.email,
    user.name,
    otp,
    "verify_email"
  );
};

const JWT_EXPIRY = "7d";

export interface LoginResult {
  token: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    timezone: string;
    proExpiresAt: Date | null;
  };
}

export const loginUser = async (
  input: LoginInput
): Promise<LoginResult> => {
  const normalizedEmail = input.email.trim().toLowerCase();

  if (Buffer.byteLength(input.password, "utf8") > 72) {
  throw new Error("Invalid email or password.");
}
  // Retrieve the password hash explicitly.
  const user = await User.findOne({
    email: normalizedEmail,
  }).select("+passwordHash");

  // Use the same response for unknown email and wrong password.
  if (!user) {
    throw new Error("Invalid email or password.");
  }

  // Compare the submitted password against the stored bcrypt hash.
  const isPasswordCorrect = await bcrypt.compare(
    input.password,
    user.passwordHash
  );

  if (!isPasswordCorrect) {
    throw new Error("Invalid email or password.");
  }

  // Prevent login before email verification.
  if (!user.emailVerifiedAt) {
    throw new Error("Please verify your email before logging in.");
  }

  // Block accounts disabled by an administrator.
  if (user.isBlocked) {
    throw new Error("Your account has been blocked.");
  }

  const jwtSecret = process.env.JWT_SECRET;

  if (!jwtSecret) {
    throw new Error("JWT_SECRET is not configured.");
  }

  // Create a single JWT with a seven-day expiration.
  const token = jwt.sign(
    {
      sub: user._id.toString(),
    },
    jwtSecret,
    {
      expiresIn: JWT_EXPIRY,
    }
  );

  return {
    token,
    user: {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      timezone: user.timezone,
     proExpiresAt: user.proExpiresAt
    },
  };
};

export const forgotPassword = async (
  input: ForgotPasswordInput
): Promise<void> => {
  const user = await User.findOne({ email: input.email });

  // Do not reveal whether an account exists.
  if (!user || !user.emailVerifiedAt || user.isBlocked) {
    return;
  }

  const { otp } = await issueOtp(user._id.toString(), "reset_password");

  await sendOtpEmail(
    user.email,
    user.name,
    otp,
    "reset_password",
  );
};

export const verifyResetOtp = async (
  input: VerifyResetOtpInput
): Promise<void> => {
  const user = await User.findOne({ email: input.email });

  if (!user || !user.emailVerifiedAt || user.isBlocked) {
    throw new Error("Invalid or expired OTP.");
  }

  await verifyOtp(
    user._id.toString(),
    "reset_password",
    input.otp
  );
};

export const resetPassword = async (
  input: ResetPasswordInput
): Promise<void> => {
  if (Buffer.byteLength(input.newPassword, "utf8") > 72) {
    throw new Error("Password cannot exceed 72 bytes.");
  }

  const user = await User.findOne({ email: input.email });

  if (!user || !user.emailVerifiedAt || user.isBlocked) {
    throw new Error("Invalid or expired OTP.");
  }

  const userId = user._id.toString();

  // Validate the OTP and retrieve its stored hash.
  const verifiedHash = await verifyOtp(
    userId,
    "reset_password",
    input.otp
  );

  // Atomically claim the OTP so it cannot be reused.
  const consumedOtp = await OTP.findOneAndDelete({
    userId: user._id,
    purpose: "reset_password",
    otpHash: verifiedHash,
  });

  if (!consumedOtp) {
    throw new Error("Invalid or expired OTP.");
  }

  const passwordHash = await bcrypt.hash(input.newPassword, 12);

  const updatedUser = await User.findByIdAndUpdate(
    user._id,
    {
      $set: {
        passwordHash,
        passwordChangedAt: new Date(),
      },
    },
    { new: true }
  );

  if (!updatedUser) {
    throw new Error("Unable to reset password.");
  }
};

export const resendResetOtpService = async (
  input: ForgotPasswordInput
): Promise<void> => {
  const normalizedEmail = input.email.trim().toLowerCase();

  const user = await User.findOne({
    email: normalizedEmail,
  });

  // Do not reveal whether an account exists.
  if (!user || !user.emailVerifiedAt || user.isBlocked) {
    return;
  }

  const { otp } = await issueOtp(
    user._id.toString(),
    "reset_password"
  );

  await sendOtpEmail(
    user.email,
    user.name,
    otp,
    "reset_password"
  );
};