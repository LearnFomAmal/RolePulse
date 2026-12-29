import { Schema, model, type HydratedDocument } from "mongoose";
import { EVENT_MODES, EVENT_STATUSES, EVENT_TYPES, type IEvent } from "./events.types.js";

export const MAX_EVENT_TITLE_LENGTH = 200;
export const MAX_EVENT_LINK_LENGTH = 2_048;
export const MAX_EVENT_NOTES_LENGTH = 5_000;
export const MAX_EVENT_REMINDERS = 3;
export type EventDocument = HydratedDocument<IEvent>;

const reminderSchema = new Schema(
  {
    remindAt: { type: Date, required: true },
    sentAt: { type: Date, default: null },
  },
  { _id: false }
);

const eventSchema = new Schema<IEvent>(
  {
    applicationId: { type: Schema.Types.ObjectId, ref: "Application", required: true, immutable: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
    type: { type: String, enum: EVENT_TYPES, required: true },
    title: { type: String, required: true, trim: true, maxlength: MAX_EVENT_TITLE_LENGTH },
    scheduledAt: { type: Date, required: true },
    status: { type: String, enum: EVENT_STATUSES, required: true, default: "scheduled" },
    link: { type: String, maxlength: MAX_EVENT_LINK_LENGTH },
    mode: { type: String, enum: EVENT_MODES },
    notes: { type: String, maxlength: MAX_EVENT_NOTES_LENGTH },
    reminders: {
      type: [reminderSchema],
      default: [],
      validate: { validator: (items: unknown[]) => items.length <= MAX_EVENT_REMINDERS, message: `An event can have at most ${MAX_EVENT_REMINDERS} reminders.` },
    },
  },
  { timestamps: true }
);

eventSchema.index({ userId: 1, scheduledAt: 1 });
eventSchema.index({ applicationId: 1, scheduledAt: 1 });
eventSchema.index({ "reminders.remindAt": 1 });

const Event = model<IEvent>("Event", eventSchema);
export default Event;
