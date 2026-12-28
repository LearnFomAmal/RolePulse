import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { AlertCircle, Archive, ArrowLeft, ExternalLink, LoaderCircle, Pencil, RefreshCw, X } from "lucide-react";
import { toast } from "react-hot-toast";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { clearApplicationHistory, clearSelectedApplication } from "../../features/applications/applications.slice";
import { archiveApplicationThunk, deleteApplicationThunk, fetchApplicationHistoryThunk, fetchApplicationThunk, fetchApplicationsThunk } from "../../features/applications/applications.thunks";
import type { ApplicationStage, StageHistory } from "../../features/applications/applications.types";
import AddApplicationForm from "./AddApplicationForm";
import ConfirmationDialog from "./ConfirmationDialog";

interface ApplicationDetailPanelProps {
  applicationId: string;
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

const formatDate = (value: string | null | undefined): string | null => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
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

const DetailRow = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="grid gap-1 border-b border-gray-100 py-3 sm:grid-cols-[9rem_1fr] sm:gap-4">
    <dt className="text-xs font-medium uppercase tracking-wide text-gray-400">{label}</dt>
    <dd className="min-w-0 text-sm text-gray-700">{children}</dd>
  </div>
);

const HistoryTimeline = ({ items }: { items: StageHistory[] }) => {
  const history = [...items].sort((left, right) => {
    const timeDifference = new Date(left.movedAt).getTime() - new Date(right.movedAt).getTime();
    return timeDifference || left._id.localeCompare(right._id);
  });

  if (history.length === 0) {
    return <p className="rounded-lg bg-gray-50 px-4 py-3 text-sm text-gray-500">No stage changes recorded yet.</p>;
  }

  return (
    <ol className="ml-2 border-l border-[#B9D4D5]">
      {history.map((entry) => (
        <li key={entry._id} className="relative pb-5 pl-5 last:pb-0">
          <span className="absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#006D77] ring-1 ring-[#B9D4D5]" />
          <p className="text-sm font-medium text-gray-800">
            {entry.fromStage ? stageLabels[entry.fromStage] : "Created"}
            <span className="mx-1.5 text-gray-400">→</span>
            {stageLabels[entry.toStage]}
          </p>
          <p className="mt-1 text-xs text-gray-500">{formatDate(entry.movedAt) ?? "Date unavailable"}</p>
          <p className="mt-1 text-xs text-gray-400">
            {entry.via === "user" ? "Updated by you" : entry.via === "import" ? "Imported" : "System update"}
          </p>
          {entry.note && <p className="mt-2 rounded-md bg-gray-50 px-3 py-2 text-xs leading-5 text-gray-600">{entry.note}</p>}
        </li>
      ))}
    </ol>
  );
};

function ApplicationDetailPanel({ applicationId, onClose }: ApplicationDetailPanelProps) {
  const dispatch = useAppDispatch();
  const requestStarted = useRef(false);
  const historyRequestStarted = useRef(false);
  const archiveRequestLock = useRef(false);
  const deleteRequestLock = useRef(false);
  const [editing, setEditing] = useState(false);
  const [confirmation, setConfirmation] = useState<"archive" | "delete" | null>(null);
  const detailStatus = useAppSelector((state) => state.applications.detailStatus);
  const detailError = useAppSelector((state) => state.applications.detailError);
  const selectedApplication = useAppSelector((state) => state.applications.selectedApplication);
  const historyItems = useAppSelector((state) => state.applications.historyItems);
  const historyApplicationId = useAppSelector((state) => state.applications.historyApplicationId);
  const historyStatus = useAppSelector((state) => state.applications.historyStatus);
  const historyError = useAppSelector((state) => state.applications.historyError);
  const isArchiving = useAppSelector((state) => state.applications.mutations.archive.status === "loading");
  const isDeleting = useAppSelector((state) => state.applications.mutations.delete.status === "loading");

  const loadDetails = useCallback(() => {
    requestStarted.current = true;
    void dispatch(fetchApplicationThunk(applicationId));
  }, [applicationId, dispatch]);

  const loadHistory = useCallback(async () => {
    historyRequestStarted.current = true;
    let cursor: string | undefined;
    try {
      do {
        const result = await dispatch(
          fetchApplicationHistoryThunk({ applicationId, limit: 100, cursor })
        ).unwrap();
        cursor = result.data.page.nextCursor ?? undefined;
      } while (cursor);
    } catch {
      // The panel renders the history error from Redux.
    }
  }, [applicationId, dispatch]);

  const handleClose = useCallback(() => {
    dispatch(clearApplicationHistory());
    dispatch(clearSelectedApplication());
    onClose();
  }, [dispatch, onClose]);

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

  const application = selectedApplication?._id === applicationId ? selectedApplication : null;
  const salary = application && (application.salaryMin !== undefined || application.salaryMax !== undefined)
    ? `${application.salaryMin !== undefined ? formatMoney(application.salaryMin, application.salaryCurrency) : ""}${application.salaryMin !== undefined && application.salaryMax !== undefined ? " – " : ""}${application.salaryMax !== undefined ? formatMoney(application.salaryMax, application.salaryCurrency) : ""} / year`
    : null;
  const history = historyApplicationId === applicationId ? historyItems : [];
  const jobUrl = safeJobUrl(application?.jobLink);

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
              Loading application…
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
                  {isArchiving ? "Archiving…" : "Archive"}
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
                {formatDate(application.appliedAt) && <DetailRow label="Applied">{formatDate(application.appliedAt)}</DetailRow>}
                <DetailRow label="Created">{formatDate(application.createdAt) ?? "Date unavailable"}</DetailRow>
                <DetailRow label="Updated">{formatDate(application.updatedAt) ?? "Date unavailable"}</DetailRow>
              </dl>
            </section>

            {application.jobDescription?.trim() && (
              <section className="mt-6">
                <h3 className="text-sm font-semibold text-gray-900">Job description</h3>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-gray-600">{application.jobDescription}</p>
              </section>
            )}

            {application.offer && Object.values(application.offer).some((value) => value !== undefined && value !== "") && (
              <section className="mt-6 rounded-xl border border-gray-200 bg-gray-50/70 p-4">
                <h3 className="text-sm font-semibold text-gray-900">Offer details</h3>
                <dl className="mt-2">
                  {application.offer.fixedPay !== undefined && <DetailRow label="Fixed pay">{formatMoney(application.offer.fixedPay, application.salaryCurrency)}</DetailRow>}
                  {application.offer.variablePay !== undefined && <DetailRow label="Variable pay">{formatMoney(application.offer.variablePay, application.salaryCurrency)}</DetailRow>}
                  {application.offer.joiningBonus !== undefined && <DetailRow label="Joining bonus">{formatMoney(application.offer.joiningBonus, application.salaryCurrency)}</DetailRow>}
                  {application.offer.noticePeriodDays !== undefined && <DetailRow label="Notice period">{application.offer.noticePeriodDays} days</DetailRow>}
                  {application.offer.joiningDate && <DetailRow label="Joining date">{formatDate(application.offer.joiningDate) ?? application.offer.joiningDate}</DetailRow>}
                  {application.offer.notes?.trim() && <DetailRow label="Offer notes">{application.offer.notes}</DetailRow>}
                </dl>
              </section>
            )}

            <section className="mt-7 border-t border-gray-100 pt-5">
              <h3 className="mb-4 text-sm font-semibold text-gray-900">Stage history</h3>
              {historyStatus === "loading" && historyApplicationId !== applicationId && (
                <div className="flex items-center gap-2 py-3 text-sm text-gray-500" role="status"><LoaderCircle className="h-4 w-4 animate-spin" /> Loading history…</div>
              )}
              {historyStatus === "loading" && historyApplicationId === applicationId && <p className="mb-3 text-xs text-gray-400">Loading remaining history…</p>}
              {historyStatus === "failed" && (
                <div className="rounded-lg border border-red-100 bg-red-50/50 p-3" role="alert">
                  <p className="text-sm text-red-700">{historyError?.message ?? "Could not load stage history."}</p>
                  <button type="button" onClick={() => { historyRequestStarted.current = false; void loadHistory(); }} className="mt-2 text-sm font-semibold text-[#006D77] hover:underline">Try again</button>
                </div>
              )}
              {historyStatus === "succeeded" && historyApplicationId === applicationId && <HistoryTimeline items={history} />}
              {historyStatus === "idle" && <div className="flex items-center gap-2 py-3 text-sm text-gray-500" role="status"><LoaderCircle className="h-4 w-4 animate-spin" /> Loading history…</div>}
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
    </div>
  );
}

export default ApplicationDetailPanel;
