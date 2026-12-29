import { Types } from "mongoose";
import { z } from "zod";
import { EVENT_MODES, EVENT_STATUSES, EVENT_TYPES } from "./events.types.js";
import { MAX_EVENT_LINK_LENGTH, MAX_EVENT_NOTES_LENGTH, MAX_EVENT_REMINDERS, MAX_EVENT_TITLE_LENGTH } from "./events.model.js";

const dateInputSchema = z.string().datetime({ offset: true }).transform((value) => new Date(value));
const objectIdSchema = z.string().regex(/^[\da-fA-F]{24}$/, "Invalid ObjectId.").transform((value) => new Types.ObjectId(value));
const reminderTimesSchema = z.array(dateInputSchema).max(MAX_EVENT_REMINDERS).default([]);
const eventFields = {
  type: z.enum(EVENT_TYPES),
  title: z.string().trim().min(1, "Title is required.").max(MAX_EVENT_TITLE_LENGTH),
  scheduledAt: dateInputSchema,
  link: z.string().trim().url("Provide a valid URL.").max(MAX_EVENT_LINK_LENGTH).optional(),
  mode: z.enum(EVENT_MODES).optional(),
  notes: z.string().max(MAX_EVENT_NOTES_LENGTH).optional(),
  reminders: reminderTimesSchema,
};
const validateReminders = (value: { scheduledAt: Date; reminders?: Date[] }, ctx: z.RefinementCtx) => {
  const seen = new Set<number>();
  for (const [index, remindAt] of (value.reminders ?? []).entries()) {
    const time = remindAt.getTime();
    if (time >= value.scheduledAt.getTime()) ctx.addIssue({ code: "custom", path: ["reminders", index], message: "Reminder must be earlier than the event." });
    if (seen.has(time)) ctx.addIssue({ code: "custom", path: ["reminders", index], message: "Reminder times must be unique." });
    seen.add(time);
  }
};

export const createEventSchema = z.object({ applicationId: objectIdSchema, ...eventFields }).strict().superRefine(validateReminders);
export type CreateEventInput = z.infer<typeof createEventSchema>;

export const updateEventSchema = z.object({
  type: z.enum(EVENT_TYPES).optional(),
  title: eventFields.title.optional(),
  scheduledAt: dateInputSchema.optional(),
  status: z.enum(EVENT_STATUSES).optional(),
  link: eventFields.link,
  mode: eventFields.mode,
  notes: eventFields.notes,
  reminders: z.array(dateInputSchema).max(MAX_EVENT_REMINDERS).optional(),
}).strict().refine((value) => Object.keys(value).length > 0, { message: "At least one editable field must be provided." });
export type UpdateEventInput = z.infer<typeof updateEventSchema>;

export const listEventsQuerySchema = z.object({
  applicationId: objectIdSchema.optional(),
  status: z.enum(EVENT_STATUSES).optional(),
  from: dateInputSchema.optional(),
  to: dateInputSchema.optional(),
}).strict().refine((value) => value.from === undefined || value.to === undefined || value.from <= value.to, {
  path: ["to"], message: "to must be on or after from.",
});
export type ListEventsQuery = z.infer<typeof listEventsQuerySchema>;

export const eventIdParamsSchema = z.object({ id: objectIdSchema }).strict();
