import { Types } from "mongoose";
import Notification from "./notifications.model.js";
import type { ListNotificationsQuery } from "./notifications.validation.js";

export class NotificationServiceError extends Error {
  constructor(message: string, readonly status: number, readonly code: string) {
    super(message);
    this.name = "NotificationServiceError";
  }
}

export const listNotifications = async (userIdValue: string, query: ListNotificationsQuery) => {
  const userId = new Types.ObjectId(userIdValue);
  const skip = (query.page - 1) * query.limit;
  const [notifications, total] = await Promise.all([
    Notification.find({ userId }).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(query.limit),
    Notification.countDocuments({ userId }),
  ]);
  return {
    notifications,
    page: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit) },
  };
};

export const getUnreadNotificationCount = async (userIdValue: string): Promise<number> =>
  Notification.countDocuments({ userId: new Types.ObjectId(userIdValue), readAt: null });

export const markNotificationRead = async (userIdValue: string, notificationId: Types.ObjectId) => {
  const userId = new Types.ObjectId(userIdValue);
  const readAt = new Date();
  const result = await Notification.updateOne(
    { _id: notificationId, userId, readAt: null },
    { $set: { readAt } }
  );
  if (result.matchedCount === 0) {
    const exists = await Notification.exists({ _id: notificationId, userId });
    if (!exists) throw new NotificationServiceError("Notification not found.", 404, "NOTIFICATION_NOT_FOUND");
  }
  return Notification.findOne({ _id: notificationId, userId });
};

export const markAllNotificationsRead = async (userIdValue: string) => {
  const result = await Notification.updateMany(
    { userId: new Types.ObjectId(userIdValue), readAt: null },
    { $set: { readAt: new Date() } }
  );
  return result.modifiedCount;
};
