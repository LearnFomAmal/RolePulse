import { useEffect, useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useAppSelector } from "../../app/hooks";
import { EVENT_MODES, EVENT_TYPES } from "../../features/events/events.types";
import type { CreateEventPayload, Event, EventMode, EventType, UpdateEventPayload } from "../../features/events/events.types";
import { formatDateTimeInput, localDateTimeInputToIso, localDateTimeToIso } from "../../utils/dateTime";

const typeTitles: Record<EventType, string> = {
  oa: "Online assessment",
  interview: "Interview",
  assessment: "Assessment",
  technical_interview: "Technical interview",
  hr_interview: "HR interview",
  other: "Application event",
};

const createEventFormSchema = (timezone: string | undefined, event?: Event) => z.object({
  type: z.enum(EVENT_TYPES),
  title: z.string().trim().min(1, "Title is required.").max(200, "Title must be 200 characters or fewer."),
  date: z.string().min(1, "Choose a date."),
  time: z.string().min(1, "Choose a time."),
  mode: z.union([z.enum(EVENT_MODES), z.literal("")]),
  link: z.string().trim().max(2_048, "Link must be 2,048 characters or fewer."),
  notes: z.string().max(5_000, "Notes must be 5,000 characters or fewer."),
  reminders: z.array(z.string()).max(3, "Add no more than three reminders."),
}).superRefine((values, context) => {
  let scheduledAt: number;
  try {
    scheduledAt = Date.parse(localDateTimeToIso(values.date, values.time, timezone));
  } catch (error) {
    context.addIssue({
      code: "custom",
      path: [error instanceof Error && error.message.includes("does not exist") ? "time" : "date"],
      message: error instanceof Error ? error.message : "Choose a valid date and time.",
    });
    return;
  }
  if (values.link) {
    try {
      const url = new URL(values.link);
      if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error();
    } catch {
      context.addIssue({ code: "custom", path: ["link"], message: "Enter a valid URL." });
    }
  }
  const seen = new Set<number>();
  values.reminders.forEach((value, index) => {
    if (!value) return;
    const unchangedOriginal = event?.reminders.find((reminder) => formatDateTimeInput(reminder.remindAt, timezone) === value);
    let timestamp: number;
    try {
      timestamp = Date.parse(unchangedOriginal ? unchangedOriginal.remindAt : localDateTimeInputToIso(value, timezone));
    } catch (error) {
      context.addIssue({ code: "custom", path: ["reminders", index], message: error instanceof Error ? error.message : "Choose a valid reminder time." });
      return;
    }
    if (!unchangedOriginal && timestamp <= Date.now()) context.addIssue({ code: "custom", path: ["reminders", index], message: "Reminder must be in the future." });
    if (timestamp >= scheduledAt) context.addIssue({ code: "custom", path: ["reminders", index], message: "Reminder must be earlier than the event." });
    if (seen.has(timestamp)) context.addIssue({ code: "custom", path: ["reminders", index], message: "Reminder times must be unique." });
    seen.add(timestamp);
  });
});

type EventFormValues = z.infer<ReturnType<typeof createEventFormSchema>>;
interface EventFormDialogProps {
  applicationId: string;
  event?: Event;
  initialType?: EventType;
  busy: boolean;
  skipLabel?: string;
  onClose: () => void;
  onSave: (payload: CreateEventPayload | UpdateEventPayload) => Promise<void>;
}

function EventFormDialog({ applicationId, event, initialType = "interview", busy, skipLabel = "Cancel", onClose, onSave }: EventFormDialogProps) {
  const timezone = useAppSelector((state) => state.auth.user?.timezone);
  const [remindersChanged, setRemindersChanged] = useState(false);
  const eventDateTimeInput = event ? formatDateTimeInput(event.scheduledAt, timezone) ?? "" : "";
  const initialReminders = event?.reminders.map((reminder) => formatDateTimeInput(reminder.remindAt, timezone) ?? "") ?? [];
  const [reminderOriginalTimes, setReminderOriginalTimes] = useState<(string | null)[]>(event?.reminders.map((reminder) => reminder.remindAt) ?? []);
  const [reminderInitialInputs, setReminderInitialInputs] = useState<(string | null)[]>(initialReminders);
  const [reminderInitialTimes, setReminderInitialTimes] = useState<(string | null)[]>(event?.reminders.map((reminder) => reminder.remindAt) ?? []);
  const eventFormSchema = useMemo(() => createEventFormSchema(timezone, event), [event, timezone]);
  const form = useForm<EventFormValues>({
    resolver: zodResolver(eventFormSchema),
    defaultValues: {
      type: event?.type ?? initialType,
      title: event?.title ?? typeTitles[initialType],
      date: eventDateTimeInput.slice(0, 10),
      time: eventDateTimeInput.slice(11, 16),
      mode: event?.mode ?? "",
      link: event?.link ?? "",
      notes: event?.notes ?? "",
      reminders: initialReminders,
    },
  });
  const reminders = form.watch("reminders");
  const type = form.watch("type");

  useEffect(() => {
    const onKeyDown = (keyboardEvent: KeyboardEvent) => {
      if (keyboardEvent.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [busy, onClose]);

  const submit = async (values: EventFormValues) => {
    const wallClockInput = `${values.date}T${values.time}`;
    const scheduledAt = event && wallClockInput === eventDateTimeInput
      ? event.scheduledAt
      : localDateTimeToIso(values.date, values.time, timezone);
    const reminderPayload = remindersChanged
      ? values.reminders.flatMap((value, index) => value ? [reminderOriginalTimes[index] ?? localDateTimeInputToIso(value, timezone)] : [])
      : undefined;
    const common = {
      type: values.type,
      title: values.title.trim(),
      scheduledAt,
      ...(values.mode ? { mode: values.mode as EventMode } : {}),
      ...(values.link.trim() ? { link: values.link.trim() } : {}),
      notes: values.notes,
      ...(reminderPayload !== undefined ? { reminders: reminderPayload } : {}),
    };
    if (event) {
      await onSave(common);
    } else {
      await onSave({ applicationId, ...common } as CreateEventPayload);
    }
  };

  const inputClass = "w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-800 outline-none focus:border-[#006D77] focus:ring-2 focus:ring-[#006D77]/15 disabled:bg-gray-50";
  const errors = form.formState.errors;

  return (
    <div className="fixed inset-0 z-[55] flex items-center justify-center bg-gray-950/45 p-4" role="presentation" onMouseDown={(mouseEvent) => { if (mouseEvent.target === mouseEvent.currentTarget && !busy) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="event-dialog-title" className="flex max-h-[92vh] w-full max-w-xl flex-col rounded-2xl bg-white shadow-2xl">
        <header className="flex items-start justify-between gap-4 border-b border-gray-100 px-5 py-4">
          <div>
            <h2 id="event-dialog-title" className="text-lg font-semibold text-gray-900">{event ? "Edit event" : "Add event"}</h2>
            <p className="mt-1 text-sm text-gray-500">Schedule an assessment or interview for this application.</p>
          </div>
          <button type="button" onClick={onClose} disabled={busy} aria-label="Close event form" className="rounded-lg px-2 py-1 text-xl text-gray-400 hover:bg-gray-100 disabled:opacity-50">×</button>
        </header>
        <form onSubmit={form.handleSubmit(submit)} className="overflow-y-auto px-5 py-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium text-gray-700">Event type
              <select className={`${inputClass} mt-1.5`} {...form.register("type")} disabled={busy} onChange={(changeEvent) => {
                const previousTitle = typeTitles[type];
                form.setValue("type", changeEvent.target.value as EventType, { shouldValidate: true });
                if (!event && (!form.getValues("title").trim() || form.getValues("title") === previousTitle)) form.setValue("title", typeTitles[changeEvent.target.value as EventType]);
              }}>
                {EVENT_TYPES.map((value) => <option key={value} value={value}>{value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase())}</option>)}
              </select>
            </label>
            <label className="text-sm font-medium text-gray-700">Title
              <input className={`${inputClass} mt-1.5`} maxLength={200} {...form.register("title")} disabled={busy} />
              {errors.title && <span className="mt-1 block text-xs text-red-600">{errors.title.message}</span>}
            </label>
            <label className="text-sm font-medium text-gray-700">Date
              <input type="date" className={`${inputClass} mt-1.5`} {...form.register("date")} disabled={busy} />
              {errors.date && <span className="mt-1 block text-xs text-red-600">{errors.date.message}</span>}
            </label>
            <label className="text-sm font-medium text-gray-700">Time
              <input type="time" className={`${inputClass} mt-1.5`} {...form.register("time")} disabled={busy} />
              {errors.time && <span className="mt-1 block text-xs text-red-600">{errors.time.message}</span>}
            </label>
            <label className="text-sm font-medium text-gray-700">Mode
              <select className={`${inputClass} mt-1.5`} {...form.register("mode")} disabled={busy}>
                <option value="">Not specified</option><option value="online">Online</option><option value="offline">Offline</option>
              </select>
            </label>
            <label className="text-sm font-medium text-gray-700">Meeting link (optional)
              <input type="url" maxLength={2_048} className={`${inputClass} mt-1.5`} placeholder="https://..." {...form.register("link")} disabled={busy} />
              {event?.link && <span className="mt-1 block text-xs text-gray-500">The API does not support clearing a saved link; leave it unchanged or enter a replacement.</span>}
              {errors.link && <span className="mt-1 block text-xs text-red-600">{errors.link.message}</span>}
            </label>
          </div>
          <label className="mt-4 block text-sm font-medium text-gray-700">Notes (optional)
            <textarea rows={3} maxLength={5_000} className={`${inputClass} mt-1.5 resize-y`} {...form.register("notes")} disabled={busy} />
            {errors.notes && <span className="mt-1 block text-xs text-red-600">{errors.notes.message}</span>}
          </label>
          <div className="mt-4">
            <div className="flex items-center justify-between gap-3">
              <label className="text-sm font-medium text-gray-700">Reminders</label>
                  <button type="button" disabled={busy || reminders.length >= 3} onClick={() => { setRemindersChanged(true); setReminderOriginalTimes((current) => [...current, null]); setReminderInitialInputs((current) => [...current, null]); setReminderInitialTimes((current) => [...current, null]); form.setValue("reminders", [...reminders, ""], { shouldValidate: true }); }} className="text-sm font-semibold text-[#006D77] disabled:opacity-50">Add reminder</button>
            </div>
            {reminders.length === 0 && <p className="mt-1 text-xs text-gray-500">Optional. Up to three reminders before the event.</p>}
            <div className="mt-2 space-y-2">
              {reminders.map((value, index) => (
                <div key={`reminder-${index}`}>
                  <div className="flex gap-2">
                    <input aria-label={`Reminder ${index + 1}`} type="datetime-local" className={inputClass} value={value} disabled={busy} onChange={(changeEvent) => {
                      setRemindersChanged(true);
                      setReminderOriginalTimes((current) => current.map((original, originalIndex) => originalIndex === index
                        ? (reminderInitialInputs[index] === changeEvent.target.value ? reminderInitialTimes[index] : null)
                        : original));
                      const next = [...reminders]; next[index] = changeEvent.target.value;
                      form.setValue("reminders", next, { shouldValidate: true });
                    }} />
                    <button type="button" aria-label={`Remove reminder ${index + 1}`} disabled={busy} onClick={() => {
                      setRemindersChanged(true);
                      setReminderOriginalTimes((current) => current.filter((_, reminderIndex) => reminderIndex !== index));
                      setReminderInitialInputs((current) => current.filter((_, reminderIndex) => reminderIndex !== index));
                      setReminderInitialTimes((current) => current.filter((_, reminderIndex) => reminderIndex !== index));
                      form.setValue("reminders", reminders.filter((_, reminderIndex) => reminderIndex !== index), { shouldValidate: true });
                    }} className="rounded-lg border border-gray-200 px-3 text-gray-500 hover:bg-gray-50">Remove</button>
                  </div>
                  {errors.reminders?.[index]?.message && <p className="mt-1 text-xs text-red-600">{errors.reminders[index]?.message}</p>}
                </div>
              ))}
            </div>
          </div>
          <div className="mt-6 flex justify-end gap-2 border-t border-gray-100 pt-4">
            <button type="button" onClick={onClose} disabled={busy} className="rounded-lg border border-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50">{skipLabel}</button>
            <button type="submit" disabled={busy} className="rounded-lg bg-[#006D77] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#005860] disabled:opacity-50">{busy ? "Saving…" : event ? "Save changes" : "Add event"}</button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default EventFormDialog;

