import mongoose from "mongoose";
import Event from "../events/events.model.js";
import Notification from "./notifications.model.js";

export interface ReminderProcessingResult {
  dueEvents: number;
  dueReminders: number;
  notificationsCreated: number;
}

const isDuplicateKeyError = (error: unknown): boolean =>
  Boolean(error && typeof error === "object" && "code" in error && error.code === 11000);

const processReminder = async (
  event: InstanceType<typeof Event>,
  remindAt: Date,
  now: Date
): Promise<boolean> => {
  const session = await mongoose.startSession();
  const dedupeKey = `reminder:${event._id.toString()}:${remindAt.getTime()}`;
  let created = false;

  try {
    await session.withTransaction(async () => {
      created = false;
      const currentEvent = await Event.findOne({
        _id: event._id,
        userId: event.userId,
        status: "scheduled",
        reminders: { $elemMatch: { remindAt, sentAt: null } },
      }).session(session);
      if (!currentEvent) return;

      const existingNotification = await Notification.exists({ userId: event.userId, dedupeKey }).session(session);
      const update = await Event.updateOne(
        {
          _id: event._id,
          userId: event.userId,
          status: "scheduled",
          reminders: { $elemMatch: { remindAt, sentAt: null } },
        },
        { $set: { "reminders.$[pendingReminder].sentAt": now } },
        {
          arrayFilters: [{ "pendingReminder.remindAt": remindAt, "pendingReminder.sentAt": null }],
          session,
        }
      );
      if (update.modifiedCount !== 1) return;

      if (!existingNotification) {
        await Notification.create(
          [{
            userId: currentEvent.userId,
            applicationId: currentEvent.applicationId,
            eventId: currentEvent._id,
            type: "event_reminder",
            title: currentEvent.title,
            body: `Your scheduled event is ${currentEvent.scheduledAt <= now ? "due." : "approaching."}`,
            dedupeKey,
            readAt: null,
            emailedAt: null,
          }],
          { session }
        );
        created = true;
      }
    }, {
      readConcern: { level: "snapshot" },
      writeConcern: { w: "majority" },
    });
    return created;
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      // The transaction aborts, leaving this reminder pending. A later run can
      // observe the existing notification and reconcile it transactionally.
      console.log("Reminder notification already exists; processing will retry transactionally.");
      return false;
    }
    throw error;
  } finally {
    await session.endSession();
  }
};

export const processDueEventReminders = async (now = new Date()): Promise<ReminderProcessingResult> => {
  const dueEvents = await Event.find({
    status: "scheduled",
    reminders: {
      $elemMatch: {
        remindAt: { $lte: now },
        sentAt: null,
      },
    },
  });

  const dueReminders = dueEvents.reduce(
    (count, event) => count + event.reminders.filter((reminder) => reminder.remindAt <= now && reminder.sentAt === null).length,
    0
  );
  console.log(`Due reminder scan found ${dueEvents.length} events and ${dueReminders} reminders.`);

  let notificationsCreated = 0;
  for (const event of dueEvents) {
    const pendingReminders = event.reminders
      .filter((reminder) => reminder.remindAt <= now && reminder.sentAt === null)
      .map((reminder) => reminder.remindAt);
    for (const remindAt of pendingReminders) {
      try {
        if (await processReminder(event, remindAt, now)) {
          notificationsCreated += 1;
          console.log("Event reminder notification created.");
        }
      } catch (error) {
        console.error("Event reminder processing failed:", error);
      }
    }
  }

  return { dueEvents: dueEvents.length, dueReminders, notificationsCreated };
};
