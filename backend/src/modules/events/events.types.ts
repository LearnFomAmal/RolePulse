import type { Types } from "mongoose";

export const EVENT_TYPES = ["oa", "interview", "assessment", "technical_interview", "hr_interview", "other"] as const;
export type EventType = (typeof EVENT_TYPES)[number];
export const EVENT_STATUSES = ["scheduled", "completed", "cancelled"] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];
export const EVENT_MODES = ["online", "offline"] as const;
export type EventMode = (typeof EVENT_MODES)[number];

export interface IEventReminder {
  remindAt: Date;
  sentAt: Date | null;
}

export interface IEvent {
  applicationId: Types.ObjectId;
  userId: Types.ObjectId;
  type: EventType;
  title: string;
  scheduledAt: Date;
  status: EventStatus;
  link?: string;
  mode?: EventMode;
  notes?: string;
  reminders: IEventReminder[];
  createdAt: Date;
  updatedAt: Date;
}
