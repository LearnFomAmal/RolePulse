import emailTransporter from "./email.config.js";
import type { OtpPurpose } from "../../modules/auth/otp.model.js";

// Escape dynamic text before inserting it into HTML.
const HTML_ENTITIES = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
} as const;

type EscapableChar = keyof typeof HTML_ENTITIES;

const escapeHtml = (value: string): string => {
  return value.replace(/[&<>"']/g, (character) => {
    return HTML_ENTITIES[character as EscapableChar];
  });
};
// Send an OTP email.
export const sendOtpEmail = async (
  to: string,
  name: string,
  otp: string,
  purpose: OtpPurpose
): Promise<void> => {
  const from = process.env.SMTP_FROM;

  if (!from) {
    throw new Error("SMTP_FROM is not configured.");
  }

  const isVerification = purpose === "verify_email";

  const subject = isVerification
    ? "Verify your RolePulse email address"
    : "Reset your RolePulse password";

  const heading = isVerification
    ? "Email Verification"
    : "Password Reset";

  const safeName = escapeHtml(name);

  const text = `
Hello ${name},

Your RolePulse verification code is: ${otp}

This code expires in 10 minutes.

If you did not request this, please ignore this email.

RolePulse Team
  `;

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 500px; margin: auto;">
      <h2>${heading}</h2>

      <p>Hello ${safeName},</p>

      <p>Your RolePulse verification code is:</p>

      <h1 style="letter-spacing: 8px;">${otp}</h1>

      <p>This code expires in <strong>10 minutes</strong>.</p>

      <p>If you did not request this, please ignore this email.</p>

      <p>RolePulse Team</p>
    </div>
  `;

  await emailTransporter.sendMail({
    from,
    to,
    subject,
    text,
    html,
  });
};