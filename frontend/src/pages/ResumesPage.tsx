import { useEffect, useState } from "react";
import { Archive, Download, FileText, LoaderCircle, Plus, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "react-hot-toast";
import { useAppDispatch, useAppSelector } from "../app/hooks";
import ConfirmationDialog from "../components/applications/ConfirmationDialog";
import ResumeUploadDialog from "../components/resumes/ResumeUploadDialog";
import { archiveResumeThunk, deleteResumeThunk, downloadResumeThunk, fetchResumesThunk } from "../features/resumes/resumes.thunks";
import { clearResumeDownload } from "../features/resumes/resumes.slice";
import type { ResumeMetadata } from "../features/resumes/resumes.types";

const formatDate = (value: string): string => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(date);
};

const formatSize = (size: number): string => size < 1024 * 1024
  ? `${Math.max(1, Math.round(size / 1024))} KB`
  : `${(size / (1024 * 1024)).toFixed(1)} MB`;

function ResumesPage() {
  const dispatch = useAppDispatch();
  const resumes = useAppSelector((state) => state.resumes.items);
  const listStatus = useAppSelector((state) => state.resumes.listStatus);
  const listError = useAppSelector((state) => state.resumes.listError);
  const isDownloading = useAppSelector((state) => state.resumes.downloadStatus === "loading");
  const isArchiving = useAppSelector((state) => state.resumes.mutations.archive.status === "loading");
  const isDeleting = useAppSelector((state) => state.resumes.mutations.delete.status === "loading");
  const [showUpload, setShowUpload] = useState(false);
  const [resumeToDelete, setResumeToDelete] = useState<ResumeMetadata | null>(null);

  useEffect(() => { void dispatch(fetchResumesThunk()); }, [dispatch]);

  const download = async (resume: ResumeMetadata) => {
    try {
      const result = await dispatch(downloadResumeThunk(resume._id)).unwrap();
      window.open(result.download.url, "_blank", "noopener,noreferrer");
    } catch (error) {
      const problem = error as { message?: string };
      toast.error(problem.message ?? "Could not prepare this resume download.");
    } finally {
      dispatch(clearResumeDownload());
    }
  };

  const archive = async (resume: ResumeMetadata) => {
    try {
      await dispatch(archiveResumeThunk(resume._id)).unwrap();
      toast.success("Resume archived.");
    } catch (error) {
      const problem = error as { message?: string };
      toast.error(problem.message ?? "Could not archive this resume.");
    }
  };

  const remove = async () => {
    if (!resumeToDelete || isDeleting) return;
    try {
      await dispatch(deleteResumeThunk(resumeToDelete._id)).unwrap();
      setResumeToDelete(null);
      toast.success("Resume permanently deleted.");
    } catch (error) {
      const problem = error as { message?: string; code?: string };
      toast.error(problem.code === "RESUME_IN_USE"
        ? "This resume is still linked to an application. Unlink it before deleting the resume."
        : problem.message ?? "Could not delete this resume.");
    }
  };

  const retry = () => { void dispatch(fetchResumesThunk()); };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-sm font-medium text-[#006D77]"><FileText size={16} aria-hidden="true" /> Your documents</div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">Resume Library</h1>
          <p className="mt-1 text-sm text-gray-500">Keep your resumes ready to attach to an application.</p>
        </div>
        <button type="button" onClick={() => setShowUpload(true)} className="inline-flex items-center gap-2 rounded-lg bg-[#006D77] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#005860]"><Plus size={17} aria-hidden="true" /> Upload resume</button>
      </header>

      {listStatus === "loading" && resumes.length === 0 ? (
        <div className="flex min-h-56 items-center justify-center gap-3 rounded-2xl border border-gray-200 bg-white text-sm text-gray-500" role="status"><LoaderCircle className="h-6 w-6 animate-spin text-[#006D77]" /> Loading resumes…</div>
      ) : listStatus === "failed" && resumes.length === 0 ? (
        <div className="rounded-2xl border border-red-100 bg-white px-6 py-10 text-center" role="alert">
          <p className="text-sm text-gray-600">{listError?.message ?? "Could not load your resumes."}</p>
          <button type="button" onClick={retry} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#006D77] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#005860]"><RefreshCw size={15} /> Try again</button>
        </div>
      ) : resumes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-12 text-center">
          <FileText className="mx-auto h-9 w-9 text-[#8BA9AB]" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-gray-900">Your library is empty</h2>
          <p className="mt-1 text-sm text-gray-500">Upload a resume to make it available when you apply.</p>
          <button type="button" onClick={() => setShowUpload(true)} className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#006D77] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#005860]"><Plus size={16} /> Upload resume</button>
        </div>
      ) : (
        <>
          {listStatus === "failed" && <div className="flex items-center justify-between gap-3 rounded-xl border border-red-100 bg-red-50/60 px-4 py-3 text-sm text-red-700" role="alert"><span>{listError?.message ?? "Could not refresh your resumes."}</span><button type="button" onClick={retry} className="shrink-0 font-semibold underline">Retry</button></div>}
          <ul className="grid gap-4 md:grid-cols-2">
            {resumes.map((resume) => (
            <li key={resume._id} className="rounded-2xl border border-gray-200 bg-white p-5 transition-colors hover:border-[#B9D4D5]">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E6F1F1] text-[#006D77]"><FileText size={19} aria-hidden="true" /></div>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-base font-semibold text-gray-900" title={resume.title}>{resume.title}</h2>
                  <p className="mt-1 truncate text-sm text-gray-600" title={resume.originalName}>{resume.originalName}</p>
                  <p className="mt-2 text-xs text-gray-400">{formatSize(resume.sizeBytes)} · Added {formatDate(resume.createdAt)}</p>
                </div>
              </div>
              <div className="mt-5 flex flex-wrap gap-2 border-t border-gray-100 pt-4">
                <button type="button" onClick={() => void download(resume)} disabled={isDownloading} className="inline-flex items-center gap-1.5 rounded-lg bg-[#006D77] px-3 py-2 text-sm font-semibold text-white hover:bg-[#005860] disabled:opacity-50"><Download size={15} /> Download</button>
                <button type="button" onClick={() => void archive(resume)} disabled={isArchiving || isDeleting} className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"><Archive size={15} /> Archive</button>
                <button type="button" onClick={() => setResumeToDelete(resume)} disabled={isDeleting || isArchiving} className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"><Trash2 size={15} /> Delete</button>
              </div>
            </li>
            ))}
          </ul>
        </>
      )}

      {showUpload && <ResumeUploadDialog onClose={() => setShowUpload(false)} />}
      {resumeToDelete && <ConfirmationDialog title="Delete this resume permanently?" description="This permanently removes the resume file and its library record. Applications linked to it must be unlinked first. This action cannot be undone." confirmLabel="Delete permanently" destructive busy={isDeleting} onCancel={() => setResumeToDelete(null)} onConfirm={remove} />}
    </div>
  );
}

export default ResumesPage;
