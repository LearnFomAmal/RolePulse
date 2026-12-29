import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "react-hot-toast";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import Input from "../ui/Input";
import type { Application, ApplicationStage, CreateApplicationPayload } from "../../features/applications/applications.types";
import { applicationFormSchema } from "../../features/applications/applications.schemas";
import type { ApplicationFormInput, ApplicationFormValues } from "../../features/applications/applications.schemas";
import { createApplicationThunk, updateApplicationThunk } from "../../features/applications/applications.thunks";
import { fetchResumeThunk, fetchResumesThunk } from "../../features/resumes/resumes.thunks";
import type { ResumeMetadata } from "../../features/resumes/resumes.types";

interface AddApplicationFormProps {
  application?: Application;
  initialStage?: ApplicationStage;
  onCancel: () => void;
  onSaved: () => void;
}

const optionalText = (value: string | undefined): string | undefined =>
  value?.trim() || undefined;

const toPayload = (
  values: ApplicationFormValues,
  keepEmptyText = false
): CreateApplicationPayload => ({
  company: values.company,
  jobTitle: values.jobTitle,
  stage: values.stage,
  jobLink: keepEmptyText ? values.jobLink?.trim() ?? "" : optionalText(values.jobLink),
  location: keepEmptyText ? values.location?.trim() ?? "" : optionalText(values.location),
  workType: values.workType,
  source: values.source,
  salaryMin: values.salaryMin,
  salaryMax: values.salaryMax,
  salaryCurrency: values.salaryCurrency,
  experienceYearsMin: values.experienceYearsMin,
  jobDescription: keepEmptyText
    ? values.jobDescription?.trim() ?? ""
    : optionalText(values.jobDescription),
  resumeId: values.resumeId ?? null,
});

function AddApplicationForm({
  application,
  initialStage = "wishlist",
  onCancel,
  onSaved,
}: AddApplicationFormProps) {
  const dispatch = useAppDispatch();
  const isSaving = useAppSelector((state) =>
    application
      ? state.applications.mutations.update.status === "loading"
      : state.applications.mutations.create.status === "loading"
  );
  const resumes = useAppSelector((state) => state.resumes.items);
  const resumeListStatus = useAppSelector((state) => state.resumes.listStatus);
  const [linkedResume, setLinkedResume] = useState<ResumeMetadata | null>(null);
  const form = useForm<ApplicationFormInput, unknown, ApplicationFormValues>({
    resolver: zodResolver(applicationFormSchema),
    defaultValues: {
      company: application?.company ?? "",
      jobTitle: application?.jobTitle ?? "",
      stage: application?.stage ?? initialStage,
      jobLink: application?.jobLink ?? "",
      location: application?.location ?? "",
      workType: application?.workType ?? "",
      source: application?.source ?? "",
      salaryMin: application?.salaryMin,
      salaryMax: application?.salaryMax,
      salaryCurrency: application?.salaryCurrency ?? "",
      experienceYearsMin: application?.experienceYearsMin,
      jobDescription: application?.jobDescription ?? "",
      resumeId: application?.resumeId ?? "",
    },
  });
  const errors = form.formState.errors;

  useEffect(() => {
    if (resumeListStatus === "idle" || resumeListStatus === "failed") {
      void dispatch(fetchResumesThunk());
    }
  }, [dispatch, resumeListStatus]);

  useEffect(() => {
    const resumeId = application?.resumeId;
    if (!resumeId) {
      setLinkedResume(null);
      return;
    }
    const activeResume = resumes.find((resume) => resume._id === resumeId);
    if (activeResume) {
      setLinkedResume(activeResume);
      return;
    }
    if (resumeListStatus === "idle" || resumeListStatus === "loading") return;
    let cancelled = false;
    void dispatch(fetchResumeThunk(resumeId)).unwrap()
      .then((resume) => { if (!cancelled) setLinkedResume(resume); })
      .catch(() => { if (!cancelled) setLinkedResume(null); });
    return () => { cancelled = true; };
  }, [application?.resumeId, dispatch, resumeListStatus, resumes]);

  const submit = async (values: ApplicationFormValues) => {
    try {
      if (application) {
        const payload = toPayload(values, true);
        const { stage: _stage, ...updatePayload } = payload;
        // An archived resume may remain linked to an existing application. Do not
        // re-send an unchanged archived ID through the ordinary update validator.
        if (updatePayload.resumeId === application.resumeId) delete updatePayload.resumeId;
        await dispatch(
          updateApplicationThunk({
            id: application._id,
            payload: updatePayload,
          })
        ).unwrap();
        toast.success("Application updated.");
      } else {
        const payload = toPayload(values);
        const result = await dispatch(createApplicationThunk(payload)).unwrap();
        toast.success(
          result.duplicateWarning.hasPossibleDuplicates
            ? "Application added. Similar applications were found."
            : "Application added to your board."
        );
      }
      onSaved();
    } catch (error) {
      toast.error(
        typeof error === "object" && error !== null && "message" in error && typeof error.message === "string"
          ? error.message
          : "Could not save this application. Please try again."
      );
    }
  };

  const numberOptions = {
    setValueAs: (value: string) => (value === "" ? undefined : Number(value)),
  };

  return (
    <form className="space-y-5" onSubmit={form.handleSubmit(submit)} noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          id="application-company"
          label="Company *"
          placeholder="Company name"
          maxLength={200}
          error={errors.company?.message}
          {...form.register("company")}
        />
        <Input
          id="application-job-title"
          label="Job title *"
          placeholder="Role title"
          maxLength={200}
          error={errors.jobTitle?.message}
          {...form.register("jobTitle")}
        />

        {!application && (
          <div className="space-y-2">
            <label htmlFor="application-stage" className="block text-sm font-medium text-[#042129]">
              Stage
            </label>
            <select
              id="application-stage"
              className="w-full rounded-lg border border-[#CBD5D7] bg-white px-4 py-3 text-sm text-[#042129] outline-none focus:border-[#006D77] focus:ring-2 focus:ring-[#006D77]/20"
              {...form.register("stage")}
            >
              <option value="wishlist">Wishlist</option>
              <option value="applied">Applied</option>
              <option value="oa">Online Assessment</option>
              <option value="interview">Interview</option>
              <option value="offer">Offer</option>
              <option value="accepted">Accepted</option>
              <option value="declined">Declined</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>
        )}
        <div className="space-y-2 sm:col-span-2">
          <label htmlFor="application-resume" className="block text-sm font-medium text-[#042129]">Resume</label>
          <select
            id="application-resume"
            className="w-full rounded-lg border border-[#CBD5D7] bg-white px-4 py-3 text-sm text-[#042129] outline-none focus:border-[#006D77] focus:ring-2 focus:ring-[#006D77]/20"
            {...form.register("resumeId")}
          >
            <option value="">No resume linked</option>
            {application?.resumeId && !resumes.some((resume) => resume._id === application.resumeId) && (
              <option value={application.resumeId}>
                {linkedResume?.title ?? "Current linked resume"}{linkedResume?.archivedAt ? " (archived)" : ""}
              </option>
            )}
            {resumes.map((resume) => <option key={resume._id} value={resume._id}>{resume.title}</option>)}
          </select>
          {application?.resumeId && linkedResume?.archivedAt && (
            <p className="text-xs text-amber-700">This resume is archived. Keep it linked, unlink it, or choose an active resume.</p>
          )}
          {resumeListStatus === "failed" && <p className="text-xs text-gray-500">Could not load active resumes. You can still save the application.</p>}
        </div>
        <Input
          id="application-job-link"
          label="Job link"
          type="url"
          placeholder="https://"
          maxLength={2048}
          error={errors.jobLink?.message}
          {...form.register("jobLink")}
        />
        <Input
          id="application-location"
          label="Location"
          placeholder="City or region"
          maxLength={200}
          error={errors.location?.message}
          {...form.register("location")}
        />
        <div className="space-y-2">
          <label htmlFor="application-work-type" className="block text-sm font-medium text-[#042129]">
            Work type
          </label>
          <select
            id="application-work-type"
            className="w-full rounded-lg border border-[#CBD5D7] bg-white px-4 py-3 text-sm text-[#042129] outline-none focus:border-[#006D77] focus:ring-2 focus:ring-[#006D77]/20"
            {...form.register("workType")}
          >
            <option value="">Select work type</option>
            <option value="remote">Remote</option>
            <option value="hybrid">Hybrid</option>
            <option value="onsite">Onsite</option>
          </select>
          {errors.workType?.message && <p className="text-xs text-red-600">{errors.workType.message}</p>}
        </div>
        <div className="space-y-2">
          <label htmlFor="application-source" className="block text-sm font-medium text-[#042129]">
            Source
          </label>
          <select
            id="application-source"
            className="w-full rounded-lg border border-[#CBD5D7] bg-white px-4 py-3 text-sm text-[#042129] outline-none focus:border-[#006D77] focus:ring-2 focus:ring-[#006D77]/20"
            {...form.register("source")}
          >
            <option value="">Select source</option>
            <option value="linkedin">LinkedIn</option>
            <option value="company_website">Company website</option>
            <option value="referral">Referral</option>
            <option value="recruiter">Recruiter</option>
            <option value="job_board">Job board</option>
            <option value="other">Other</option>
          </select>
          {errors.source?.message && <p className="text-xs text-red-600">{errors.source.message}</p>}
        </div>

        <Input
          id="application-salary-min"
          label="Salary minimum (annual)"
          type="number"
          min={0}
          step={1}
          error={errors.salaryMin?.message}
          {...form.register("salaryMin", numberOptions)}
        />
        <Input
          id="application-salary-max"
          label="Salary maximum (annual)"
          type="number"
          min={0}
          step={1}
          error={errors.salaryMax?.message}
          {...form.register("salaryMax", numberOptions)}
        />
        {errors.salaryMax?.message === "Maximum salary cannot be lower than minimum salary." && (
          <p className="-mt-2 text-xs font-medium text-red-600 sm:col-span-2">{errors.salaryMax.message}</p>
        )}
        <Input
          id="application-currency"
          label="Salary currency"
          placeholder="USD"
          maxLength={3}
          error={errors.salaryCurrency?.message}
          {...form.register("salaryCurrency")}
        />
        <Input
          id="application-experience"
          label="Minimum experience (years)"
          type="number"
          min={0}
          step="any"
          error={errors.experienceYearsMin?.message}
          {...form.register("experienceYearsMin", numberOptions)}
        />
      </div>

      <div className="space-y-2">
        <label htmlFor="application-description" className="block text-sm font-medium text-[#042129]">
          Job description
        </label>
        <textarea
          id="application-description"
          rows={5}
          maxLength={50_000}
          className="w-full resize-y rounded-lg border border-[#CBD5D7] bg-white px-4 py-3 text-sm text-[#042129] outline-none focus:border-[#006D77] focus:ring-2 focus:ring-[#006D77]/20"
          {...form.register("jobDescription")}
        />
        {errors.jobDescription?.message && <p className="text-xs text-red-600">{errors.jobDescription.message}</p>}
      </div>

      <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
        <button
          type="button"
          onClick={onCancel}
          disabled={isSaving || form.formState.isSubmitting}
          className="rounded-lg border border-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSaving || form.formState.isSubmitting}
          className="rounded-lg bg-[#006D77] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#005860] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSaving || form.formState.isSubmitting ? "Saving…" : application ? "Save changes" : "Add application"}
        </button>
      </div>
    </form>
  );
}

export default AddApplicationForm;
