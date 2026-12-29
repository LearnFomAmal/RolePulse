import cron from "node-cron";
import { processDueEventReminders } from "./reminder-processing.service.js";

let schedulerStarted = false;
let isRunning = false;

export const startReminderScheduler = (): void => {
  if (schedulerStarted) return;
  schedulerStarted = true;

  cron.schedule("* * * * *", async () => {
    if (isRunning) {
      console.log("Reminder scheduler skipped this tick because the previous run is still active.");
      return;
    }
    isRunning = true;
    const startedAt = Date.now();
    console.log("Reminder scheduler execution started.");
    try {
      const result = await processDueEventReminders();
      console.log(`Reminder scheduler execution finished: ${result.notificationsCreated} notifications created.`);
    } catch (error) {
      console.error("Reminder scheduler execution failed:", error);
    } finally {
      isRunning = false;
      console.log(`Reminder scheduler execution ended after ${Date.now() - startedAt} ms.`);
    }
  }, { timezone: "UTC" });
};
