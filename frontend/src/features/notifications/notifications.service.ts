import api from "../../lib/axios";
import type { Notification, NotificationPage, NotificationsListResult } from "./notifications.types";

interface NotificationsListResponse {
  success: true;
  data: NotificationsListResult;
}

interface UnreadCountResponse {
  success: true;
  data: { unreadCount: number };
}

interface NotificationResponse {
  success: true;
  data: { notification: Notification };
}

interface ReadAllResponse {
  success: true;
  data: { updatedCount: number };
}

export const fetchNotifications = async (): Promise<NotificationsListResult> => {
  const response = await api.get<NotificationsListResponse>("/notifications", { params: { page: 1, limit: 25 } });
  return response.data.data;
};

export const fetchUnreadCount = async (): Promise<number> => {
  const response = await api.get<UnreadCountResponse>("/notifications/unread-count");
  return response.data.data.unreadCount;
};

export const markNotificationRead = async (id: string): Promise<Notification> => {
  const response = await api.patch<NotificationResponse>(`/notifications/${id}/read`);
  return response.data.data.notification;
};

export const markAllNotificationsRead = async (): Promise<number> => {
  const response = await api.patch<ReadAllResponse>("/notifications/read-all");
  return response.data.data.updatedCount;
};

export type { NotificationPage };
