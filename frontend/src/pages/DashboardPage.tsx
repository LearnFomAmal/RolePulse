import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { Activity, ArrowRight, BriefcaseBusiness, CalendarDays, FileText, LoaderCircle, Plus, RefreshCw, UsersRound } from "lucide-react";
import { useAppDispatch, useAppSelector } from "../app/hooks";
import ApplicationFormDialog from "../components/applications/ApplicationFormDialog";
import FollowUpSuggestions from "../components/applications/FollowUpSuggestions";
import { selectApplicationsByStage } from "../features/applications/applications.selectors";
import { fetchApplicationsThunk } from "../features/applications/applications.thunks";
import { APPLICATION_STAGE_ORDER } from "../features/applications/applications.types";
import type { ApplicationStage } from "../features/applications/applications.types";
import { fetchCalendarEventsThunk } from "../features/events/events.thunks";
import { selectUpcomingEvents, selectUpcomingReminders } from "../features/events/events.selectors";
import { formatDateTime } from "../utils/dateTime";

const activeStages = ["wishlist", "applied", "oa", "interview", "offer"] as const;
const stageLabels: Record<ApplicationStage, string> = {
  wishlist: "Wishlist", applied: "Applied", oa: "OA", interview: "Interview",
  offer: "Offer", accepted: "Accepted", declined: "Declined", rejected: "Rejected",
};
const stageBarColors: Record<ApplicationStage, string> = {
  wishlist: "bg-slate-400", applied: "bg-sky-500", oa: "bg-violet-500", interview: "bg-[#006D77]",
  offer: "bg-emerald-500", accepted: "bg-green-600", declined: "bg-gray-500", rejected: "bg-rose-500",
};

function DashboardPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const user = useAppSelector((state) => state.auth.user);
  const applications = useAppSelector((state) => state.applications.items);
  const applicationsComplete = useAppSelector((state) => state.applications.isComplete);
  const applicationsStatus = useAppSelector((state) => state.applications.listStatus);
  const applicationsError = useAppSelector((state) => state.applications.listError);
  const applicationsByStage = useAppSelector(selectApplicationsByStage);
  const calendarUserId = useAppSelector((state) => state.events.calendarUserId);
  const calendarItems = useAppSelector((state) => state.events.calendarItems);
  const calendarStatus = useAppSelector((state) => state.events.calendarStatus);
  const calendarError = useAppSelector((state) => state.events.calendarError);
  const requestedUserId = useRef<string | null>(null);
  const [isAddApplicationOpen, setIsAddApplicationOpen] = useState(false);

  useEffect(() => {
    if (applicationsComplete || applicationsStatus === "loading") return;
    void dispatch(fetchApplicationsThunk());
  }, [applicationsComplete, applicationsStatus, dispatch]);

  useEffect(() => {
    const userId = user?.id;
    if (!userId || requestedUserId.current === userId) return;
    requestedUserId.current = userId;
    if (calendarUserId === userId && calendarStatus !== "idle") return;
    void dispatch(fetchCalendarEventsThunk(userId));
  }, [calendarStatus, calendarUserId, dispatch, user?.id]);

  const totalApplications = useMemo(() => APPLICATION_STAGE_ORDER.reduce((total, stage) => total + applicationsByStage[stage].length, 0), [applicationsByStage]);
  const activeApplications = useMemo(() => activeStages.reduce((total, stage) => total + applicationsByStage[stage].length, 0), [applicationsByStage]);
  const upcomingEvents = useMemo(() => selectUpcomingEvents(calendarItems), [calendarItems]);
  const upcomingReminders = useMemo(() => selectUpcomingReminders(calendarItems), [calendarItems]);
  const applicationLabels = useMemo(() => new Map(applications.map((application) => [application._id, `${application.company} · ${application.jobTitle}`])), [applications]);
  const recentActivity = useMemo(() => applications
    .filter((application) => !application.archivedAt && Number.isFinite(Date.parse(application.stageChangedAt)))
    .sort((left, right) => Date.parse(right.stageChangedAt) - Date.parse(left.stageChangedAt))
    .slice(0, 5), [applications]);
  const maximumStageCount = Math.max(1, ...APPLICATION_STAGE_ORDER.map((stage) => applicationsByStage[stage].length));

  const retryApplications = () => { void dispatch(fetchApplicationsThunk()); };
  const retryEvents = () => { if (user?.id) void dispatch(fetchCalendarEventsThunk(user.id)); };
  const openApplication = (applicationId?: string) => {
    if (applicationId) navigate("/applications", { state: { openApplicationId: applicationId, section: "events" } });
  };

  return (
    <div className="mx-auto flex h-full min-h-0 max-w-[1800px] flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-[#006D77]">Your job search at a glance</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">Welcome back, {user?.name}</h1>
          <p className="mt-1 text-sm text-gray-500">Keep track of your opportunities, events, and next steps.</p>
        </div>
        <button type="button" onClick={() => setIsAddApplicationOpen(true)} className="inline-flex items-center gap-2 rounded-lg bg-[#006D77] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#005860] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#006D77]">
          <Plus size={17} aria-hidden="true" /> Add application
        </button>
      </header>

      {applicationsStatus === "failed" && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-100 bg-white px-4 py-3" role="alert"><p className="text-sm text-red-700">Could not load the complete application overview. {applicationsError?.message}</p><button type="button" onClick={retryApplications} className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#006D77] hover:underline"><RefreshCw size={14} aria-hidden="true" />Try again</button></div>}

      <section aria-label="Application overview">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: "Total applications", value: totalApplications, icon: BriefcaseBusiness, accent: "text-[#006D77]", background: "bg-[#E6F1F1]" },
            { label: "Active applications", value: activeApplications, icon: Activity, accent: "text-blue-700", background: "bg-blue-50" },
            { label: "Interviews", value: applicationsByStage.interview.length, icon: UsersRound, accent: "text-violet-700", background: "bg-violet-50" },
            { label: "Offers", value: applicationsByStage.offer.length, icon: ArrowRight, accent: "text-emerald-700", background: "bg-emerald-50" },
          ].map(({ label, value, icon: Icon, accent, background }) => (
            <article key={label} className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
              <div className="flex items-center justify-between gap-3"><p className="text-sm font-medium text-gray-500">{label}</p><span className={`flex h-9 w-9 items-center justify-center rounded-xl ${background} ${accent}`}><Icon size={18} aria-hidden="true" /></span></div>
              <p className="mt-3 text-3xl font-bold tracking-tight text-gray-900">{applicationsComplete ? value : applicationsStatus === "failed" ? "—" : <span className="inline-block h-8 w-12 animate-pulse rounded bg-gray-100" aria-label="Loading" />}</p>
            </article>
          ))}
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5" aria-labelledby="dashboard-pipeline-heading">
          <div className="mb-4 flex items-center justify-between gap-3"><h2 id="dashboard-pipeline-heading" className="text-base font-bold text-gray-900">Application pipeline</h2><button type="button" onClick={() => navigate("/applications")} className="text-xs font-semibold text-[#006D77] hover:underline">View board</button></div>
          {!applicationsComplete ? applicationsStatus === "failed" ? <p className="py-8 text-center text-sm text-gray-500">Stage counts are unavailable until applications finish loading.</p> : <div className="flex items-center gap-2 py-8 text-sm text-gray-500" role="status"><LoaderCircle size={16} className="animate-spin text-[#006D77]" aria-hidden="true" />Loading application stages…</div> : <ul className="space-y-3">{APPLICATION_STAGE_ORDER.map((stage) => {
            const count = applicationsByStage[stage].length;
            const width = count === 0 ? 0 : Math.max(5, (count / maximumStageCount) * 100);
            return <li key={stage}><button type="button" onClick={() => navigate("/applications")} className="group grid w-full grid-cols-[5.5rem_1fr_2rem] items-center gap-3 text-left"><span className="text-xs font-medium text-gray-600 group-hover:text-[#006D77]">{stageLabels[stage]}</span><span className="h-2 overflow-hidden rounded-full bg-gray-100"><span className={`block h-full rounded-full ${stageBarColors[stage]}`} style={{ width: `${width}%` }} /></span><span className="text-right text-xs font-semibold text-gray-700">{count}</span></button></li>;
          })}</ul>}
        </section>

        <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5" aria-labelledby="dashboard-upcoming-events-heading">
          <div className="mb-4 flex items-center justify-between gap-3"><h2 id="dashboard-upcoming-events-heading" className="text-base font-bold text-gray-900">Upcoming events</h2><button type="button" onClick={() => navigate("/calendar")} className="text-xs font-semibold text-[#006D77] hover:underline">Open calendar</button></div>
          {(calendarStatus === "idle" || calendarStatus === "loading") && calendarItems.length === 0 ? <div className="flex items-center gap-2 py-8 text-sm text-gray-500" role="status"><LoaderCircle size={16} className="animate-spin text-[#006D77]" aria-hidden="true" />Loading events…</div> : calendarStatus === "failed" && calendarItems.length === 0 ? <div className="py-6 text-center" role="alert"><p className="text-sm text-red-700">{calendarError?.message ?? "Could not load events."}</p><button type="button" onClick={retryEvents} className="mt-2 text-sm font-semibold text-[#006D77] hover:underline">Try again</button></div> : upcomingEvents.length === 0 ? <p className="rounded-xl bg-gray-50 px-4 py-7 text-center text-sm text-gray-500">No scheduled events in the next 7 days.</p> : <ul className="space-y-2">{upcomingEvents.slice(0, 5).map((event) => <li key={event._id}><button type="button" onClick={() => openApplication(event.applicationId)} disabled={!event.applicationId} className="w-full rounded-xl border border-gray-100 px-3 py-3 text-left transition-colors hover:border-[#B9D4D5] hover:bg-[#F7FAFA] disabled:cursor-default"><span className="block truncate text-sm font-semibold text-gray-800">{event.title}</span><span className="mt-1 block text-xs text-gray-500">{formatDateTime(event.scheduledAt, user?.timezone) ?? "Date unavailable"}</span>{applicationLabels.get(event.applicationId) && <span className="mt-1 block truncate text-xs text-gray-500">{applicationLabels.get(event.applicationId)}</span>}</button></li>)}</ul>}
        </section>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5" aria-labelledby="dashboard-upcoming-reminders-heading">
          <div className="mb-4 flex items-center justify-between gap-3"><h2 id="dashboard-upcoming-reminders-heading" className="text-base font-bold text-gray-900">Upcoming reminders</h2><button type="button" onClick={() => navigate("/calendar")} className="text-xs font-semibold text-[#006D77] hover:underline">Open calendar</button></div>
          {(calendarStatus === "idle" || calendarStatus === "loading") && calendarItems.length === 0 ? <div className="flex items-center gap-2 py-8 text-sm text-gray-500" role="status"><LoaderCircle size={16} className="animate-spin text-[#006D77]" aria-hidden="true" />Loading reminders…</div> : calendarStatus === "failed" && calendarItems.length === 0 ? <div className="py-6 text-center" role="alert"><p className="text-sm text-red-700">{calendarError?.message ?? "Could not load reminders."}</p><button type="button" onClick={retryEvents} className="mt-2 text-sm font-semibold text-[#006D77] hover:underline">Try again</button></div> : upcomingReminders.length === 0 ? <p className="rounded-xl bg-gray-50 px-4 py-7 text-center text-sm text-gray-500">No unsent reminders in the next 7 days.</p> : <ul className="space-y-2">{upcomingReminders.slice(0, 5).map(({ event, remindAt }) => <li key={`${event._id}-${remindAt}`}><button type="button" onClick={() => openApplication(event.applicationId)} disabled={!event.applicationId} className="w-full rounded-xl border border-gray-100 px-3 py-3 text-left transition-colors hover:border-[#B9D4D5] hover:bg-[#F7FAFA] disabled:cursor-default"><span className="block truncate text-sm font-semibold text-gray-800">{event.title}</span><span className="mt-1 block text-xs text-[#006D77]">Reminder · {formatDateTime(remindAt, user?.timezone) ?? "Date unavailable"}</span><span className="mt-1 block text-xs text-gray-500">Event · {formatDateTime(event.scheduledAt, user?.timezone) ?? "Date unavailable"}</span>{applicationLabels.get(event.applicationId) && <span className="mt-1 block truncate text-xs text-gray-500">{applicationLabels.get(event.applicationId)}</span>}</button></li>)}</ul>}
        </section>

        <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5" aria-labelledby="dashboard-recent-activity-heading">
          <div className="mb-4 flex items-center justify-between gap-3"><h2 id="dashboard-recent-activity-heading" className="text-base font-bold text-gray-900">Recent stage activity</h2><button type="button" onClick={() => navigate("/applications")} className="text-xs font-semibold text-[#006D77] hover:underline">Applications</button></div>
          {!applicationsComplete ? applicationsStatus === "failed" ? <p className="py-8 text-center text-sm text-gray-500">Recent activity is unavailable until applications finish loading.</p> : <div className="flex items-center gap-2 py-8 text-sm text-gray-500" role="status"><LoaderCircle size={16} className="animate-spin text-[#006D77]" aria-hidden="true" />Loading recent activity…</div> : recentActivity.length === 0 ? <p className="rounded-xl bg-gray-50 px-4 py-7 text-center text-sm text-gray-500">No recent stage activity.</p> : <ul className="divide-y divide-gray-100">{recentActivity.map((application) => <li key={application._id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"><div className="min-w-0"><p className="truncate text-sm font-medium text-gray-800">{application.company} · {application.jobTitle}</p><p className="mt-1 text-xs text-gray-500">Current stage: {stageLabels[application.stage]}</p></div><time className="shrink-0 text-right text-[11px] text-gray-400">{formatDateTime(application.stageChangedAt, user?.timezone) ?? "Date unavailable"}</time></li>)}</ul>}
        </section>
      </div>

      {applicationsComplete && <section aria-label="Follow-up suggestions"><div className="mb-2 flex items-center justify-between gap-3"><span className="text-xs text-gray-500">Based on applications awaiting a stage update</span><button type="button" onClick={() => navigate("/applications")} className="inline-flex items-center gap-1 text-xs font-semibold text-[#006D77] hover:underline">All suggestions <ArrowRight size={13} aria-hidden="true" /></button></div><FollowUpSuggestions applications={applications} maxItems={3} onSelectApplication={(applicationId) => navigate("/applications", { state: { openApplicationId: applicationId } })} /></section>}

      <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5" aria-labelledby="dashboard-quick-actions-heading">
        <h2 id="dashboard-quick-actions-heading" className="mb-3 text-base font-bold text-gray-900">Quick actions</h2>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          <button type="button" onClick={() => setIsAddApplicationOpen(true)} className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#B9D4D5] bg-[#F4FAFA] px-3 py-3 text-sm font-semibold text-[#006D77] transition-colors hover:bg-[#E6F1F1]"><Plus size={16} aria-hidden="true" />Add application</button>
          <button type="button" onClick={() => navigate("/applications")} className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 px-3 py-3 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50"><BriefcaseBusiness size={16} aria-hidden="true" />View applications</button>
          <button type="button" onClick={() => navigate("/calendar")} className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 px-3 py-3 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50"><CalendarDays size={16} aria-hidden="true" />Open calendar</button>
          <button type="button" onClick={() => navigate("/resumes")} className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 px-3 py-3 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50"><FileText size={16} aria-hidden="true" />Resume library</button>
        </div>
      </section>

      {isAddApplicationOpen && <ApplicationFormDialog stage="wishlist" onClose={() => setIsAddApplicationOpen(false)} />}
    </div>
  );
}

export default DashboardPage;
