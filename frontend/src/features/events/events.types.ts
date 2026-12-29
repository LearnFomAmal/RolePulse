export const EVENT_TYPES = ["oa", "interview", "assessment", "technical_interview", "hr_interview", "other"] as const;
export type EventType = (typeof EVENT_TYPES)[number];
export const EVENT_STATUSES = ["scheduled", "completed", "cancelled"] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];
export const EVENT_MODES = ["online", "offline"] as const;
export type EventMode = (typeof EVENT_MODES)[number];
export interface EventReminder { remindAt: string; sentAt: string | null }
export interface Event {
  _id: string; applicationId: string; userId: string; type: EventType; title: string;
  scheduledAt: string; status: EventStatus; link?: string; mode?: EventMode; notes?: string;
  reminders: EventReminder[]; createdAt: string; updatedAt: string; __v: number;
}
export interface CreateEventPayload {
  applicationId: string; type: EventType; title: string; scheduledAt: string;
  mode?: EventMode; link?: string; notes?: string; reminders?: string[];
}
export interface UpdateEventPayload {
  type?: EventType; title?: string; scheduledAt?: string; status?: EventStatus;
  mode?: EventMode; link?: string; notes?: string; reminders?: string[];
}
export interface EventsApiError { message: string; status: number | null; code?: string }
export type EventTypeResponse = { success: true; data: { event: Event } };
export type EventsListResponse = { success: true; data: { events: Event[] } };

