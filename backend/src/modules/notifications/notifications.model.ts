import { Schema, model, type HydratedDocument } from "mongoose";
import { NOTIFICATION_TYPES, type INotification } from "./notifications.types.js";

export type NotificationDocument = HydratedDocument<INotification>;

const notificationSchema = new Schema<INotification>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
    applicationId: { type: Schema.Types.ObjectId, ref: "Application", immutable: true },
    eventId: { type: Schema.Types.ObjectId, ref: "Event", immutable: true },
    type: { type: String, enum: NOTIFICATION_TYPES, required: true, immutable: true },
    title: { type: String, required: true, trim: true, immutable: true },
    body: { type: String, immutable: true },
    dedupeKey: { type: String, required: true, immutable: true },
    readAt: { type: Date, default: null },
    emailedAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

notificationSchema.index({ userId: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, readAt: 1 });
notificationSchema.index({ userId: 1, dedupeKey: 1 }, { unique: true });
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 7_776_000 });

const Notification = model<INotification>("Notification", notificationSchema);
export default Notification;
