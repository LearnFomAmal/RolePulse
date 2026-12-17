import type { RequestHandler } from "express";
import jwt, { type JwtPayload } from "jsonwebtoken";

import User from "../modules/users/users.model.js";
import { AUTH_COOKIE_NAME } from "../modules/auth/auth.cookie.js";

interface AuthTokenPayload extends JwtPayload {
  sub: string;
  iat: number;
}

export const authenticate: RequestHandler = async (
  req,
  res,
  next
) => {
  try {
    // Get JWT from the HTTP-only cookie.
    const token = req.cookies?.[AUTH_COOKIE_NAME];

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Authentication required. Please log in.",
      });
    }

    const jwtSecret = process.env.JWT_SECRET;

    if (!jwtSecret) {
      throw new Error("JWT_SECRET is not configured.");
    }

    // Verify JWT signature and expiration.
    const decoded = jwt.verify(
      token,
      jwtSecret
    );

    // Validate the expected JWT payload.
    if (
      typeof decoded === "string" ||
      typeof decoded.sub !== "string" ||
      typeof decoded.iat !== "number"
    ) {
      return res.status(401).json({
        success: false,
        message: "Invalid authentication token.",
      });
    }

    const payload = decoded as AuthTokenPayload;

    // Load the latest user information from MongoDB.
    const user = await User.findById(payload.sub);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User account no longer exists.",
      });
    }

    // Reject accounts blocked by an administrator.
    if (user.isBlocked) {
      return res.status(403).json({
        success: false,
        message: "Your account has been blocked.",
      });
    }

    // Reject tokens issued before the password was changed.
    if (
      user.passwordChangedAt &&
      payload.iat <
        Math.floor(user.passwordChangedAt.getTime() / 1000)
    ) {
      return res.status(401).json({
        success: false,
        message: "Your session has expired. Please log in again.",
      });
    }

    // Attach the authenticated user to the request.
    req.user = user;

    next();
  } catch (error) {
    if (
      error instanceof jwt.TokenExpiredError ||
      error instanceof jwt.JsonWebTokenError
    ) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired authentication token.",
      });
    }

    console.error("Authentication middleware error:", error);

    return res.status(500).json({
      success: false,
      message: "Authentication failed.",
    });
  }
};