import "dotenv/config";
import bcrypt from "bcrypt";
import mongoose from "mongoose";

import connectDB from "../config/database.js";
import User from "../modules/users/users.model.js";

const bootstrapAdmin = async (): Promise<void> => {
  const name = process.env.ADMIN_BOOTSTRAP_NAME?.trim();
  const email = process.env.ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_BOOTSTRAP_PASSWORD;

  if (!name || !email || !password) {
    throw new Error(
      "ADMIN_BOOTSTRAP_NAME, ADMIN_BOOTSTRAP_EMAIL, and ADMIN_BOOTSTRAP_PASSWORD must all be set."
    );
  }

  await connectDB();

  try {
    const existingUser = await User.findOne({ email }).select("_id");

    if (existingUser) {
      console.log("An account with the bootstrap email already exists. No changes were made.");
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);

    await User.create({
      name,
      email,
      passwordHash,
      role: "admin",
      isBlocked: false,
      emailVerifiedAt: new Date(),
    });

    console.log("Initial administrator account created.");
  } finally {
    await mongoose.disconnect();
  }
};

bootstrapAdmin().catch(async (error: unknown) => {
  console.error(
    "Administrator bootstrap failed:",
    error instanceof Error ? error.message : "Unknown error."
  );
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  process.exitCode = 1;
});
