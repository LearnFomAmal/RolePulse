import nodemailer from "nodemailer";

const {
  SMTP_HOST,
  SMTP_PORT,
  SMTP_USER,
  SMTP_PASS,
} = process.env;

// Validate SMTP configuration.
if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS) {
  throw new Error("Missing required SMTP environment variables.");
}

const port = Number(SMTP_PORT);

if (!Number.isInteger(port) || port <= 0) {
  throw new Error("SMTP_PORT must be a valid port number.");
}

// Create a reusable SMTP transporter.
const emailTransporter = nodemailer.createTransport({
  host: SMTP_HOST,
  port,
  secure: port === 465,
  auth: {
    user: SMTP_USER,
    pass: SMTP_PASS,
  },
});

// Verify the SMTP connection when explicitly requested.
export const verifyEmailConnection = async (): Promise<void> => {
  await emailTransporter.verify();
  console.log("Email SMTP connection established successfully.");
};

export default emailTransporter;