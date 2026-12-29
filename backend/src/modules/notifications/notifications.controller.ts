import type { Request, RequestHandler } from "express";
import { NotificationServiceError, getUnreadNotificationCount as getUnreadCountService, listNotifications as listNotificationsService, markAllNotificationsRead as markAllReadService, markNotificationRead as markReadService } from "./notifications.service.js";
import type { ListNotificationsQuery } from "./notifications.validation.js";

const getUserId = (req: Request): string | null => req.user?._id?.toString() ?? null;

const handleError = (res: Parameters<RequestHandler>[1], error: unknown) => {
  if (error instanceof NotificationServiceError) {
    return res.status(error.status).json({ success: false, code: error.code, message: error.message });
  }
  console.error("Notifications API error:", error);
  return res.status(500).json({ success: false, code: "INTERNAL_ERROR", message: "Something went wrong while processing the notification request." });
};

export const listNotifications: RequestHandler = async (req, res) => {
  const userId = getUserId(req);
  if (!userId) return res.status(401).json({ success: false, message: "Authentication required." });
  try {
    const result = await listNotificationsService(userId, res.locals.validatedQuery as ListNotificationsQuery);
    return res.status(200).json({ success: true, data: result });
  } catch (error) { return handleError(res, error); }
};

export const getUnreadCount: RequestHandler = async (req, res) => {
  const userId = getUserId(req);
  if (!userId) return res.status(401).json({ success: false, message: "Authentication required." });
  try {
    const unreadCount = await getUnreadCountService(userId);
    return res.status(200).json({ success: true, data: { unreadCount } });
  } catch (error) { return handleError(res, error); }
};

export const markNotificationRead: RequestHandler = async (req, res) => {
  const userId = getUserId(req);
  if (!userId) return res.status(401).json({ success: false, message: "Authentication required." });
  try {
    const notification = await markReadService(userId, res.locals.validatedParams.id);
    return res.status(200).json({ success: true, data: { notification } });
  } catch (error) { return handleError(res, error); }
};

export const markAllNotificationsRead: RequestHandler = async (req, res) => {
  const userId = getUserId(req);
  if (!userId) return res.status(401).json({ success: false, message: "Authentication required." });
  try {
    const updatedCount = await markAllReadService(userId);
    return res.status(200).json({ success: true, data: { updatedCount } });
  } catch (error) { return handleError(res, error); }
};
