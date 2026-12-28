import { useSortable } from "@dnd-kit/react/sortable";
import type { Application, ApplicationStage } from "../../features/applications/applications.types";
import ApplicationCard from "./ApplicationCard";

interface SortableApplicationCardProps {
  application: Application;
  stage: ApplicationStage;
  index: number;
  disabled: boolean;
  onClick: () => void;
}

function SortableApplicationCard({
  application,
  stage,
  index,
  disabled,
  onClick,
}: SortableApplicationCardProps) {
  const sortable = useSortable({
    id: application._id,
    index,
    group: stage,
    type: "application",
    accept: "application",
    disabled,
    transition: { duration: 150, easing: "ease" },
  });

  return (
    <div
      ref={sortable.ref}
      role="button"
      tabIndex={disabled ? -1 : 0}
      onClick={onClick}
      className={`cursor-grab rounded-xl touch-pan-y active:cursor-grabbing ${
        disabled ? "cursor-not-allowed opacity-70" : ""
      } ${sortable.isDragging ? "opacity-35" : ""}`}
      aria-label={`Drag ${application.company}, ${application.jobTitle}`}
    >
      <ApplicationCard application={application} />
    </div>
  );
}

export default SortableApplicationCard;
