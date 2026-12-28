import { useDroppable } from "@dnd-kit/react";
import { Plus } from "lucide-react";
import type { ApplicationStage } from "../../features/applications/applications.types";
import type { Application } from "../../features/applications/applications.types";
import SortableApplicationCard from "./SortableApplicationCard";

interface KanbanColumnProps {
  title: string;
  stage: ApplicationStage;
  applications: Application[];
  disabled: boolean;
  highlighted: boolean;
  onAddApplication: (stage: ApplicationStage) => void;
  onSelectApplication: (id: string) => void;
}

function KanbanColumn({
  title,
  stage,
  applications,
  disabled,
  highlighted,
  onAddApplication,
  onSelectApplication,
}: KanbanColumnProps) {
  const dropTarget = useDroppable({
    id: `stage-drop:${stage}`,
    accept: "application",
    disabled,
  });

  return (
    <section
      ref={dropTarget.ref}
      aria-label={`${title}, ${applications.length} applications`}
      className={`flex w-[min(84vw,19rem)] shrink-0 flex-col rounded-2xl border p-3 transition-colors sm:w-72 ${
        dropTarget.isDropTarget || highlighted
          ? "border-[#70AEB2] bg-[#EAF3F2]"
          : "border-gray-200 bg-[#F4F5F3]"
      }`}
    >
      <header className="mb-3 flex items-center justify-between gap-2 px-1 py-1">
        <div className="flex min-w-0 items-center gap-2">
          <h2 className="truncate text-sm font-semibold text-gray-800">{title}</h2>
          <span className="inline-flex min-w-7 justify-center rounded-full bg-white px-2 py-1 text-xs font-semibold text-gray-600 ring-1 ring-gray-200">
            {applications.length}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onAddApplication(stage)}
          disabled={disabled}
          aria-label={`Add application to ${title}`}
          title={`Add application to ${title}`}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-500 transition-colors hover:bg-white hover:text-[#006D77] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#006D77] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Plus size={17} aria-hidden="true" />
        </button>
      </header>

      <div className="flex min-h-36 flex-1 flex-col gap-3">
        {applications.length ? (
          applications.map((application, index) => (
            <SortableApplicationCard
              key={application._id}
              application={application}
              stage={stage}
              index={index}
              disabled={disabled}
              onClick={() => onSelectApplication(application._id)}
            />
          ))
        ) : (
          <div className="flex min-h-32 items-center justify-center rounded-xl border border-dashed border-gray-300 bg-white/60 px-4 text-center text-sm text-gray-400">
            No applications yet
          </div>
        )}
      </div>
    </section>
  );
}

export default KanbanColumn;
