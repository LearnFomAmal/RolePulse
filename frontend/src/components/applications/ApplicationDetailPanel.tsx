import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { AlertCircle, Archive, ArrowLeft, Check, ExternalLink, LoaderCircle, Pencil, Plus, RefreshCw, Sparkles, Trash2, X } from "lucide-react";
import { toast } from "react-hot-toast";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { clearApplicationHistory, clearSelectedApplication } from "../../features/applications/applications.slice";
import { addApplicationContactThunk, addApplicationNoteThunk, analyzeApplicationMatchThunk, archiveApplicationThunk, deleteApplicationContactThunk, deleteApplicationNoteThunk, deleteApplicationThunk, fetchAiUsageThunk, fetchApplicationHistoryThunk, fetchApplicationThunk, fetchApplicationsThunk } from "../../features/applications/applications.thunks";
import type { AddContactRequest, ApplicationStage } from "../../features/applications/applications.types";
import { downloadResumeThunk, fetchResumeThunk, fetchResumesThunk, linkApplicationResumeThunk } from "../../features/resumes/resumes.thunks";
import { clearResumeDownload } from "../../features/resumes/resumes.slice";
import type { ResumeMetadata } from "../../features/resumes/resumes.types";
import { formatDateTime } from "../../utils/dateTime";
import { Link } from "react-router";
import { clearEvents } from "../../features/events/events.slice";
import { createEventThunk, deleteEventThunk, fetchEventsByApplicationThunk, updateEventThunk } from "../../features/events/events.thunks";
import { EVENT_STATUSES } from "../../features/events/events.types";
import type { CreateEventPayload, Event, EventStatus, UpdateEventPayload } from "../../features/events/events.types";
import AddApplicationForm from "./AddApplicationForm";
import ConfirmationDialog from "./ConfirmationDialog";
import EventFormDialog from "../events/EventFormDialog";

interface ApplicationDetailPanelProps {
  applicationId: string;
  initialSection?: "events";
  onClose: () => void;
}

const stageLabels: Record<ApplicationStage, string> = {
  wishlist: "Wishlist",
  applied: "Applied",
  oa: "Online Assessment",
  interview: "Interview",
  offer: "Offer",
  accepted: "Accepted",
  declined: "Declined",
  rejected: "Rejected",
};

const sourceLabels: Record<string, string> = {
  linkedin: "LinkedIn",
  company_website: "Company website",
  referral: "Referral",
  recruiter: "Recruiter",
  job_board: "Job board",
  other: "Other",
};

const formatMoney = (amount: number, currency?: string): string => {
  if (currency && /^[A-Za-z]{3}$/.test(currency)) {
    try {
      return new Intl.NumberFormat(undefined, {
        style: "currency",
        currency,
        maximumFractionDigits: 0,
      }).format(amount);
    } catch {
      // Show the stored currency code when Intl does not support it.
    }
  }
  return `${currency ? `${currency.toUpperCase()} ` : ""}${new Intl.NumberFormat().format(amount)}`;
};

const safeJobUrl = (value?: string): string | null => {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
};

const optionalContactText = z.string().trim().transform((value) => value || undefined);
const optionalContactEmail = optionalContactText.pipe(
  z.union([z.email("Enter a valid email address."), z.undefined()])
);
const optionalLinkedInUrl = optionalContactText.pipe(
  z.union([
    z.url("Enter a valid LinkedIn URL.").refine((value) => {
      const url = new URL(value);
      return (
        (url.protocol === "https:" || url.protocol === "http:") &&
        (url.hostname === "linkedin.com" || url.hostname.endsWith(".linkedin.com"))
      );
    }, "Use a URL on linkedin.com."),
    z.undefined(),
  ])
);

const contactFormSchema = z.object({
  name: z.string().trim().min(1, "Name is required."),
  role: optionalContactText,
  email: optionalContactEmail,
  phone: optionalContactText,
  linkedinUrl: optionalLinkedInUrl,
});

type ContactFormInput = z.input<typeof contactFormSchema>;
type ContactFormValues = z.output<typeof contactFormSchema>;

type PanelConfirmation =
  | "archive"
  | "delete"
  | { kind: "note" | "contact" | "event"; id: string }
  | null;

interface TimelineEntry {
  id: string;
  timestamp: string | null;
  label: string;
  description: string;
  meta?: string;
}

const DetailRow = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="grid gap-1 border-b border-gray-100 py-3 sm:grid-cols-[9rem_1fr] sm:gap-4">
    <dt className="text-xs font-medium uppercase tracking-wide text-gray-400">{label}</dt>
    <dd className="min-w-0 text-sm text-gray-700">{children}</dd>
  </div>
);

const ApplicationTimeline = ({ entries, timezone }: { entries: TimelineEntry[]; timezone?: string }) => {
  if (entries.length === 0) {
    return <p className="rounded-lg bg-gray-50 px-4 py-3 text-sm text-gray-500">No activity has been recorded yet.</p>;
  }

  return (
    <ol className="ml-2 border-l border-[#B9D4D5]">
      {entries.map((entry) => (
        <li key={entry.id} className="relative pb-5 pl-5 last:pb-0">
          <span className="absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#006D77] ring-1 ring-[#B9D4D5]" />
          <p className="text-sm font-semibold text-gray-800">{entry.label}</p>
          <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-5 text-gray-600">{entry.description}</p>
          <p className="mt-1 text-xs text-gray-400">{formatDateTime(entry.timestamp, timezone) ?? "Date unavailable"}{entry.meta ? ` - ${entry.meta}` : ""}</p>
        </li>
      ))}
    </ol>
  );
};

function ApplicationDetailPanel({ applicationId, initialSection, onClose }: ApplicationDetailPanelProps) {
  const dispatch = useAppDispatch();
  const timezone = useAppSelector((state) => state.auth.user?.timezone);
  const requestStarted = useRef(false);
  const quotaLoadedForApplication = useRef<string | null>(null);
  const historyRequestStarted = useRef(false);
  const archiveRequestLock = useRef(false);
  const deleteRequestLock = useRef(false);
  const eventsSectionRef = useRef<HTMLElement>(null);
  const focusedInitialSection = useRef(false);
  const [editing, setEditing] = useState(false);
  const [confirmation, setConfirmation] = useState<PanelConfirmation>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [resumeChoice, setResumeChoice] = useState("");
  const [linkedResumeDetails, setLinkedResumeDetails] = useState<{ id: string; resume: ResumeMetadata } | null>(null);
  const [historyComplete, setHistoryComplete] = useState(false);
  const [eventDialogOpen, setEventDialogOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<Event | null>(null);
  const detailStatus = useAppSelector((state) => state.applications.detailStatus);
  const detailError = useAppSelector((state) => state.applications.detailError);
  const selectedApplication = useAppSelector((state) => state.applications.selectedApplication);
  const application = selectedApplication?._id === applicationId ? selectedApplication : null;
  const aiQuota = useAppSelector((state) => state.applications.aiQuota);
  const aiQuotaStatus = useAppSelector((state) => state.applications.aiQuotaStatus);
  const aiQuotaError = useAppSelector((state) => state.applications.aiQuotaError);
  const aiAnalysisRequest = useAppSelector((state) => state.applications.aiAnalysisRequests[applicationId]);
  const aiAnalysisCached = useAppSelector((state) => state.applications.aiAnalysisCached[applicationId] ?? false);
  const activeResumes = useAppSelector((state) => state.resumes.items);
  const resumeListStatus = useAppSelector((state) => state.resumes.listStatus);
  const isDownloadingResume = useAppSelector((state) => state.resumes.downloadStatus === "loading");
  const isLinkingResume = useAppSelector((state) => state.applications.mutations.linkResume.status === "loading");
  const historyItems = useAppSelector((state) => state.applications.historyItems);
  const historyApplicationId = useAppSelector((state) => state.applications.historyApplicationId);
  const historyStatus = useAppSelector((state) => state.applications.historyStatus);
  const historyError = useAppSelector((state) => state.applications.historyError);
  const eventsApplicationId = useAppSelector((state) => state.events.applicationId);
  const events = useAppSelector((state) => state.events.items);
  const eventsStatus = useAppSelector((state) => state.events.listStatus);
  const eventsError = useAppSelector((state) => state.events.listError);
  const isSavingEvent = useAppSelector((state) => state.events.createStatus === "loading" || state.events.updateStatus === "loading");
  const isDeletingEvent = useAppSelector((state) => state.events.deleteStatus === "loading");
  const isArchiving = useAppSelector((state) => state.applications.mutations.archive.status === "loading");
  const isDeleting = useAppSelector((state) => state.applications.mutations.delete.status === "loading");
  const isAddingNote = useAppSelector((state) => state.applications.mutations.addNote.status === "loading");
  const isDeletingNote = useAppSelector((state) => state.applications.mutations.deleteNote.status === "loading");
  const isAddingContact = useAppSelector((state) => state.applications.mutations.addContact.status === "loading");
  const isDeletingContact = useAppSelector((state) => state.applications.mutations.deleteContact.status === "loading");
  const activeLinkedResume = activeResumes.find((resume) => resume._id === application?.resumeId);
  const linkedResume = activeLinkedResume ?? (linkedResumeDetails && linkedResumeDetails.id === application?.resumeId ? linkedResumeDetails.resume : null);
  const contactForm = useForm<ContactFormInput, unknown, ContactFormValues>({
    resolver: zodResolver(contactFormSchema),
    defaultValues: { name: "", role: "", email: "", phone: "", linkedinUrl: "" },
  });

  useEffect(() => {
    if (resumeListStatus === "idle") void dispatch(fetchResumesThunk());
  }, [dispatch, resumeListStatus]);

  useEffect(() => {
    if (!application || quotaLoadedForApplication.current === applicationId) return;
    quotaLoadedForApplication.current = applicationId;
    void dispatch(fetchAiUsageThunk());
  }, [application, applicationId, dispatch]);

  useEffect(() => {
    const resumeId = application?.resumeId;
    setResumeChoice(resumeId ?? "");
    if (!resumeId || activeResumes.some((resume) => resume._id === resumeId)) {
      setLinkedResumeDetails(null);
      return;
    }
    if (resumeListStatus === "idle" || resumeListStatus === "loading") return;
    let cancelled = false;
    void dispatch(fetchResumeThunk(resumeId)).unwrap()
      .then((resume) => { if (!cancelled) setLinkedResumeDetails({ id: resumeId, resume }); })
      .catch(() => { if (!cancelled) setLinkedResumeDetails(null); });
    return () => { cancelled = true; };
  }, [activeResumes, application?._id, application?.resumeId, dispatch, resumeListStatus]);

  const loadDetails = useCallback(() => {
    requestStarted.current = true;
    void dispatch(fetchApplicationThunk(applicationId));
  }, [applicationId, dispatch]);

  const loadHistory = useCallback(async () => {
    historyRequestStarted.current = true;
    setHistoryComplete(false);
    let cursor: string | undefined;
    try {
      do {
        const result = await dispatch(
          fetchApplicationHistoryThunk({ applicationId, limit: 100, cursor })
        ).unwrap();
        cursor = result.data.page.nextCursor ?? undefined;
      } while (cursor);
      setHistoryComplete(true);
    } catch {
      // The panel renders the history error from Redux.
    }
  }, [applicationId, dispatch]);

  const handleClose = useCallback(() => {
    dispatch(clearApplicationHistory());
    dispatch(clearEvents());
    dispatch(clearSelectedApplication());
    onClose();
  }, [dispatch, onClose]);

  useEffect(() => {
    void dispatch(fetchEventsByApplicationThunk(applicationId));
  }, [applicationId, dispatch]);

  useEffect(() => {
    if (initialSection === "events" && application && !focusedInitialSection.current) {
      focusedInitialSection.current = true;
      eventsSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [application, initialSection]);

  const handleSaveEvent = async (payload: CreateEventPayload | UpdateEventPayload) => {
    try {
      if (editingEvent) {
        await dispatch(updateEventThunk({ applicationId, id: editingEvent._id, payload: payload as UpdateEventPayload })).unwrap();
        toast.success("Event updated.");
      } else {
        await dispatch(createEventThunk(payload as CreateEventPayload)).unwrap();
        toast.success("Event added.");
      }
      setEventDialogOpen(false);
      setEditingEvent(null);
    } catch (error) {
      toast.error(typeof error === "object" && error !== null && "message" in error && typeof error.message === "string" ? error.message : "Could not save this event. Please try again.");
    }
  };

  const handleEventStatusChange = async (event: Event, status: EventStatus) => {
    if (event.status === status) return;
    try {
      await dispatch(updateEventThunk({ applicationId, id: event._id, payload: { status } })).unwrap();
      toast.success("Event status updated.");
    } catch (error) {
      toast.error(typeof error === "object" && error !== null && "message" in error && typeof error.message === "string" ? error.message : "Could not update event status.");
    }
  };

  const handleDeleteEvent = async (eventId: string) => {
    try {
      await dispatch(deleteEventThunk({ applicationId, id: eventId })).unwrap();
      setConfirmation(null);
      toast.success("Event deleted.");
    } catch (error) {
      toast.error(typeof error === "object" && error !== null && "message" in error && typeof error.message === "string" ? error.message : "Could not delete this event.");
    }
  };

  useEffect(() => {
    if (requestStarted.current) return;
    requestStarted.current = true;
    void dispatch(fetchApplicationThunk(applicationId));
  }, [applicationId, dispatch]);

  useEffect(() => {
    if (
      detailStatus === "succeeded" &&
      selectedApplication?._id === applicationId &&
      !historyRequestStarted.current
    ) {
      void loadHistory();
    }
  }, [applicationId, detailStatus, loadHistory, selectedApplication?._id]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") handleClose();
    };
    if (confirmation) return;
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmation, handleClose]);

  const handleArchive = async () => {
    if (!selectedApplication || isArchiving || archiveRequestLock.current) return;
    archiveRequestLock.current = true;
    try {
      await dispatch(archiveApplicationThunk(selectedApplication._id)).unwrap();
      setConfirmation(null);
      toast.success("Application archived.");
      handleClose();
    } catch (error) {
      setConfirmation(null);
      toast.error(
        typeof error === "object" && error !== null && "message" in error && typeof error.message === "string"
          ? error.message
          : "Could not archive this application. Please try again."
      );
    } finally {
      archiveRequestLock.current = false;
    }
  };

  const handleDelete = async () => {
    if (!selectedApplication || isDeleting || deleteRequestLock.current) return;
    deleteRequestLock.current = true;
    try {
      await dispatch(deleteApplicationThunk(selectedApplication._id)).unwrap();
      setConfirmation(null);
      toast.success("Application permanently deleted.");
      handleClose();
      // DELETE returns 204. The slice invalidates boardVersion and pagination;
      // refresh to obtain the server's current version without inventing one.
      void dispatch(fetchApplicationsThunk());
    } catch (error) {
      setConfirmation(null);
      toast.error(
        typeof error === "object" && error !== null && "message" in error && typeof error.message === "string"
          ? error.message
          : "Could not delete this application. Please try again."
      );
    } finally {
      deleteRequestLock.current = false;
    }
  };

  const handleAddNote = async () => {
    const content = noteDraft.trim();
    if (!content || content.length > 2_000 || isAddingNote || !application) return;
    try {
      await dispatch(addApplicationNoteThunk({ applicationId, payload: { content } })).unwrap();
      setNoteDraft("");
      toast.success("Note added.");
    } catch (error) {
      toast.error(
        typeof error === "object" && error !== null && "message" in error && typeof error.message === "string"
          ? error.message
          : "Could not add this note. Please try again."
      );
    }
  };

  const handleAddContact = async (values: ContactFormValues) => {
    if (!application || isAddingContact) return;
    const payload: AddContactRequest = {
      name: values.name,
      ...(values.role ? { role: values.role } : {}),
      ...(values.email ? { email: values.email } : {}),
      ...(values.phone ? { phone: values.phone } : {}),
      ...(values.linkedinUrl ? { linkedinUrl: values.linkedinUrl } : {}),
    };
    try {
      await dispatch(addApplicationContactThunk({ applicationId, payload })).unwrap();
      contactForm.reset();
      toast.success("Contact added.");
    } catch (error) {
      toast.error(
        typeof error === "object" && error !== null && "message" in error && typeof error.message === "string"
          ? error.message
          : "Could not add this contact. Please try again."
      );
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    if (isDeletingNote) return;
    try {
      await dispatch(deleteApplicationNoteThunk({ applicationId, noteId })).unwrap();
      setConfirmation(null);
      toast.success("Note deleted.");
    } catch (error) {
      toast.error(
        typeof error === "object" && error !== null && "message" in error && typeof error.message === "string"
          ? error.message
          : "Could not delete this note. Please try again."
      );
    }
  };

  const handleDeleteContact = async (contactId: string) => {
    if (isDeletingContact) return;
    try {
      await dispatch(deleteApplicationContactThunk({ applicationId, contactId })).unwrap();
      setConfirmation(null);
      toast.success("Contact deleted.");
    } catch (error) {
      toast.error(
        typeof error === "object" && error !== null && "message" in error && typeof error.message === "string"
          ? error.message
          : "Could not delete this contact. Please try again."
      );
    }
  };

  const handleResumeLink = async () => {
    if (!application || !resumeChoice || isLinkingResume) return;
    try {
      await dispatch(linkApplicationResumeThunk({
        applicationId,
        payload: { resumeId: resumeChoice },
      })).unwrap();
      toast.success("Resume linked to application.");
    } catch (error) {
      toast.error(
        typeof error === "object" && error !== null && "message" in error && typeof error.message === "string"
          ? error.message
          : "Could not link this resume. Please try again."
      );
    }
  };

  const handleResumeUnlink = async () => {
    if (!application || !application.resumeId || isLinkingResume) return;
    try {
      await dispatch(linkApplicationResumeThunk({
        applicationId,
        payload: { resumeId: null },
      })).unwrap();
      setLinkedResumeDetails(null);
      toast.success("Resume unlinked from application.");
    } catch (error) {
      toast.error(
        typeof error === "object" && error !== null && "message" in error && typeof error.message === "string"
          ? error.message
          : "Could not unlink this resume. Please try again."
      );
    }
  };

  const handleLinkedResumeDownload = async () => {
    if (!application?.resumeId || isDownloadingResume) return;
    try {
      const result = await dispatch(downloadResumeThunk(application.resumeId)).unwrap();
      window.open(result.download.url, "_blank", "noopener,noreferrer");
    } catch (error) {
      toast.error(
        typeof error === "object" && error !== null && "message" in error && typeof error.message === "string"
          ? error.message
          : "Could not prepare this resume download."
      );
    } finally {
      dispatch(clearResumeDownload());
    }
  };

  const salary = application && (application.salaryMin !== undefined || application.salaryMax !== undefined)
    ? `${application.salaryMin !== undefined ? formatMoney(application.salaryMin, application.salaryCurrency) : ""}${application.salaryMin !== undefined && application.salaryMax !== undefined ? " - " : ""}${application.salaryMax !== undefined ? formatMoney(application.salaryMax, application.salaryCurrency) : ""} / year`
    : null;
  const history = historyApplicationId === applicationId ? historyItems : [];
  const jobUrl = safeJobUrl(application?.jobLink);
  const notes = application?.notes ?? [];
  const contacts = application?.contacts ?? [];
  const applicationEvents = eventsApplicationId === applicationId ? events : [];
  const timelineEntries = useMemo<TimelineEntry[]>(() => {
    if (!application) return [];
    const entries: TimelineEntry[] = [
      {
        id: `created-${application._id}`,
        timestamp: application.createdAt || null,
        label: "Application created",
        description: `${application.company}: ${application.jobTitle}`,
      },
      ...history.map((entry) => ({
        id: `stage-${entry._id}`,
        timestamp: entry.movedAt || null,
        label: "Stage changed",
        description: entry.fromStage
          ? `${stageLabels[entry.fromStage]} -> ${stageLabels[entry.toStage]}`
          : `Started in ${stageLabels[entry.toStage]}`,
        meta: `Via: ${entry.via}`,
      })),
      ...notes.map((note) => ({
        id: `note-${note._id}`,
        timestamp: note.createdAt || null,
        label: "Note added",
        description: note.content.length > 180 ? `${note.content.slice(0, 177)}...` : note.content,
      })),
      ...contacts.map((contact) => ({
        id: `contact-${contact._id}`,
        timestamp: contact.createdAt || null,
        label: "Contact added",
        description: contact.name,
      })),
    ];
    return entries.sort((left, right) => {
      const leftTime = left.timestamp ? new Date(left.timestamp).getTime() : Number.NaN;
      const rightTime = right.timestamp ? new Date(right.timestamp).getTime() : Number.NaN;
      const leftValid = Number.isFinite(leftTime);
      const rightValid = Number.isFinite(rightTime);
      if (leftValid && rightValid && leftTime !== rightTime) return leftTime - rightTime;
      if (leftValid !== rightValid) return leftValid ? -1 : 1;
      return left.id.localeCompare(right.id);
    });
  }, [application, contacts, history, notes]);

  return (
    <div
      className="fixed inset-0 z-50 bg-gray-950/35"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) handleClose();
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="application-detail-title"
        className="ml-auto flex h-full w-full max-w-2xl flex-col overflow-hidden bg-white shadow-2xl"
      >
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-gray-100 px-5 py-4 sm:px-7">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#006D77]">Application details</p>
            <h2 id="application-detail-title" className="mt-1 truncate text-xl font-bold text-gray-900">
              {application?.company ?? "Application"}
            </h2>
          </div>
          <button type="button" onClick={handleClose} aria-label="Close application details" className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-800">
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        {detailStatus !== "succeeded" || !application ? (
          detailStatus === "failed" ? (
            <div className="flex flex-1 flex-col items-center justify-center px-6 text-center" role="alert">
              <AlertCircle className="h-8 w-8 text-red-500" aria-hidden="true" />
              <p className="mt-3 text-sm text-gray-600">{detailError?.message ?? "Could not load this application."}</p>
              <button type="button" onClick={loadDetails} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#006D77] px-4 py-2 text-sm font-semibold text-white hover:bg-[#005860]">
                <RefreshCw size={15} aria-hidden="true" /> Try again
              </button>
            </div>
          ) : (
            <div className="flex flex-1 items-center justify-center gap-3 text-sm text-gray-500" role="status">
              <LoaderCircle className="h-6 w-6 animate-spin text-[#006D77]" aria-hidden="true" />
              Loading application...
            </div>
          )
        ) : editing ? (
          <div className="overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">
            <button type="button" onClick={() => setEditing(false)} className="mb-5 inline-flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-gray-800">
              <ArrowLeft size={16} aria-hidden="true" /> Back to details
            </button>
            <h3 className="mb-5 text-lg font-semibold text-gray-900">Edit application</h3>
            <AddApplicationForm
              key={`edit-${application._id}`}
              application={application}
              onCancel={() => setEditing(false)}
              onSaved={() => setEditing(false)}
            />
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">
            <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-semibold text-gray-900">{application.jobTitle}</h3>
                <span className="mt-2 inline-flex rounded-full bg-[#E6F1F1] px-3 py-1 text-xs font-semibold text-[#006D77]">
                  {stageLabels[application.stage]}
                </span>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => setEditing(true)} className="inline-flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50">
                  <Pencil size={15} aria-hidden="true" /> Edit
                </button>
                <button type="button" onClick={() => setConfirmation("archive")} disabled={isArchiving || isDeleting} className="inline-flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm font-semibold text-gray-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-60">
                  {isArchiving ? <LoaderCircle size={15} className="animate-spin" /> : <Archive size={15} aria-hidden="true" />}
                  {isArchiving ? "Archiving..." : "Archive"}
                </button>
              </div>
            </div>

            <section aria-label="Application information">
              <dl>
                {application.jobLink && (
                  <DetailRow label="Job link">
                    {jobUrl ? <a href={jobUrl} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-center gap-1 break-all text-[#006D77] hover:underline">{application.jobLink}<ExternalLink size={13} className="shrink-0" aria-hidden="true" /></a> : application.jobLink}
                  </DetailRow>
                )}
                {application.location && <DetailRow label="Location">{application.location}</DetailRow>}
                {application.workType && <DetailRow label="Work type"><span className="capitalize">{application.workType}</span></DetailRow>}
                {application.source && <DetailRow label="Source">{sourceLabels[application.source] ?? application.source}</DetailRow>}
                {salary && <DetailRow label="Salary">{salary}</DetailRow>}
                {application.experienceYearsMin !== undefined && <DetailRow label="Experience">{application.experienceYearsMin} years minimum</DetailRow>}
                {formatDateTime(application.appliedAt, timezone) && <DetailRow label="Applied">{formatDateTime(application.appliedAt, timezone)}</DetailRow>}
                <DetailRow label="Created">{formatDateTime(application.createdAt, timezone) ?? "Date unavailable"}</DetailRow>
                <DetailRow label="Updated">{formatDateTime(application.updatedAt, timezone) ?? "Date unavailable"}</DetailRow>
              </dl>
            </section>

            {application.jobDescription?.trim() && (
              <section className="mt-6">
                <h3 className="text-sm font-semibold text-gray-900">Job description</h3>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-gray-600">{application.jobDescription}</p>
              </section>
            )}

            <section className="mt-6 rounded-xl border border-[#C9DEDF] bg-[#F4F9F9] p-4 sm:p-5" aria-labelledby="ai-job-match-heading">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 id="ai-job-match-heading" className="flex items-center gap-2 text-sm font-semibold text-gray-900">
                    <Sparkles size={17} className="text-[#006D77]" aria-hidden="true" /> AI Job Match
                  </h3>
                  <p className="mt-1 text-xs text-gray-500">Compare the skills in this job with your profile.</p>
                </div>
                <button
                  type="button"
                  onClick={() => void dispatch(analyzeApplicationMatchThunk(applicationId))}
                  disabled={aiAnalysisRequest?.status === "loading"}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#006D77] px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#005860] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#006D77] disabled:cursor-wait disabled:opacity-60"
                >
                  {aiAnalysisRequest?.status === "loading" ? <LoaderCircle size={15} className="animate-spin" aria-hidden="true" /> : <Sparkles size={15} aria-hidden="true" />}
                  {aiAnalysisRequest?.status === "loading" ? "Analyzing..." : application.aiMatch ? "Analyze again" : "Analyze job match"}
                </button>
              </div>

              <div className="mt-4 rounded-lg border border-white bg-white/80 px-3 py-3">
                {aiQuotaStatus === "loading" && !aiQuota ? (
                  <p className="flex items-center gap-2 text-xs text-gray-500" role="status"><LoaderCircle size={14} className="animate-spin" /> Loading monthly AI usage...</p>
                ) : aiQuota ? (
                  <>
                    <p className="text-sm font-semibold text-gray-800">{aiQuota.plan === "pro" ? "Pro" : "Free"} plan</p>
                    <p className="mt-1 text-xs text-gray-600">{aiQuota.used} / {aiQuota.limit} analyses used</p>
                    <p className="mt-1 text-xs font-medium text-[#006D77]">{aiQuota.remaining} remaining this month</p>
                  </>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-gray-500">{aiQuotaError?.message ?? "Monthly AI usage is unavailable."}</p>
                    <button type="button" onClick={() => void dispatch(fetchAiUsageThunk())} className="text-xs font-semibold text-[#006D77] hover:underline">Try again</button>
                  </div>
                )}
              </div>

              {aiAnalysisRequest?.status === "failed" && aiAnalysisRequest.error && (
                <div className="mt-3 rounded-lg border border-red-100 bg-red-50 px-3 py-3" role="alert">
                  <p className="text-sm font-medium text-red-800">{aiAnalysisRequest.error.message}</p>
                  {aiAnalysisRequest.error.code === "JOB_DESCRIPTION_REQUIRED" && <p className="mt-1 text-xs text-red-700">Add a job description to this application, then try again.</p>}
                  {aiAnalysisRequest.error.code === "USER_SKILLS_REQUIRED" && <p className="mt-1 text-xs text-red-700">Add your skills in <Link to="/settings" className="font-semibold underline">Settings</Link> before analyzing a match.</p>}
                  {aiAnalysisRequest.error.code === "AI_QUOTA_EXCEEDED" && <p className="mt-1 text-xs text-red-700">Your monthly allowance has been used. You can analyze again when the allowance renews.</p>}
                </div>
              )}

              {application.aiMatch ? (
                <div className="mt-4">
                  <div className="flex flex-wrap items-end justify-between gap-2">
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Match score</p>
                      <p className="mt-1 text-3xl font-bold tracking-tight text-[#006D77]">{application.aiMatch.score}%</p>
                    </div>
                    <div className="text-right">
                      {aiAnalysisCached && <p className="mb-1 inline-flex items-center gap-1 rounded-full bg-[#E6F1F1] px-2 py-1 text-xs font-medium text-[#006D77]"><Check size={12} /> Cached result</p>}
                      <p className="text-xs text-gray-500">Last analyzed {formatDateTime(application.aiMatch.analyzedAt, timezone) ?? "Date unavailable"}</p>
                    </div>
                  </div>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <div className="rounded-lg border border-emerald-100 bg-emerald-50/60 p-3">
                      <h4 className="text-xs font-semibold uppercase tracking-wide text-emerald-800">Matched skills</h4>
                      {application.aiMatch.matchedSkills.length ? <ul className="mt-2 flex flex-wrap gap-1.5">{application.aiMatch.matchedSkills.map((skill) => <li key={skill} className="rounded-full bg-white px-2.5 py-1 text-xs font-medium text-emerald-800">{skill}</li>)}</ul> : <p className="mt-2 text-xs text-emerald-800">No required skills matched.</p>}
                    </div>
                    <div className="rounded-lg border border-amber-100 bg-amber-50/60 p-3">
                      <h4 className="text-xs font-semibold uppercase tracking-wide text-amber-800">Missing skills</h4>
                      {application.aiMatch.missingSkills.length ? <ul className="mt-2 flex flex-wrap gap-1.5">{application.aiMatch.missingSkills.map((skill) => <li key={skill} className="rounded-full bg-white px-2.5 py-1 text-xs font-medium text-amber-800">{skill}</li>)}</ul> : <p className="mt-2 text-xs text-amber-800">No missing required skills.</p>}
                    </div>
                  </div>
                </div>
              ) : aiAnalysisRequest?.status !== "loading" && aiAnalysisRequest?.status !== "failed" ? (
                <p className="mt-4 rounded-lg border border-dashed border-[#B9D4D5] bg-white/60 px-3 py-3 text-sm text-gray-600">Run an analysis to see how your profile skills align with this job.</p>
              ) : null}
            </section>

            {application.offer && Object.values(application.offer).some((value) => value !== undefined && value !== "") && (
              <section className="mt-6 rounded-xl border border-gray-200 bg-gray-50/70 p-4">
                <h3 className="text-sm font-semibold text-gray-900">Offer details</h3>
                <dl className="mt-2">
                  {application.offer.fixedPay !== undefined && <DetailRow label="Fixed pay">{formatMoney(application.offer.fixedPay, application.salaryCurrency)}</DetailRow>}
                  {application.offer.variablePay !== undefined && <DetailRow label="Variable pay">{formatMoney(application.offer.variablePay, application.salaryCurrency)}</DetailRow>}
                  {application.offer.joiningBonus !== undefined && <DetailRow label="Joining bonus">{formatMoney(application.offer.joiningBonus, application.salaryCurrency)}</DetailRow>}
                  {application.offer.noticePeriodDays !== undefined && <DetailRow label="Notice period">{application.offer.noticePeriodDays} days</DetailRow>}
                  {application.offer.joiningDate && <DetailRow label="Joining date">{formatDateTime(application.offer.joiningDate, timezone) ?? application.offer.joiningDate}</DetailRow>}
                  {application.offer.notes?.trim() && <DetailRow label="Offer notes">{application.offer.notes}</DetailRow>}
                </dl>
              </section>
            )}

            <section className="mt-7 border-t border-gray-100 pt-5" aria-labelledby="application-resume-heading">
              <h3 id="application-resume-heading" className="text-sm font-semibold text-gray-900">Resume</h3>
              {application.resumeId ? (
                <div className="mt-3 rounded-xl border border-gray-200 bg-gray-50/70 p-4">
                  <p className="truncate text-sm font-semibold text-gray-800">{linkedResume?.title ?? "Linked resume"}</p>
                  <p className="mt-1 truncate text-xs text-gray-500">{linkedResume?.originalName ?? "Resume details loading…"}</p>
                  {linkedResume?.archivedAt && <p className="mt-2 text-xs font-medium text-amber-700">Archived resume — existing link retained</p>}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" onClick={() => void handleLinkedResumeDownload()} disabled={isDownloadingResume} className="inline-flex items-center gap-1.5 rounded-lg bg-[#006D77] px-3 py-2 text-sm font-semibold text-white hover:bg-[#005860] disabled:opacity-50">
                      {isDownloadingResume ? <LoaderCircle size={14} className="animate-spin" /> : <ExternalLink size={14} />}
                      Download
                    </button>
                    <button type="button" onClick={() => void handleResumeUnlink()} disabled={isLinkingResume} className="rounded-lg border border-gray-200 px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-white disabled:opacity-50">
                      {isLinkingResume ? "Saving…" : "Unlink"}
                    </button>
                  </div>
                </div>
              ) : <p className="mt-2 text-sm text-gray-500">No resume linked.</p>}
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <select
                  aria-label="Choose an active resume"
                  value={resumeChoice}
                  onChange={(event) => setResumeChoice(event.target.value)}
                  disabled={isLinkingResume || resumeListStatus === "loading"}
                  className="min-w-0 flex-1 rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-700 outline-none focus:border-[#006D77] focus:ring-2 focus:ring-[#006D77]/15 disabled:bg-gray-50"
                >
                  <option value="">Select an active resume</option>
                  {application.resumeId && !activeResumes.some((resume) => resume._id === application.resumeId) && (
                    <option value={application.resumeId}>{linkedResume?.title ?? "Current linked resume"}{linkedResume?.archivedAt ? " (archived)" : ""}</option>
                  )}
                  {activeResumes.map((resume) => <option key={resume._id} value={resume._id}>{resume.title}</option>)}
                </select>
                <button type="button" onClick={() => void handleResumeLink()} disabled={!resumeChoice || resumeChoice === application.resumeId || isLinkingResume} className="rounded-lg border border-[#B9D4D5] px-3 py-2.5 text-sm font-semibold text-[#006D77] hover:bg-[#E6F1F1] disabled:cursor-not-allowed disabled:opacity-50">
                  {isLinkingResume ? "Saving…" : "Link resume"}
                </button>
              </div>
              {resumeListStatus === "failed" && <p className="mt-2 text-xs text-gray-500">Could not load active resumes. Try again from the Resume Library.</p>}
            </section>

            <section className="mt-7 border-t border-gray-100 pt-5" aria-labelledby="application-notes-heading">
              <div className="flex items-center justify-between gap-3">
                <h3 id="application-notes-heading" className="text-sm font-semibold text-gray-900">Notes</h3>
                <span className="text-xs text-gray-500">{notes.length} / 30</span>
              </div>
              <div className="mt-3">
                <label htmlFor="application-note-draft" className="sr-only">Write a note</label>
                <textarea
                  id="application-note-draft"
                  value={noteDraft}
                  onChange={(event) => setNoteDraft(event.target.value.slice(0, 2_000))}
                  maxLength={2_000}
                  rows={3}
                  placeholder="Add an update or reminder…"
                  disabled={isAddingNote || notes.length >= 30}
                  className="w-full resize-y rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-800 outline-none transition focus:border-[#006D77] focus:ring-2 focus:ring-[#006D77]/15 disabled:bg-gray-50"
                />
                <div className="mt-2 flex items-center justify-between gap-3">
                  <span className="text-xs text-gray-400">{noteDraft.length} / 2,000 characters</span>
                  <button
                    type="button"
                    onClick={() => void handleAddNote()}
                    disabled={isAddingNote || notes.length >= 30 || !noteDraft.trim()}
                    className="rounded-lg bg-[#006D77] px-3 py-2 text-sm font-semibold text-white hover:bg-[#005860] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isAddingNote ? "Adding…" : "Add note"}
                  </button>
                </div>
                {notes.length >= 30 && <p className="mt-2 text-xs text-amber-700">This application has reached its 30-note limit.</p>}
              </div>
              {notes.length === 0 ? (
                <p className="mt-4 rounded-lg bg-gray-50 px-4 py-3 text-sm text-gray-500">No notes yet.</p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {[...notes].sort((left, right) => {
                    const leftTime = left.createdAt ? new Date(left.createdAt).getTime() : Number.NaN;
                    const rightTime = right.createdAt ? new Date(right.createdAt).getTime() : Number.NaN;
                    if (Number.isFinite(leftTime) && Number.isFinite(rightTime)) return rightTime - leftTime;
                    if (Number.isFinite(leftTime) !== Number.isFinite(rightTime)) return Number.isFinite(leftTime) ? -1 : 1;
                    return right._id.localeCompare(left._id);
                  }).map((note) => (
                    <li key={note._id} className="rounded-xl border border-gray-200 p-3">
                      <div className="flex items-start justify-between gap-3">
                        <p className="min-w-0 whitespace-pre-wrap break-words text-sm leading-5 text-gray-700">{note.content}</p>
                        <button
                          type="button"
                          aria-label="Delete note"
                          title="Delete note"
                          onClick={() => setConfirmation({ kind: "note", id: note._id })}
                          disabled={isDeletingNote || isAddingNote}
                          className="shrink-0 rounded-md p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <Trash2 size={15} aria-hidden="true" />
                        </button>
                      </div>
                      <p className="mt-2 text-xs text-gray-400">{formatDateTime(note.createdAt, timezone) ?? "Date unavailable"}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="mt-7 border-t border-gray-100 pt-5" aria-labelledby="application-contacts-heading">
              <div className="flex items-center justify-between gap-3">
                <h3 id="application-contacts-heading" className="text-sm font-semibold text-gray-900">Contacts</h3>
                <span className="text-xs text-gray-500">{contacts.length} / 10</span>
              </div>
              <form onSubmit={contactForm.handleSubmit(handleAddContact)} className="mt-3 rounded-xl bg-gray-50/80 p-3 sm:p-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label htmlFor="contact-name" className="mb-1 block text-xs font-medium text-gray-600">Name <span className="text-red-500">*</span></label>
                    <input id="contact-name" {...contactForm.register("name")} disabled={isAddingContact || contacts.length >= 10} className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#006D77] focus:ring-2 focus:ring-[#006D77]/15 disabled:bg-gray-100" placeholder="Jane Smith" />
                    {contactForm.formState.errors.name && <p className="mt-1 text-xs text-red-600">{contactForm.formState.errors.name.message}</p>}
                  </div>
                  <div>
                    <label htmlFor="contact-role" className="mb-1 block text-xs font-medium text-gray-600">Role / Designation</label>
                    <input id="contact-role" {...contactForm.register("role")} disabled={isAddingContact || contacts.length >= 10} className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#006D77] focus:ring-2 focus:ring-[#006D77]/15 disabled:bg-gray-100" placeholder="Recruiter" />
                    {contactForm.formState.errors.role && <p className="mt-1 text-xs text-red-600">{contactForm.formState.errors.role.message}</p>}
                  </div>
                  <div>
                    <label htmlFor="contact-email" className="mb-1 block text-xs font-medium text-gray-600">Email</label>
                    <input id="contact-email" type="email" {...contactForm.register("email")} disabled={isAddingContact || contacts.length >= 10} className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#006D77] focus:ring-2 focus:ring-[#006D77]/15 disabled:bg-gray-100" placeholder="jane@example.com" />
                    {contactForm.formState.errors.email && <p className="mt-1 text-xs text-red-600">{contactForm.formState.errors.email.message}</p>}
                  </div>
                  <div>
                    <label htmlFor="contact-phone" className="mb-1 block text-xs font-medium text-gray-600">Phone</label>
                    <input id="contact-phone" type="tel" {...contactForm.register("phone")} disabled={isAddingContact || contacts.length >= 10} className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#006D77] focus:ring-2 focus:ring-[#006D77]/15 disabled:bg-gray-100" placeholder="Phone number" />
                    {contactForm.formState.errors.phone && <p className="mt-1 text-xs text-red-600">{contactForm.formState.errors.phone.message}</p>}
                  </div>
                  <div>
                    <label htmlFor="contact-linkedin" className="mb-1 block text-xs font-medium text-gray-600">LinkedIn URL</label>
                    <input id="contact-linkedin" type="url" {...contactForm.register("linkedinUrl")} disabled={isAddingContact || contacts.length >= 10} className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#006D77] focus:ring-2 focus:ring-[#006D77]/15 disabled:bg-gray-100" placeholder="https://www.linkedin.com/in/name" />
                    {contactForm.formState.errors.linkedinUrl && <p className="mt-1 text-xs text-red-600">{contactForm.formState.errors.linkedinUrl.message}</p>}
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between gap-3">
                  {contacts.length >= 10 ? <p className="text-xs text-amber-700">This application has reached its 10-contact limit.</p> : <span />}
                  <button type="submit" disabled={isAddingContact || contacts.length >= 10} className="rounded-lg bg-[#006D77] px-3 py-2 text-sm font-semibold text-white hover:bg-[#005860] disabled:cursor-not-allowed disabled:opacity-50">
                    {isAddingContact ? "Adding…" : "Add contact"}
                  </button>
                </div>
              </form>
              {contacts.length === 0 ? (
                <p className="mt-4 rounded-lg bg-gray-50 px-4 py-3 text-sm text-gray-500">No contacts yet.</p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {contacts.map((contact) => (
                    <li key={contact._id} className="rounded-xl border border-gray-200 p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-medium text-gray-800">{contact.name}</p>
                          {contact.role && <p className="mt-0.5 text-sm text-gray-500">{contact.role}</p>}
                          {contact.email && <a className="mt-2 block break-all text-sm text-[#006D77] hover:underline" href={`mailto:${contact.email}`}>{contact.email}</a>}
                          {contact.phone && <a className="mt-1 block text-sm text-[#006D77] hover:underline" href={`tel:${contact.phone}`}>{contact.phone}</a>}
                          {contact.linkedinUrl && <a className="mt-1 block break-all text-sm text-[#006D77] hover:underline" href={safeJobUrl(contact.linkedinUrl) ?? undefined} target="_blank" rel="noreferrer">LinkedIn profile</a>}
                          {contact.notes?.trim() && <p className="mt-2 whitespace-pre-wrap text-sm text-gray-600">{contact.notes}</p>}
                        </div>
                        <button type="button" aria-label={`Delete ${contact.name}`} title="Delete contact" onClick={() => setConfirmation({ kind: "contact", id: contact._id })} disabled={isDeletingContact || isAddingContact} className="shrink-0 rounded-md p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-50">
                          <Trash2 size={15} aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section ref={eventsSectionRef} className="mt-7 scroll-mt-4 border-t border-gray-100 pt-5" aria-labelledby="application-events-heading">
              <div className="flex items-center justify-between gap-3">
                <h3 id="application-events-heading" className="text-sm font-semibold text-gray-900">Events</h3>
                <button type="button" onClick={() => { setEditingEvent(null); setEventDialogOpen(true); }} className="inline-flex items-center gap-1.5 rounded-lg border border-[#B9D4D5] px-3 py-2 text-sm font-semibold text-[#006D77] hover:bg-[#E6F1F1]">
                  <Plus size={15} aria-hidden="true" /> Add event
                </button>
              </div>
              {eventsApplicationId !== applicationId || eventsStatus === "loading" ? (
                <div className="mt-3 flex items-center gap-2 py-3 text-sm text-gray-500" role="status"><LoaderCircle className="h-4 w-4 animate-spin text-[#006D77]" aria-hidden="true" /> Loading events…</div>
              ) : eventsStatus === "failed" ? (
                <div className="mt-3 rounded-lg border border-red-100 bg-red-50/50 p-3" role="alert">
                  <p className="text-sm text-red-700">{eventsError?.message ?? "Could not load events."}</p>
                  <button type="button" onClick={() => { void dispatch(fetchEventsByApplicationThunk(applicationId)); }} className="mt-2 text-sm font-semibold text-[#006D77] hover:underline">Try again</button>
                </div>
              ) : applicationEvents.length === 0 ? (
                <p className="mt-3 rounded-lg bg-gray-50 px-4 py-3 text-sm text-gray-500">No events yet. Add an interview or assessment to keep it with this application.</p>
              ) : (
                <ul className="mt-3 space-y-3">
                  {applicationEvents.map((event) => (
                    <li key={event._id} className="rounded-xl border border-gray-200 p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-medium text-gray-800">{event.title}</p>
                          <p className="mt-0.5 text-xs capitalize text-gray-500">{event.type.replaceAll("_", " ")}</p>
                          <p className="mt-2 text-sm text-gray-600">{formatDateTime(event.scheduledAt, timezone) ?? "Date unavailable"}</p>
                          {event.mode && <p className="mt-1 text-sm capitalize text-gray-600">{event.mode}</p>}
                          {event.link && <a href={safeJobUrl(event.link) ?? undefined} target="_blank" rel="noreferrer" className="mt-1 block break-all text-sm text-[#006D77] hover:underline">Meeting link</a>}
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button type="button" aria-label={`Edit ${event.title}`} title="Edit event" onClick={() => { setEditingEvent(event); setEventDialogOpen(true); }} disabled={isSavingEvent || isDeletingEvent} className="rounded-md p-1.5 text-gray-400 hover:bg-gray-100 hover:text-[#006D77] disabled:opacity-50"><Pencil size={15} aria-hidden="true" /></button>
                          <button type="button" aria-label={`Delete ${event.title}`} title="Delete event" onClick={() => setConfirmation({ kind: "event", id: event._id })} disabled={isSavingEvent || isDeletingEvent} className="rounded-md p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"><Trash2 size={15} aria-hidden="true" /></button>
                        </div>
                      </div>
                      <div className="mt-3 flex items-center justify-between gap-3 border-t border-gray-100 pt-3">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${event.status === "scheduled" ? "bg-blue-50 text-blue-700" : event.status === "completed" ? "bg-green-50 text-green-700" : "bg-gray-100 text-gray-600"}`}>{event.status}</span>
                        <label className="flex items-center gap-2 text-xs font-medium text-gray-500">
                          Change status
                          <select aria-label={`Status for ${event.title}`} value={event.status} disabled={isSavingEvent || isDeletingEvent} onChange={(changeEvent) => void handleEventStatusChange(event, changeEvent.target.value as EventStatus)} className="rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-xs text-gray-700 outline-none focus:border-[#006D77] disabled:bg-gray-50">
                            {EVENT_STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
                          </select>
                        </label>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="mt-7 border-t border-gray-100 pt-5" aria-labelledby="application-timeline-heading">
              <h3 id="application-timeline-heading" className="mb-4 text-sm font-semibold text-gray-900">Timeline</h3>
              {historyStatus === "failed" ? (
                <div className="rounded-lg border border-red-100 bg-red-50/50 p-3" role="alert">
                  <p className="text-sm text-red-700">{historyError?.message ?? "Could not load application history."}</p>
                  <button type="button" onClick={() => { historyRequestStarted.current = false; void loadHistory(); }} className="mt-2 text-sm font-semibold text-[#006D77] hover:underline">Try again</button>
                </div>
              ) : !historyComplete || historyStatus !== "succeeded" || historyApplicationId !== applicationId ? (
                <div className="flex items-center gap-2 py-3 text-sm text-gray-500" role="status"><LoaderCircle className="h-4 w-4 animate-spin text-[#006D77]" /> Loading timeline…</div>
              ) : (
                <ApplicationTimeline entries={timelineEntries} timezone={timezone} />
              )}
            </section>
            <section className="mt-8 border-t border-red-100 pt-5">
              <h3 className="text-sm font-semibold text-red-700">Danger zone</h3>
              <p className="mt-1 max-w-lg text-sm text-gray-500">Permanently remove this application and all of its stage history.</p>
              <button
                type="button"
                onClick={() => setConfirmation("delete")}
                disabled={isDeleting || isArchiving}
                className="mt-3 rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-700 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Delete permanently
              </button>
            </section>
          </div>
        )}
      </aside>
      {confirmation === "archive" && (
        <ConfirmationDialog
          title="Archive this application?"
          description="Archiving removes this application from the active board but preserves its data. You can restore it later."
          confirmLabel="Archive Application"
          busy={isArchiving}
          onCancel={() => setConfirmation(null)}
          onConfirm={handleArchive}
        />
      )}
      {confirmation === "delete" && (
        <ConfirmationDialog
          title="Delete this application permanently?"
          description="This permanently removes the application and its stage history. This action cannot be undone."
          confirmLabel="Delete Permanently"
          destructive
          busy={isDeleting}
          onCancel={() => setConfirmation(null)}
          onConfirm={handleDelete}
        />
      )}
      {confirmation && typeof confirmation !== "string" && confirmation.kind === "note" && (
        <ConfirmationDialog
          title="Delete this note?"
          description="This note will be permanently removed from the application."
          confirmLabel="Delete Note"
          destructive
          busy={isDeletingNote}
          onCancel={() => setConfirmation(null)}
          onConfirm={() => handleDeleteNote(confirmation.id)}
        />
      )}
      {confirmation && typeof confirmation !== "string" && confirmation.kind === "contact" && (
        <ConfirmationDialog
          title="Delete this contact?"
          description="This contact will be permanently removed from the application."
          confirmLabel="Delete Contact"
          destructive
          busy={isDeletingContact}
          onCancel={() => setConfirmation(null)}
          onConfirm={() => handleDeleteContact(confirmation.id)}
        />
      )}
      {confirmation && typeof confirmation !== "string" && confirmation.kind === "event" && (
        <ConfirmationDialog
          title="Delete this event?"
          description="This event will be permanently removed from the application."
          confirmLabel="Delete Event"
          destructive
          busy={isDeletingEvent}
          onCancel={() => setConfirmation(null)}
          onConfirm={() => handleDeleteEvent(confirmation.id)}
        />
      )}
      {eventDialogOpen && (
        <EventFormDialog
          key={editingEvent?._id ?? "new-event"}
          applicationId={applicationId}
          event={editingEvent ?? undefined}
          busy={isSavingEvent}
          onClose={() => { setEventDialogOpen(false); setEditingEvent(null); }}
          onSave={handleSaveEvent}
        />
      )}
    </div>
  );
}

export default ApplicationDetailPanel;
