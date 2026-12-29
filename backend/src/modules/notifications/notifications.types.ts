import type { Types } from "mongoose";

export const NOTIFICATION_TYPES = ["event_reminder"] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export interface INotification {
  userId: Types.ObjectId;
  applicationId?: Types.ObjectId;
  eventId?: Types.ObjectId;
  type: NotificationType;
  title: string;
  body?: string;
  dedupeKey: string;
  readAt: Date | null;
  emailedAt: Date | null;
  createdAt: Date;
}
