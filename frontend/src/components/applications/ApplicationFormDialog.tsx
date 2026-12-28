import { useEffect } from "react";
import { X } from "lucide-react";
import { useAppSelector } from "../../app/hooks";
import type { ApplicationStage } from "../../features/applications/applications.types";
import AddApplicationForm from "./AddApplicationForm";

interface ApplicationFormDialogProps {
  stage: ApplicationStage;
  onClose: () => void;
}

function ApplicationFormDialog({ stage, onClose }: ApplicationFormDialogProps) {
  const isSaving = useAppSelector((state) => state.applications.mutations.create.status === "loading");
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSaving) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isSaving, onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-gray-950/35 p-0 sm:items-center sm:p-5"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isSaving) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-application-title"
        className="flex max-h-[96vh] w-full max-w-3xl flex-col rounded-t-2xl bg-white shadow-xl sm:rounded-2xl"
      >
        <header className="flex items-start justify-between gap-4 border-b border-gray-100 px-5 py-4 sm:px-7">
          <div>
            <h2 id="add-application-title" className="text-lg font-semibold text-gray-900">
              Add application
            </h2>
            <p className="mt-1 text-sm text-gray-500">Save the details you have and fill in the rest later.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Close form"
            className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-800 disabled:opacity-50"
          >
            <X size={19} aria-hidden="true" />
          </button>
        </header>
        <div className="overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">
          <AddApplicationForm
            initialStage={stage}
            onCancel={onClose}
            onSaved={onClose}
          />
        </div>
      </section>
    </div>
  );
}

export default ApplicationFormDialog;
