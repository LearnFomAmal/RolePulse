import type { RequestHandler } from "express";
import mongoose from "mongoose";
import { AiServiceError, getCurrentQuota } from "./ai.service.js";

const getUserId = (req: Parameters<RequestHandler>[0]): string | null => req.user?._id?.toString() ?? null;
const handleError = (res: Parameters<RequestHandler>[1], error: unknown) => {
  if (error instanceof AiServiceError) return res.status(error.status).json({ success: false, code: error.code, message: error.message });
  if (error instanceof mongoose.Error.ValidationError || error instanceof mongoose.Error.CastError) {
    return res.status(400).json({ success: false, code: "VALIDATION_ERROR", message: "AI usage request failed validation." });
  }
  console.error("AI API error:", error);
  return res.status(500).json({ success: false, code: "INTERNAL_ERROR", message: "Something went wrong while processing the AI request." });
};

export const getUsage: RequestHandler = async (req, res) => {
  const userId = getUserId(req);
  if (!userId) return res.status(401).json({ success: false, message: "Authentication required." });
  try {
    return res.status(200).json({ success: true, data: await getCurrentQuota(userId) });
  } catch (error) { return handleError(res, error); }
};
