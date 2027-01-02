import type { Request, RequestHandler } from "express";
import mongoose from "mongoose";
import { ApplicationServiceError } from "./applications.service.js";
import {
  addApplicationContact as addApplicationContactService,
  addApplicationNote as addApplicationNoteService,
  archiveApplication as archiveApplicationService,
  createApplication as createApplicationService,
  deleteApplicationContact as deleteApplicationContactService,
  deleteApplicationNote as deleteApplicationNoteService,
  deleteApplication as deleteApplicationService,
  getApplication as getApplicationService,
  getApplicationHistory as getApplicationHistoryService,
  linkApplicationResume as linkApplicationResumeService,
  listApplications as listApplicationsService,
  moveApplicationStage as moveApplicationStageService,
  reorderApplications as reorderApplicationsService,
  restoreApplication as restoreApplicationService,
  updateApplication as updateApplicationService,
} from "./applications.service.js";
import {
  applicationIdSchema,
  embeddedApplicationItemIdSchema,
  historyQuerySchema,
  listApplicationsQuerySchema,
  moveApplicationStageSchema,
} from "./applications.validation.js";
import type { ReorderApplicationsInput } from "./applications.validation.js";
import { analyzeApplication } from "../ai/ai.service.js";
import { AiServiceError } from "../ai/ai.service.js";

const sendValidationError = (res: Parameters<RequestHandler>[1], error: { issues: Array<{ path: PropertyKey[]; message: string }> }) =>
  res.status(400).json({
    success: false,
    message: "Validation failed.",
    errors: error.issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    })),
  });

const getUserId = (req: Request): string | null =>
  req.user?._id?.toString() ?? null;

const getApplicationId = (req: Request, res: Parameters<RequestHandler>[1]) => {
  const parsed = applicationIdSchema.safeParse(req.params.id);
  if (!parsed.success) {
    sendValidationError(res, parsed.error);
    return null;
  }
  return parsed.data;
};

const getEmbeddedItemId = (value: unknown, res: Parameters<RequestHandler>[1]) => {
  const parsed = embeddedApplicationItemIdSchema.safeParse(value);
  if (!parsed.success) {
    sendValidationError(res, parsed.error);
    return null;
  }
  return parsed.data;
};

const handleError = (res: Parameters<RequestHandler>[1], error: unknown) => {
  if (error instanceof AiServiceError) {
    return res.status(error.status).json({ success: false, code: error.code, message: error.message });
  }
  if (error instanceof ApplicationServiceError) {
    return res.status(error.status).json({
      success: false,
      code: error.code,
      message: error.message,
    });
  }
  if (error instanceof mongoose.Error.ValidationError) {
    return res.status(400).json({
      success: false,
      code: "VALIDATION_ERROR",
      message: "Application data failed validation.",
      errors: Object.values(error.errors).map((item) => ({
        field: item.path,
        message: item.message,
      })),
    });
  }
  console.error("Applications API error:", error);
  return res.status(500).json({
    success: false,
    code: "INTERNAL_ERROR",
    message: "Something went wrong while processing the application request.",
  });
};

export const aiMatchApplication: RequestHandler = async (req, res) => {
  const userId = getUserId(req);
  if (!userId) return res.status(401).json({ success: false, message: "Authentication required." });
  const applicationId = getApplicationId(req, res);
  if (!applicationId) return;
  try {
    const result = await analyzeApplication(userId, applicationId);
    return res.status(200).json({ success: true, data: result });
  } catch (error) {
    return handleError(res, error);
  }
};

const duplicateWarning = (candidates: Array<{ id: string; company: string; jobTitle: string; stage: string }>) => ({
  hasPossibleDuplicates: candidates.length > 0,
  candidates,
});

export const createApplication: RequestHandler = async (req, res) => {
  const userId = getUserId(req);
  if (!userId) {
    return res.status(401).json({ success: false, message: "Authentication required." });
  }
  try {
    const result = await createApplicationService(userId, req.body);
    return res.status(201).json({
      success: true,
      data: {
        application: result.application,
        boardVersion: result.boardVersion,
        duplicateWarning: duplicateWarning(result.duplicateCandidates),
      },
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const listApplications: RequestHandler = async (req, res) => {
  const userId = getUserId(req);
  if (!userId) {
    return res.status(401).json({ success: false, message: "Authentication required." });
  }
  const parsed = listApplicationsQuerySchema.safeParse(req.query);
  if (!parsed.success) return sendValidationError(res, parsed.error);
  try {
    const result = await listApplicationsService(userId, parsed.data);
    return res.status(200).json({ success: true, data: result });
  } catch (error) {
    return handleError(res, error);
  }
};

export const getApplication: RequestHandler = async (req, res) => {
  const userId = getUserId(req);
  if (!userId) {
    return res.status(401).json({ success: false, message: "Authentication required." });
  }
  const applicationId = getApplicationId(req, res);
  if (!applicationId) return;
  try {
    const application = await getApplicationService(userId, applicationId);
    return res.status(200).json({ success: true, data: { application } });
  } catch (error) {
    return handleError(res, error);
  }
};

export const updateApplication: RequestHandler = async (req, res) => {
  const userId = getUserId(req);
  if (!userId) {
    return res.status(401).json({ success: false, message: "Authentication required." });
  }
  const applicationId = getApplicationId(req, res);
  if (!applicationId) return;
  try {
    const result = await updateApplicationService(userId, applicationId, req.body);
    return res.status(200).json({
      success: true,
      data: {
        application: result.application,
        duplicateWarning: duplicateWarning(result.duplicateCandidates),
      },
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const moveApplicationStage: RequestHandler = async (req, res) => {
  const userId = getUserId(req);
  if (!userId) {
    return res.status(401).json({ success: false, message: "Authentication required." });
  }
  const applicationId = getApplicationId(req, res);
  if (!applicationId) return;
  const parsed = moveApplicationStageSchema.safeParse(req.body);
  if (!parsed.success) return sendValidationError(res, parsed.error);

  try {
    const result = await moveApplicationStageService(
      userId,
      applicationId,
      parsed.data
    );
    return res.status(200).json({
      success: true,
      data: {
        application: result.application,
        stage: {
          fromStage: result.fromStage,
          toStage: result.toStage,
          stageChangedAt: result.application.stageChangedAt,
          position: result.application.position,
          version: result.application.__v,
          boardVersion: result.boardVersion,
        },
      },
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const reorderApplications: RequestHandler = async (req, res) => {
  const userId = getUserId(req);
  if (!userId) {
    return res.status(401).json({ success: false, message: "Authentication required." });
  }
  const input = req.body as ReorderApplicationsInput;

  try {
    const result = await reorderApplicationsService(userId, input);
    return res.status(200).json({
      success: true,
      data: {
        stage: input.stage,
        orderedApplicationIds: input.orderedApplicationIds.map((id) => id.toString()),
        boardVersion: result.boardVersion,
      },
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const archiveApplication: RequestHandler = async (req, res) => {
  const userId = getUserId(req);
  if (!userId) {
    return res.status(401).json({ success: false, message: "Authentication required." });
  }
  const applicationId = getApplicationId(req, res);
  if (!applicationId) return;
  try {
    const result = await archiveApplicationService(userId, applicationId);
    return res.status(200).json({
      success: true,
      data: { application: result.application, boardVersion: result.boardVersion },
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const restoreApplication: RequestHandler = async (req, res) => {
  const userId = getUserId(req);
  if (!userId) {
    return res.status(401).json({ success: false, message: "Authentication required." });
  }
  const applicationId = getApplicationId(req, res);
  if (!applicationId) return;
  try {
    const result = await restoreApplicationService(userId, applicationId);
    return res.status(200).json({
      success: true,
      data: { application: result.application, boardVersion: result.boardVersion },
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const deleteApplication: RequestHandler = async (req, res) => {
  const userId = getUserId(req);
  if (!userId) {
    return res.status(401).json({ success: false, message: "Authentication required." });
  }
  const applicationId = getApplicationId(req, res);
  if (!applicationId) return;
  try {
    await deleteApplicationService(userId, applicationId);
    return res.status(204).send();
  } catch (error) {
    return handleError(res, error);
  }
};

export const getApplicationHistory: RequestHandler = async (req, res) => {
  const userId = getUserId(req);
  if (!userId) {
    return res.status(401).json({ success: false, message: "Authentication required." });
  }
  const applicationId = getApplicationId(req, res);
  if (!applicationId) return;
  const parsed = historyQuerySchema.safeParse(req.query);
  if (!parsed.success) return sendValidationError(res, parsed.error);
  try {
    const result = await getApplicationHistoryService(userId, applicationId, parsed.data);
    return res.status(200).json({ success: true, data: result });
  } catch (error) {
    return handleError(res, error);
  }
};

export const addApplicationNote: RequestHandler = async (req, res) => {
  const userId = getUserId(req);
  if (!userId) {
    return res.status(401).json({ success: false, message: "Authentication required." });
  }
  const applicationId = getApplicationId(req, res);
  if (!applicationId) return;

  try {
    const note = await addApplicationNoteService(userId, applicationId, req.body);
    return res.status(201).json({ success: true, data: { note } });
  } catch (error) {
    return handleError(res, error);
  }
};

export const deleteApplicationNote: RequestHandler = async (req, res) => {
  const userId = getUserId(req);
  if (!userId) {
    return res.status(401).json({ success: false, message: "Authentication required." });
  }
  const applicationId = getApplicationId(req, res);
  if (!applicationId) return;
  const noteId = getEmbeddedItemId(req.params.noteId, res);
  if (!noteId) return;

  try {
    await deleteApplicationNoteService(userId, applicationId, noteId);
    return res.status(200).json({
      success: true,
      data: { message: "Application note deleted." },
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const addApplicationContact: RequestHandler = async (req, res) => {
  const userId = getUserId(req);
  if (!userId) {
    return res.status(401).json({ success: false, message: "Authentication required." });
  }
  const applicationId = getApplicationId(req, res);
  if (!applicationId) return;

  try {
    const contact = await addApplicationContactService(userId, applicationId, req.body);
    return res.status(201).json({ success: true, data: { contact } });
  } catch (error) {
    return handleError(res, error);
  }
};

export const deleteApplicationContact: RequestHandler = async (req, res) => {
  const userId = getUserId(req);
  if (!userId) {
    return res.status(401).json({ success: false, message: "Authentication required." });
  }
  const applicationId = getApplicationId(req, res);
  if (!applicationId) return;
  const contactId = getEmbeddedItemId(req.params.contactId, res);
  if (!contactId) return;

  try {
    await deleteApplicationContactService(userId, applicationId, contactId);
    return res.status(200).json({
      success: true,
      data: { message: "Application contact deleted." },
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export const linkApplicationResume: RequestHandler = async (req, res) => {
  const userId = getUserId(req);
  if (!userId) {
    return res.status(401).json({ success: false, message: "Authentication required." });
  }
  const applicationId = getApplicationId(req, res);
  if (!applicationId) return;
  try {
    const application = await linkApplicationResumeService(userId, applicationId, req.body);
    return res.status(200).json({ success: true, data: { application } });
  } catch (error) {
    return handleError(res, error);
  }
};
