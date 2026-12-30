import { useEffect } from "react";
import { X } from "lucide-react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { uploadResumeThunk } from "../../features/resumes/resumes.thunks";
import { toast } from "react-hot-toast";

const maxFileSize = 2 * 1024 * 1024;
const allowedTypes: Record<string, string[]> = {
  pdf: ["application/pdf"],
  doc: ["application/msword"],
  docx: ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
};

const isSupportedResumeFile = (file: File): boolean => {
  const extension = file.name.split(".").pop()?.toLowerCase();
  if (!extension || !(extension in allowedTypes)) return false;
  return !file.type || allowedTypes[extension].includes(file.type);
};

const uploadSchema = z.object({
  title: z.string().trim().min(1, "Resume title is required.").max(200, "Title must be 200 characters or fewer."),
  file: z.custom<FileList>((value) => typeof FileList !== "undefined" && value instanceof FileList, "Choose a PDF, DOC, or DOCX file.")
    .refine((files) => files.length > 0, "Choose a PDF, DOC, or DOCX file.")
    .transform((files) => files[0])
    .refine((file) => file.size <= maxFileSize, "File must be 2 MB or smaller.")
    .refine(isSupportedResumeFile, "Choose a valid PDF, DOC, or DOCX file."),
});

type UploadFormInput = z.input<typeof uploadSchema>;
type UploadFormValues = z.output<typeof uploadSchema>;

interface ResumeUploadDialogProps { onClose: () => void }

function ResumeUploadDialog({ onClose }: ResumeUploadDialogProps) {
  const dispatch = useAppDispatch();
  const isUploading = useAppSelector((state) => state.resumes.mutations.upload.status === "loading");
  const form = useForm<UploadFormInput, unknown, UploadFormValues>({
    resolver: zodResolver(uploadSchema),
    defaultValues: { title: "" },
  });
  const selectedFile = form.watch("file")?.[0];

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isUploading) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isUploading, onClose]);

  const submit = async (values: UploadFormValues) => {
    try {
      await dispatch(uploadResumeThunk({ title: values.title.trim(), file: values.file })).unwrap();
      toast.success("Resume uploaded.");
      onClose();
    } catch (error) {
      const problem = error as { message?: string; code?: string; status?: number };
      const message = problem.code === "RESUME_TITLE_EXISTS"
        ? "You already have a resume with this title. Choose another title."
        : problem.status === 413
          ? "This file is larger than the 2 MB upload limit."
          : problem.message ?? "Could not upload this resume. Please try again.";
      toast.error(message);
    }
  };

  const fileRegistration = form.register("file");

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-gray-950/40 p-0 sm:items-center sm:p-5" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !isUploading) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="resume-upload-title" className="w-full max-w-lg rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl sm:p-7">
        <header className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 id="resume-upload-title" className="text-lg font-semibold text-gray-900">Upload a resume</h2>
            <p className="mt-1 text-sm text-gray-500">PDF, DOC, or DOCX, up to 2 MB.</p>
          </div>
          <button type="button" aria-label="Close upload dialog" onClick={onClose} disabled={isUploading} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 disabled:opacity-50"><X size={19} /></button>
        </header>
        <form className="space-y-4" onSubmit={form.handleSubmit(submit)} noValidate>
          <div>
            <label htmlFor="resume-title" className="mb-1.5 block text-sm font-medium text-[#042129]">Resume title</label>
            <input id="resume-title" maxLength={200} placeholder="Software Engineer Resume" {...form.register("title")} className="w-full rounded-lg border border-[#CBD5D7] bg-white px-4 py-3 text-sm outline-none focus:border-[#006D77] focus:ring-2 focus:ring-[#006D77]/20" />
            {form.formState.errors.title && <p className="mt-1 text-xs text-red-600">{form.formState.errors.title.message}</p>}
          </div>
          <div>
            <label htmlFor="resume-file" className="mb-1.5 block text-sm font-medium text-[#042129]">File</label>
            <input id="resume-file" type="file" accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" disabled={isUploading} {...fileRegistration} onChange={async (event) => { await fileRegistration.onChange(event); await form.trigger("file"); }} className="block w-full rounded-lg border border-[#CBD5D7] bg-white px-3 py-2.5 text-sm text-gray-600 file:mr-3 file:rounded-md file:border-0 file:bg-[#E6F1F1] file:px-3 file:py-2 file:text-xs file:font-semibold file:text-[#006D77]" />
            <p className="mt-1 text-xs text-gray-500">PDF, DOC, or DOCX. Maximum file size: 2 MB.</p>
            {selectedFile && <p className="mt-1 break-all text-xs font-medium text-gray-700">Selected file: {selectedFile.name}</p>}
            {form.formState.errors.file && <p className="mt-1 text-xs text-red-600">{form.formState.errors.file.message}</p>}
          </div>
          <div className="flex flex-col-reverse gap-2 border-t border-gray-100 pt-4 sm:flex-row sm:justify-end">
            <button type="button" onClick={onClose} disabled={isUploading} className="rounded-lg border border-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50">Cancel</button>
            <button type="submit" disabled={isUploading || form.formState.isSubmitting} className="rounded-lg bg-[#006D77] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#005860] disabled:cursor-not-allowed disabled:opacity-50">{isUploading || form.formState.isSubmitting ? "Uploading…" : "Upload resume"}</button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default ResumeUploadDialog;
