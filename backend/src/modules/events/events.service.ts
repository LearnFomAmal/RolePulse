import { Types } from "mongoose";
import Application from "../applications/applications.model.js";
import Event from "./events.model.js";
import type { CreateEventInput, ListEventsQuery, UpdateEventInput } from "./events.validation.js";

export class EventServiceError extends Error {
  constructor(message: string, readonly status: number, readonly code: string) {
    super(message);
    this.name = "EventServiceError";
  }
}

const remindersForCreate = (times: Date[], scheduledAt: Date) => {
  const now = Date.now();
  return times.filter((time) => time.getTime() > now).map((remindAt) => {
    if (remindAt >= scheduledAt) throw new EventServiceError("Reminder must be earlier than the event.", 400, "INVALID_REMINDER");
    return { remindAt, sentAt: null };
  });
};

export const createEvent = async (userIdValue: string, input: CreateEventInput) => {
  const userId = new Types.ObjectId(userIdValue);
  const application = await Application.exists({ _id: input.applicationId, userId });
  if (!application) throw new EventServiceError("Application not found.", 404, "APPLICATION_NOT_FOUND");
  const reminders = remindersForCreate(input.reminders, input.scheduledAt);
  const { reminders: _reminderTimes, ...fields } = input;
  return Event.create({ ...fields, userId, reminders });
};

export const listEvents = async (userIdValue: string, query: ListEventsQuery) => {
  const filter: Record<string, unknown> = { userId: new Types.ObjectId(userIdValue) };
  if (query.applicationId) filter.applicationId = query.applicationId;
  if (query.status) filter.status = query.status;
  if (query.from || query.to) {
    const range: Record<string, Date> = {};
    if (query.from) range.$gte = query.from;
    if (query.to) range.$lte = query.to;
    filter.scheduledAt = range;
  }
  return Event.find(filter).sort({ scheduledAt: 1 });
};

export const getEvent = async (userIdValue: string, eventId: Types.ObjectId) => {
  const event = await Event.findOne({ _id: eventId, userId: new Types.ObjectId(userIdValue) });
  if (!event) throw new EventServiceError("Event not found.", 404, "EVENT_NOT_FOUND");
  return event;
};

export const updateEvent = async (userIdValue: string, eventId: Types.ObjectId, input: UpdateEventInput) => {
  const userId = new Types.ObjectId(userIdValue);
  const event = await Event.findOne({ _id: eventId, userId });
  if (!event) throw new EventServiceError("Event not found.", 404, "EVENT_NOT_FOUND");
  const scheduledAt = input.scheduledAt ?? event.scheduledAt;
  let reminders = event.reminders;
  if (input.reminders !== undefined) {
    const now = Date.now();
    const unique = new Set(input.reminders.map((time) => time.getTime()));
    if (unique.size !== input.reminders.length) throw new EventServiceError("Reminder times must be unique.", 400, "INVALID_REMINDER");
    const futureTimes = input.reminders.filter((time) => time.getTime() > now);
    if (futureTimes.some((time) => time >= scheduledAt)) throw new EventServiceError("Reminder must be earlier than the event.", 400, "INVALID_REMINDER");
    reminders = futureTimes.map((remindAt) => {
      const existing = event.reminders.find((item) => item.remindAt.getTime() === remindAt.getTime());
      return { remindAt, sentAt: existing?.sentAt ?? null };
    }) as typeof event.reminders;
  } else if (input.scheduledAt && event.reminders.some((item) => item.remindAt >= scheduledAt)) {
    throw new EventServiceError("Scheduled time must be after all existing reminders.", 400, "INVALID_REMINDER");
  }
  const { reminders: _reminderTimes, ...fields } = input;
  Object.assign(event, fields);
  if (input.reminders !== undefined) event.reminders = reminders;
  await event.save();
  return event;
};

export const deleteEvent = async (userIdValue: string, eventId: Types.ObjectId) => {
  const result = await Event.deleteOne({ _id: eventId, userId: new Types.ObjectId(userIdValue) });
  if (result.deletedCount === 0) throw new EventServiceError("Event not found.", 404, "EVENT_NOT_FOUND");
};
