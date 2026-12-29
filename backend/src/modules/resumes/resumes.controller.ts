import type { Request, RequestHandler } from "express";
import mongoose, { Types } from "mongoose";
import {
  archiveResume as archiveResumeService,
  createResume as createResumeService,
  getResume as getResumeService,
  getResumeDownload as getResumeDownloadService,
  listResumes as listResumesService,
  permanentlyDeleteResume as permanentlyDeleteResumeService,
  ResumeServiceError,
} from "./resumes.service.js";
import { createResumeSchema, resumeIdSchema } from "./resumes.validation.js";

const getUserId = (req: Request): string | null => req.user?._id?.toString() ?? null;

const sendValidationError = (
  res: Parameters<RequestHandler>[1],
  error: { issues: Array<{ path: PropertyKey[]; message: string }> }
) => res.status(400).json({
  success: false,
  message: "Validation failed.",
  errors: error.issues.map((issue) => ({ field: issue.path.join("."), message: issue.message })),
});

const getResumeId = (req: Request, res: Parameters<RequestHandler>[1]): Types.ObjectId | null => {
  const parsed = resumeIdSchema.safeParse(req.params.id);
  if (!parsed.success) {
    sendValidationError(res, parsed.error);
    return null;
  }
  return parsed.data;
};

const handleError = (res: Parameters<RequestHandler>[1], error: unknown) => {
  if (error instanceof ResumeServiceError) {
    return res.status(error.status).json({ success: false, code: error.code, message: error.message });
  }
  if (error instanceof mongoose.Error.ValidationError) {
    return res.status(400).json({
      success: false,
      code: "VALIDATION_ERROR",
      message: "Resume data failed validation.",
      errors: Object.values(error.errors).map((item) => ({ field: item.path, message: item.message })),
    });
  }
  console.error("Resumes API error:", error);
  return res.status(500).json({
    success: false,
    code: "INTERNAL_ERROR",
    message: "Something went wrong while processing the resume request.",
  });
};

export const createResume: RequestHandler = async (req, res) => {
  const userId = getUserId(req);
  if (!userId) return res.status(401).json({ success: false, message: "Authentication required." });
  const parsed = createResumeSchema.safeParse(req.body);
  if (!parsed.success) return sendValidationError(res, parsed.error);
  if (!req.file) {
    return res.status(400).json({ success: false, code: "RESUME_FILE_REQUIRED", message: "A resume file is required." });
  }
  try {
    const resume = await createResumeService(userId, parsed.data.title, req.file);
    return res.status(201).json({ success: true, data: { resume } });
  } catch (error) {
    return handleError(res, error);
  }
};

export const listResumes: RequestHandler = async (req, res) => {
  const userId = getUserId(req);
  if (!userId) return res.status(401).json({ success: false, message: "Authentication required." });
  try {
    const resumes = await listResumesService(userId);
    return res.status(200).json({ success: true, data: { resumes } });
  } catch (error) {
    return handleError(res, error);
  }
};

export const getResume: RequestHandler = async (req, res) => {
  const userId = getUserId(req);
  if (!userId) return res.status(401).json({ success: false, message: "Authentication required." });
  const resumeId = getResumeId(req, res);
  if (!resumeId) return;
  try {
    const resume = await getResumeService(userId, resumeId);
    return res.status(200).json({ success: true, data: { resume } });
  } catch (error) {
    return handleError(res, error);
  }
};

export const downloadResume: RequestHandler = async (req, res) => {
  const userId = getUserId(req);
  if (!userId) return res.status(401).json({ success: false, message: "Authentication required." });
  const resumeId = getResumeId(req, res);
  if (!resumeId) return;
  try {
    const download = await getResumeDownloadService(userId, resumeId);
    return res.status(200).json({ success: true, data: { download } });
  } catch (error) {
    return handleError(res, error);
  }
};

export const archiveResume: RequestHandler = async (req, res) => {
  const userId = getUserId(req);
  if (!userId) return res.status(401).json({ success: false, message: "Authentication required." });
  const resumeId = getResumeId(req, res);
  if (!resumeId) return;
  try {
    const resume = await archiveResumeService(userId, resumeId);
    return res.status(200).json({ success: true, data: { resume } });
  } catch (error) {
    return handleError(res, error);
  }
};

export const permanentlyDeleteResume: RequestHandler = async (req, res) => {
  const userId = getUserId(req);
  if (!userId) return res.status(401).json({ success: false, message: "Authentication required." });
  const resumeId = getResumeId(req, res);
  if (!resumeId) return;
  try {
    await permanentlyDeleteResumeService(userId, resumeId);
    return res.status(204).send();
  } catch (error) {
    return handleError(res, error);
  }
};
