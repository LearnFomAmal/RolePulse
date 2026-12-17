
import { Schema, model, Types } from "mongoose";

export const OTP_PURPOSES = [
  "verify_email",
  "reset_password",
] as const;

export type OtpPurpose = (typeof OTP_PURPOSES)[number];

interface IOtp {
  userId: Types.ObjectId;
  purpose: OtpPurpose;
  otpHash: string;
  attempts: number;
  resendCount: number;
  lastSentAt: Date;
  expiresAt: Date;
}

const otpSchema = new Schema<IOtp>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    purpose: {
      type: String,
      enum: OTP_PURPOSES,
      required: true,
    },

    otpHash: {
      type: String,
      required: true,
      select: false,
    },

    attempts: {
      type: Number,
      default: 0,
    },

    resendCount: {
      type: Number,
      default: 0,
    },

    lastSentAt: {
      type: Date,
      required: true,
    },

    expiresAt: {
      type: Date,
      required: true,
    },
  },
  {
    timestamps: false,
  }
);

// One OTP document per user and purpose.
otpSchema.index(
  { userId: 1, purpose: 1 },
  { unique: true }
);

// Automatically delete expired OTP documents.
otpSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0 }
);

const OTP = model<IOtp>("OTP", otpSchema);

export default OTP;
