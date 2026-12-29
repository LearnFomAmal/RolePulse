export interface Notification {
  _id: string;
  userId: string;
  applicationId?: string | null;
  eventId?: string | null;
  type: string;
  title: string;
  body?: string | null;
  dedupeKey: string;
  readAt: string | null;
  emailedAt: string | null;
  createdAt: string;
}

export interface NotificationPage {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface NotificationsApiError {
  message: string;
  status: number | null;
  code?: string;
}

export interface NotificationsListResult {
  notifications: Notification[];
  page: NotificationPage;
}
