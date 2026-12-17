import {
  createHmac,
  randomInt,
  timingSafeEqual,
} from "node:crypto";

import OTP from "./otp.model.js";

import type { OtpPurpose } from "./otp.model.js";

// Generate a cryptographically secure six-digit OTP.
export const generateOtp = (): string => {
  return randomInt(0, 1_000_000)
    .toString()
    .padStart(6, "0");
};

// Create an HMAC-SHA256 hash of the OTP.
export const hashOtp = (
  userId: string,
  purpose: OtpPurpose,
  otp: string
): string => {
  const secret = process.env.OTP_HMAC_SECRET;

  if (!secret) {
    throw new Error("OTP_HMAC_SECRET is not configured.");
  }

  return createHmac("sha256", secret)
    .update(`${userId}:${purpose}:${otp}`)
    .digest("hex");
};

// Safely compare two OTP hashes.
export const compareOtpHashes = (
  storedHash: string,
  submittedHash: string
): boolean => {
  const storedBuffer = Buffer.from(storedHash, "hex");
  const submittedBuffer = Buffer.from(submittedHash, "hex");

  // SHA-256 hashes should always be 32 bytes.
  if (
    storedBuffer.length !== 32 ||
    submittedBuffer.length !== 32
  ) {
    return false;
  }

  return timingSafeEqual(storedBuffer, submittedBuffer);
};

const OTP_EXPIRY_MS = 10 * 60 * 1000;
const OTP_COOLDOWN_MS = 60 * 1000;

// Generate and save a new OTP for a user.
export const issueOtp = async (
  userId: string,
  purpose: OtpPurpose
): Promise<{ otp: string; expiresAt: Date }> => {
  const now = new Date();

  // Generate OTP and its hash.
  const otp = generateOtp();
  const otpHash = hashOtp(userId, purpose, otp);
  const expiresAt = new Date(now.getTime() + OTP_EXPIRY_MS);

  // Check whether an OTP already exists.
  const existingOtp = await OTP.findOne({
    userId,
    purpose,
  }).select("_id lastSentAt");

  if (existingOtp) {
    const elapsedMs =
      now.getTime() - existingOtp.lastSentAt.getTime();

    // Enforce the resend cooldown.
    if (elapsedMs < OTP_COOLDOWN_MS) {
      const remainingSeconds = Math.ceil(
        (OTP_COOLDOWN_MS - elapsedMs) / 1000
      );

      throw new Error(
        `Please wait ${remainingSeconds} seconds before requesting another OTP.`
      );
    }

    // Replace the previous OTP.
    const updatedOtp = await OTP.findOneAndUpdate(
      {
        _id: existingOtp._id,
        lastSentAt: existingOtp.lastSentAt,
      },
      {
        $set: {
          otpHash,
          attempts: 0,
          lastSentAt: now,
          expiresAt,
        },
        $inc: {
          resendCount: 1,
        },
      },
      {
        new: true,
        runValidators: true,
      }
    );

    // Another request may have updated the OTP first.
    if (!updatedOtp) {
      throw new Error(
        "An OTP request was already processed. Please try again."
      );
    }
  } else {
    // Create the first OTP for this user and purpose.
    try {
      await OTP.create({
        userId,
        purpose,
        otpHash,
        attempts: 0,
        resendCount: 0,
        lastSentAt: now,
        expiresAt,
      });
    } catch (error) {
      // Handle simultaneous first-time OTP requests.
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === 11000
      ) {
        throw new Error(
          "An OTP request was already processed. Please try again."
        );
      }

      throw error;
    }
  }

  // Return the original OTP for the email-sending layer.
  return { otp, expiresAt };
};

// Verify and consume an OTP.
export const verifyOtp = async (
  userId: string,
  purpose: OtpPurpose,
  submittedOtp: string
): Promise<string> => {
  // Reject malformed OTP values.
  if (!/^\d{6}$/.test(submittedOtp)) {
    throw new Error("Invalid or expired OTP.");
  }

  const now = new Date();

  // Retrieve the OTP hash explicitly because it has select: false.
  const otpRecord = await OTP.findOne({
    userId,
    purpose,
  }).select("+otpHash");

  if (!otpRecord || otpRecord.expiresAt <= now) {
    throw new Error("Invalid or expired OTP.");
  }

  if (otpRecord.attempts >= 5) {
    throw new Error("Maximum OTP attempts exceeded. Request a new OTP.");
  }

  // Hash the submitted OTP.
  const submittedHash = hashOtp(
    userId,
    purpose,
    submittedOtp
  );

  // Compare the submitted hash with the stored hash.
  const isValid = compareOtpHashes(
    otpRecord.otpHash,
    submittedHash
  );

  if (!isValid) {
    // Increment attempts only if the record hasn't changed.
    const updatedRecord = await OTP.findOneAndUpdate(
      {
        _id: otpRecord._id,
        attempts: otpRecord.attempts,
        expiresAt: { $gt: now },
      },
      {
        $inc: { attempts: 1 },
      },
      {
        new: true,
      }
    );

    if (!updatedRecord) {
      throw new Error("Invalid or expired OTP.");
    }

    // Invalidate the OTP after the fifth incorrect attempt.
    if (updatedRecord.attempts >= 5) {
      await OTP.deleteOne({
        _id: updatedRecord._id,
        attempts: { $gte: 5 },
      });

      throw new Error(
        "Maximum OTP attempts exceeded. Request a new OTP."
      );
    }

    throw new Error("Incorrect OTP.");
  }

  // Consume the OTP so it cannot be reused.
 // Return the verified hash.
// The authentication service will consume the OTP
// after successfully updating the user's verification status.
return otpRecord.otpHash;
};

// Delete an OTP after the related operation succeeds.
export const consumeOtp = async (
  userId: string,
  purpose: OtpPurpose,
  verifiedHash: string
): Promise<void> => {
  await OTP.deleteOne({
    userId,
    purpose,
    otpHash: verifiedHash,
  });
};