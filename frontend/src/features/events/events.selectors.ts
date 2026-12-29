import type { Event } from "./events.types";

export interface UpcomingReminder {
  event: Event;
  remindAt: string;
}

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export const selectUpcomingEvents = (events: Event[], now = Date.now()): Event[] => {
  const end = now + SEVEN_DAYS_MS;
  return events
    .filter((event) => event.status === "scheduled")
    .filter((event) => {
      const scheduledAt = Date.parse(event.scheduledAt);
      return Number.isFinite(scheduledAt) && scheduledAt >= now && scheduledAt <= end;
    })
    .sort((left, right) => left.scheduledAt.localeCompare(right.scheduledAt));
};

export const selectUpcomingReminders = (events: Event[], now = Date.now()): UpcomingReminder[] => {
  const end = now + SEVEN_DAYS_MS;
  const reminders: UpcomingReminder[] = [];
  for (const event of events) {
    for (const reminder of event.reminders ?? []) {
      const remindAt = Date.parse(reminder.remindAt);
      if (reminder.sentAt === null && Number.isFinite(remindAt) && remindAt >= now && remindAt <= end) {
        reminders.push({ event, remindAt: reminder.remindAt });
      }
    }
  }
  return reminders.sort((left, right) => left.remindAt.localeCompare(right.remindAt));
};
