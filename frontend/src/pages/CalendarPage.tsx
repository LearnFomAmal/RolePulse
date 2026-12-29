import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { CalendarDays, ChevronLeft, ChevronRight, Clock3, LoaderCircle, RefreshCw } from "lucide-react";
import { useAppDispatch, useAppSelector } from "../app/hooks";
import { fetchCalendarEventsThunk } from "../features/events/events.thunks";
import type { Event, EventStatus } from "../features/events/events.types";
import { formatDateTime, getCalendarDateKey } from "../utils/dateTime";

const pad = (value: number) => String(value).padStart(2, "0");
const keyForCivilDate = (year: number, month: number, day: number) => `${year}-${pad(month)}-${pad(day)}`;
const addCivilDays = (dateKey: string, amount: number): string => {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + amount)).toISOString().slice(0, 10);
};
const monthKeyFromDate = (dateKey: string) => dateKey.slice(0, 7);
const shiftMonth = (monthKey: string, amount: number): string => {
  const [year, month] = monthKey.split("-").map(Number);
  const shifted = new Date(Date.UTC(year, month - 1 + amount, 1));
  return `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}`;
};
const dateFromKey = (value: string) => new Date(`${value}T00:00:00.000Z`);

const statusClass: Record<EventStatus, string> = {
  scheduled: "bg-[#006D77] text-white",
  completed: "bg-emerald-100 text-emerald-800",
  cancelled: "bg-gray-200 text-gray-600",
};
const statusDotClass: Record<EventStatus, string> = {
  scheduled: "bg-[#006D77]",
  completed: "bg-emerald-500",
  cancelled: "bg-gray-400",
};

interface ReminderItem { event: Event; remindAt: string }

function CalendarPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const timezone = useAppSelector((state) => state.auth.user?.timezone);
  const userId = useAppSelector((state) => state.auth.user?.id);
  const calendarUserId = useAppSelector((state) => state.events.calendarUserId);
  const calendarItems = useAppSelector((state) => state.events.calendarItems);
  const calendarStatus = useAppSelector((state) => state.events.calendarStatus);
  const calendarError = useAppSelector((state) => state.events.calendarError);
  const applications = useAppSelector((state) => state.applications.items);
  const requestedUserId = useRef<string | null>(null);
  const todayKey = getCalendarDateKey(new Date(), timezone) ?? "1970-01-01";
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [visibleMonth, setVisibleMonth] = useState(monthKeyFromDate(todayKey));

  useEffect(() => {
    if (!userId || requestedUserId.current === userId) return;
    if (calendarUserId === userId && calendarStatus !== "idle") {
      requestedUserId.current = userId;
      return;
    }
    requestedUserId.current = userId;
    void dispatch(fetchCalendarEventsThunk(userId));
  }, [calendarStatus, calendarUserId, dispatch, userId]);

  const visibleDates = useMemo(() => {
    const [year, month] = visibleMonth.split("-").map(Number);
    const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
    const firstVisibleDate = keyForCivilDate(year, month, 1 - firstWeekday);
    return Array.from({ length: 42 }, (_, index) => addCivilDays(firstVisibleDate, index));
  }, [visibleMonth]);

  const eventsByDate = useMemo(() => {
    const grouped = new Map<string, Event[]>();
    for (const event of calendarItems) {
      const dateKey = getCalendarDateKey(event.scheduledAt, timezone);
      if (!dateKey) continue;
      const current = grouped.get(dateKey) ?? [];
      current.push(event);
      grouped.set(dateKey, current);
    }
    for (const events of grouped.values()) events.sort((left, right) => left.scheduledAt.localeCompare(right.scheduledAt));
    return grouped;
  }, [calendarItems, timezone]);

  const selectedEvents = eventsByDate.get(selectedDate) ?? [];
  const upcomingEvents = useMemo(() => {
    const now = Date.now();
    const end = now + 7 * 24 * 60 * 60 * 1000;
    return calendarItems
      .filter((event) => event.status === "scheduled")
      .filter((event) => {
        const scheduledAt = new Date(event.scheduledAt).getTime();
        return Number.isFinite(scheduledAt) && scheduledAt >= now && scheduledAt <= end;
      })
      .sort((left, right) => left.scheduledAt.localeCompare(right.scheduledAt));
  }, [calendarItems]);

  const upcomingReminders = useMemo(() => {
    const now = Date.now();
    const end = now + 7 * 24 * 60 * 60 * 1000;
    const reminders: ReminderItem[] = [];
    for (const event of calendarItems) {
      for (const reminder of event.reminders ?? []) {
        const remindAt = new Date(reminder.remindAt).getTime();
        if (reminder.sentAt === null && Number.isFinite(remindAt) && remindAt >= now && remindAt <= end) {
          reminders.push({ event, remindAt: reminder.remindAt });
        }
      }
    }
    return reminders.sort((left, right) => left.remindAt.localeCompare(right.remindAt));
  }, [calendarItems]);

  const applicationLabels = useMemo(() => new Map(applications.map((application) => [application._id, `${application.company} · ${application.jobTitle}`])), [applications]);
  const monthLabel = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric", timeZone: "UTC" }).format(dateFromKey(`${visibleMonth}-01`));
  const selectedDateLabel = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }).format(dateFromKey(selectedDate));

  const navigateToApplication = (applicationId?: string) => {
    if (!applicationId) return;
    navigate("/applications", { state: { openApplicationId: applicationId, section: "events" } });
  };

  const retry = () => {
    if (userId) void dispatch(fetchCalendarEventsThunk(userId));
  };

  const eventCard = (event: Event, compact = false) => (
    <li key={event._id} className={`rounded-xl border border-gray-100 bg-white ${compact ? "p-3" : "p-4"}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="break-words text-sm font-semibold text-gray-900">{event.title}</p>
          <p className="mt-1 text-xs capitalize text-gray-500">{event.type.replaceAll("_", " ")}</p>
          <p className="mt-2 flex items-center gap-1.5 text-xs text-gray-600"><Clock3 size={13} aria-hidden="true" />{formatDateTime(event.scheduledAt, timezone) ?? "Date unavailable"}</p>
          {event.mode && <p className="mt-1 text-xs capitalize text-gray-500">{event.mode}</p>}
          {applicationLabels.get(event.applicationId) && <p className="mt-2 break-words text-xs text-gray-500">{applicationLabels.get(event.applicationId)}</p>}
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize ${statusClass[event.status]}`}>{event.status}</span>
      </div>
      {event.applicationId && <button type="button" onClick={() => navigateToApplication(event.applicationId)} className="mt-3 text-xs font-semibold text-[#006D77] hover:underline">Open application events</button>}
    </li>
  );

  return (
    <div className="mx-auto flex h-full min-h-0 max-w-[1800px] flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-sm font-medium text-[#006D77]"><CalendarDays size={16} aria-hidden="true" />Your schedule</div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">Calendar</h1>
          <p className="mt-1 text-sm text-gray-500">Review your application events and reminders.</p>
        </div>
        <button type="button" onClick={() => { setSelectedDate(todayKey); setVisibleMonth(monthKeyFromDate(todayKey)); }} className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-700 transition-colors hover:border-[#B9D4D5] hover:text-[#006D77]">Today</button>
      </header>

      {calendarStatus === "failed" && <div className="flex items-center justify-between gap-3 rounded-xl border border-red-100 bg-red-50 px-4 py-3" role="alert"><p className="text-sm text-red-700">{calendarError?.message ?? "Could not load calendar events."}</p><button type="button" onClick={retry} className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-[#006D77] hover:underline"><RefreshCw size={14} aria-hidden="true" />Try again</button></div>}

      <div className="grid min-h-0 gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(18rem,1fr)]">
        <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5" aria-labelledby="calendar-month-heading">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div><h2 id="calendar-month-heading" className="text-lg font-bold text-gray-900">{monthLabel}</h2><p className="mt-0.5 text-xs text-gray-500">Times shown in {timezone ?? "UTC"}</p></div>
            <div className="flex items-center gap-1">
              <button type="button" aria-label="Previous month" onClick={() => setVisibleMonth((month) => shiftMonth(month, -1))} className="rounded-lg p-2 text-gray-600 hover:bg-gray-100"><ChevronLeft size={19} aria-hidden="true" /></button>
              <button type="button" aria-label="Next month" onClick={() => setVisibleMonth((month) => shiftMonth(month, 1))} className="rounded-lg p-2 text-gray-600 hover:bg-gray-100"><ChevronRight size={19} aria-hidden="true" /></button>
            </div>
          </div>
          <div className="grid grid-cols-7 border-b border-gray-100 pb-2 text-center text-[10px] font-semibold uppercase tracking-wide text-gray-400 sm:text-xs">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => <span key={day}>{day}</span>)}
          </div>
          <div className="grid grid-cols-7">
            {visibleDates.map((dateKey) => {
              const inMonth = monthKeyFromDate(dateKey) === visibleMonth;
              const events = eventsByDate.get(dateKey) ?? [];
              const statuses = [...new Set(events.map((event) => event.status))];
              const isToday = dateKey === todayKey;
              const isSelected = dateKey === selectedDate;
              return <button key={dateKey} type="button" aria-pressed={isSelected} aria-label={`${new Intl.DateTimeFormat(undefined, { dateStyle: "full", timeZone: "UTC" }).format(dateFromKey(dateKey))}${events.length ? `, ${events.length} events: ${statuses.join(", ")}` : ""}`} onClick={() => { setSelectedDate(dateKey); if (!inMonth) setVisibleMonth(monthKeyFromDate(dateKey)); }} className={`flex min-h-[3.75rem] flex-col items-center gap-1 border-b border-gray-50 py-2 text-xs transition-colors sm:min-h-[4.5rem] sm:text-sm ${inMonth ? "text-gray-700" : "text-gray-300"} ${isSelected ? "bg-[#E6F1F1]" : "hover:bg-gray-50"}`}>
                <span className={`flex h-7 w-7 items-center justify-center rounded-full ${isToday ? "ring-1 ring-[#006D77]" : ""} ${isSelected ? "bg-[#006D77] font-bold text-white" : ""}`}>{Number(dateKey.slice(-2))}</span>
                <span className="flex h-2 items-center gap-0.5" aria-hidden="true">{statuses.slice(0, 3).map((status) => <span key={status} className={`h-1.5 w-1.5 rounded-full ${statusDotClass[status]}`} />)}</span>
              </button>;
            })}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-gray-500" aria-label="Event status legend">
            {(["scheduled", "completed", "cancelled"] as const).map((status) => <span key={status} className="inline-flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full ${statusDotClass[status]}`} />{status}</span>)}
          </div>
          {calendarStatus === "loading" && <p className="mt-2 flex items-center gap-2 text-xs text-gray-500" role="status"><LoaderCircle size={14} className="animate-spin text-[#006D77]" aria-hidden="true" />Loading events…</p>}
        </section>

        <section className="flex min-h-0 flex-col rounded-2xl border border-gray-200 bg-[#F7FAFA] p-4 sm:p-5" aria-labelledby="selected-date-heading">
          <h2 id="selected-date-heading" className="text-base font-bold text-gray-900">{selectedDateLabel}</h2>
          <p className="mt-1 text-xs text-gray-500">{selectedEvents.length} {selectedEvents.length === 1 ? "event" : "events"}</p>
          {selectedEvents.length === 0 ? <p className="mt-4 rounded-xl border border-dashed border-gray-200 bg-white px-4 py-8 text-center text-sm text-gray-500">No events on this date.</p> : <ul className="mt-3 space-y-2 overflow-y-auto">{selectedEvents.map((event) => eventCard(event, true))}</ul>}
        </section>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5" aria-labelledby="upcoming-events-heading">
          <div className="mb-3 flex items-center justify-between gap-3"><h2 id="upcoming-events-heading" className="text-base font-bold text-gray-900">Upcoming events</h2><span className="text-xs text-gray-400">Next 7 days</span></div>
          {calendarStatus === "loading" && calendarItems.length === 0 ? <p className="py-6 text-center text-sm text-gray-500">Loading events…</p> : upcomingEvents.length === 0 ? <p className="rounded-xl bg-gray-50 px-4 py-6 text-center text-sm text-gray-500">No scheduled events in the next 7 days.</p> : <ul className="max-h-80 space-y-2 overflow-y-auto">{upcomingEvents.map((event) => eventCard(event, true))}</ul>}
        </section>

        <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5" aria-labelledby="upcoming-reminders-heading">
          <div className="mb-3 flex items-center justify-between gap-3"><h2 id="upcoming-reminders-heading" className="text-base font-bold text-gray-900">Upcoming reminders</h2><span className="text-xs text-gray-400">Next 7 days</span></div>
          {calendarStatus === "loading" && calendarItems.length === 0 ? <p className="py-6 text-center text-sm text-gray-500">Loading reminders…</p> : upcomingReminders.length === 0 ? <p className="rounded-xl bg-gray-50 px-4 py-6 text-center text-sm text-gray-500">No unsent reminders in the next 7 days.</p> : <ul className="max-h-80 space-y-2 overflow-y-auto">{upcomingReminders.map(({ event, remindAt }, index) => <li key={`${event._id}-${remindAt}-${index}`} className="rounded-xl border border-gray-100 bg-white p-3"><button type="button" onClick={() => navigateToApplication(event.applicationId)} disabled={!event.applicationId} className="w-full text-left disabled:cursor-default"><span className="block break-words text-sm font-semibold text-gray-900">{event.title}</span><span className="mt-1 block text-xs text-[#006D77]">Reminder · {formatDateTime(remindAt, timezone) ?? "Date unavailable"}</span><span className="mt-1 block text-xs text-gray-500">Event · {formatDateTime(event.scheduledAt, timezone) ?? "Date unavailable"}</span>{applicationLabels.get(event.applicationId) && <span className="mt-1 block break-words text-xs text-gray-500">{applicationLabels.get(event.applicationId)}</span>}{event.applicationId && <span className="mt-2 block text-xs font-semibold text-[#006D77]">Open application events</span>}</button></li>)}</ul>}
        </section>
      </div>
    </div>
  );
}

export default CalendarPage;
