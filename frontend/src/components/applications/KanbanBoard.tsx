import { useEffect, useRef, useState } from "react";
import { DragDropProvider, DragOverlay } from "@dnd-kit/react";
import type { DragEndEvent } from "@dnd-kit/react";
import { isSortable } from "@dnd-kit/react/sortable";
import { move } from "@dnd-kit/helpers";
import { toast } from "react-hot-toast";
import { APPLICATION_STAGE_ORDER } from "../../features/applications/applications.types";
import type { Application, ApplicationStage } from "../../features/applications/applications.types";
import { selectApplicationsByStage } from "../../features/applications/applications.selectors";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import {
  optimisticallyMoveStage,
  optimisticallyReorderStage,
  restoreBoardSnapshot,
} from "../../features/applications/applications.slice";
import {
  fetchApplicationsThunk,
  moveApplicationStageThunk,
  reorderApplicationsThunk,
} from "../../features/applications/applications.thunks";
import KanbanColumn from "./KanbanColumn";
import ApplicationCard from "./ApplicationCard";
import ConfirmationDialog from "./ConfirmationDialog";
import EventFormDialog from "../events/EventFormDialog";
import { createEventThunk } from "../../features/events/events.thunks";
import type { CreateEventPayload, EventType } from "../../features/events/events.types";

const allowedTransitions: Record<ApplicationStage, readonly ApplicationStage[]> = {
  wishlist: ["applied", "declined"],
  applied: ["wishlist", "oa", "interview", "offer", "declined", "rejected"],
  oa: ["applied", "interview", "offer", "declined", "rejected"],
  interview: ["applied", "oa", "offer", "declined", "rejected"],
  offer: ["applied", "oa", "interview", "accepted", "declined", "rejected"],
  accepted: [],
  declined: [],
  rejected: [],
};

const stageRank = Object.fromEntries(
  APPLICATION_STAGE_ORDER.map((stage, index) => [stage, index])
) as Record<ApplicationStage, number>;

const stageFromDropTarget = (
  targetId: string,
  targetGroup: unknown,
  applications: Application[]
): ApplicationStage | null => {
  if (targetId.startsWith("stage-drop:")) {
    const stage = targetId.slice("stage-drop:".length) as ApplicationStage;
    return APPLICATION_STAGE_ORDER.includes(stage) ? stage : null;
  }
  if (
    typeof targetGroup === "string" &&
    APPLICATION_STAGE_ORDER.includes(targetGroup as ApplicationStage)
  ) {
    return targetGroup as ApplicationStage;
  }
  return applications.find((application) => application._id === targetId)?.stage ?? null;
};

const isConflict = (error: unknown): boolean =>
  typeof error === "object" && error !== null && "status" in error && error.status === 409;

const stageTitles: Record<ApplicationStage, string> = {
  wishlist: "Wishlist",
  applied: "Applied",
  oa: "Online Assessment",
  interview: "Interview",
  offer: "Offer",
  accepted: "Accepted",
  declined: "Declined",
  rejected: "Rejected",
};

interface PendingStageMove {
  applicationId: string;
  fromStage: ApplicationStage;
  toStage: ApplicationStage;
  expectedVersion: number;
  snapshot: { items: Application[]; boardVersion: number | null };
}

interface PendingEventSchedule {
  applicationId: string;
  destinationStage: "oa" | "interview";
}

interface KanbanBoardProps {
  onAddApplication: (stage: ApplicationStage) => void;
  onSelectApplication: (id: string) => void;
}

function KanbanBoard({ onAddApplication, onSelectApplication }: KanbanBoardProps) {
  const dispatch = useAppDispatch();
  const applicationsByStage = useAppSelector(selectApplicationsByStage);
  const applications = useAppSelector((state) => state.applications.items);
  const latestApplicationsRef = useRef(applications);
  latestApplicationsRef.current = applications;
  const boardVersion = useAppSelector((state) => state.applications.boardVersion);
  const mutationPending = useAppSelector(
    (state) =>
      state.applications.mutations.moveStage.status === "loading" ||
      state.applications.mutations.reorder.status === "loading"
  );
  const mutationLock = useRef(false);
  const stageConfirmLock = useRef(false);
  const [pendingStageMove, setPendingStageMove] = useState<PendingStageMove | null>(null);
  const [stageMoveNote, setStageMoveNote] = useState("");
  const [confirmingStageMove, setConfirmingStageMove] = useState(false);
  const [pendingEventSchedule, setPendingEventSchedule] = useState<PendingEventSchedule | null>(null);
  const isCreatingEvent = useAppSelector((state) => state.events.createStatus === "loading");
  const boardInteractionLocked = mutationPending || pendingStageMove !== null || pendingEventSchedule !== null;
  const [activeApplicationId, setActiveApplicationId] = useState<string | null>(null);
  const [activeDropStage, setActiveDropStage] = useState<ApplicationStage | null>(null);
  const activeApplication = applications.find(
    (application) => application._id === activeApplicationId
  );

  const queueOptionalEvent = (applicationId: string, destinationStage: ApplicationStage) => {
    if (destinationStage !== "oa" && destinationStage !== "interview") return;
    const currentApplication = latestApplicationsRef.current.find((item) => item._id === applicationId);
    if (!currentApplication || currentApplication.archivedAt) return;
    setPendingEventSchedule({ applicationId, destinationStage });
  };

  useEffect(() => {
    if (!pendingEventSchedule) return;
    const currentApplication = applications.find((item) => item._id === pendingEventSchedule.applicationId);
    if (!currentApplication || currentApplication.archivedAt) {
      setPendingEventSchedule(null);
    }
  }, [applications, pendingEventSchedule]);

  const handleScheduleEvent = async (payload: CreateEventPayload) => {
    try {
      await dispatch(createEventThunk(payload)).unwrap();
      setPendingEventSchedule(null);
      toast.success("Event scheduled.");
    } catch (error) {
      toast.error(
        typeof error === "object" && error !== null && "message" in error && typeof error.message === "string"
          ? error.message
          : "Could not schedule this event. You can retry or skip scheduling."
      );
    }
  };

  const persistWithRollback = async (
    request: () => Promise<unknown>,
    snapshot: { items: Application[]; boardVersion: number | null }
  ): Promise<boolean> => {
    try {
      await request();
      return true;
    } catch (error) {
      dispatch(restoreBoardSnapshot(snapshot));
      if (isConflict(error)) {
        toast.error("The board changed. Refreshing the latest applications.");
        try {
          await dispatch(fetchApplicationsThunk()).unwrap();
        } catch {
          // The page's list error state presents the failed refresh and retry action.
        }
      } else {
        toast.error("The board change could not be saved. Your previous order was restored.");
      }
      return false;
    } finally {
      mutationLock.current = false;
    }
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { source, target } = event.operation;
    setActiveApplicationId(null);
    setActiveDropStage(null);
    if (event.canceled || !source || !target || mutationLock.current || mutationPending) return;

    const application = applications.find((item) => item._id === String(source.id));
    if (!application || application.archivedAt || !isSortable(source)) return;

    const fromStage = application.stage;
    const targetStage = stageFromDropTarget(
      String(target.id),
      isSortable(target) ? target.group : source.group,
      applications
    );
    if (!targetStage) return;

    const snapshot = { items: applications, boardVersion };
    mutationLock.current = true;

    if (targetStage === fromStage) {
      const previousIds = applicationsByStage[fromStage].map((item) => item._id);
      const orderedApplicationIds = move(previousIds, event);
      if (orderedApplicationIds.every((id, index) => id === previousIds[index])) {
        mutationLock.current = false;
        return;
      }
      if (boardVersion === null) {
        mutationLock.current = false;
        toast.error("The board version is unavailable. Refresh and try again.");
        void dispatch(fetchApplicationsThunk());
        return;
      }

      dispatch(optimisticallyReorderStage({ stage: fromStage, orderedApplicationIds }));
      await persistWithRollback(
        () =>
          dispatch(
            reorderApplicationsThunk({
              stage: fromStage,
              orderedApplicationIds,
              expectedBoardVersion: boardVersion,
            })
          ).unwrap(),
        snapshot
      );
      return;
    }

    const transitionAllowed = allowedTransitions[fromStage].includes(targetStage);
    const isBackwardTransition = stageRank[targetStage] < stageRank[fromStage];
    if (!transitionAllowed) {
      mutationLock.current = false;
      toast.error(`Applications cannot move from ${stageTitles[fromStage]} to ${stageTitles[targetStage]}.`);
      return;
    }

    if (isBackwardTransition) {
      setStageMoveNote("");
      setPendingStageMove({
        applicationId: application._id,
        fromStage,
        toStage: targetStage,
        expectedVersion: application.__v,
        snapshot,
      });
      return;
    }

    dispatch(optimisticallyMoveStage({ applicationId: application._id, toStage: targetStage }));
    const didMove = await persistWithRollback(
      () =>
        dispatch(
          moveApplicationStageThunk({
            id: application._id,
            payload: { toStage: targetStage, expectedVersion: application.__v },
          })
        ).unwrap(),
      snapshot
    );
    if (didMove) queueOptionalEvent(application._id, targetStage);
  };

  const cancelBackwardMove = () => {
    if (confirmingStageMove) return;
    setPendingStageMove(null);
    setStageMoveNote("");
    mutationLock.current = false;
  };

  const confirmBackwardMove = async () => {
    const note = stageMoveNote.trim();
    if (!pendingStageMove || !note || confirmingStageMove || stageConfirmLock.current) return;

    stageConfirmLock.current = true;
    setConfirmingStageMove(true);
    dispatch(
      optimisticallyMoveStage({
        applicationId: pendingStageMove.applicationId,
        toStage: pendingStageMove.toStage,
      })
    );
    const didMove = await persistWithRollback(
      () =>
        dispatch(
          moveApplicationStageThunk({
            id: pendingStageMove.applicationId,
            payload: {
              toStage: pendingStageMove.toStage,
              expectedVersion: pendingStageMove.expectedVersion,
              note,
            },
          })
        ).unwrap(),
      pendingStageMove.snapshot
    );
    setConfirmingStageMove(false);
    stageConfirmLock.current = false;
    setPendingStageMove(null);
    setStageMoveNote("");
    if (didMove) {
      toast.success("Application stage updated.");
      queueOptionalEvent(pendingStageMove.applicationId, pendingStageMove.toStage);
    }
  };

  return (
    <DragDropProvider
      onBeforeDragStart={(event) => {
        if (mutationLock.current || boardInteractionLocked) event.preventDefault();
      }}
      onDragStart={(event) => {
        const sourceId = event.operation.source?.id;
        setActiveApplicationId(sourceId === undefined ? null : String(sourceId));
        setActiveDropStage(null);
      }}
      onDragOver={(event) => {
        const { source, target } = event.operation;
        if (!source || !target) {
          setActiveDropStage(null);
          return;
        }
        setActiveDropStage(
          stageFromDropTarget(
            String(target.id),
            isSortable(target) ? target.group : isSortable(source) ? source.group : undefined,
            applications
          )
        );
      }}
      onDragEnd={handleDragEnd}
    >
      <div aria-label="Applications by stage" className="flex min-w-0 gap-4 overflow-x-auto pb-5">
        {APPLICATION_STAGE_ORDER.map((stage) => (
          <KanbanColumn
            key={stage}
            stage={stage}
            title={stageTitles[stage]}
            applications={applicationsByStage[stage]}
            disabled={boardInteractionLocked}
            highlighted={activeDropStage === stage}
            onAddApplication={onAddApplication}
            onSelectApplication={onSelectApplication}
          />
        ))}
      </div>
      <DragOverlay dropAnimation={{ duration: 150, easing: "ease" }}>
        {activeApplication ? (
          <div className="rotate-[1deg] rounded-xl shadow-lg">
            <ApplicationCard application={activeApplication} />
          </div>
        ) : null}
      </DragOverlay>
      {pendingStageMove && (
        <ConfirmationDialog
          title="Add a reason for moving backward"
          description={`Moving from ${stageTitles[pendingStageMove.fromStage]} to ${stageTitles[pendingStageMove.toStage]} requires a correction note. This reason will be added to stage history.`}
          confirmLabel="Confirm Move"
          busy={confirmingStageMove}
          confirmDisabled={!stageMoveNote.trim()}
          onCancel={cancelBackwardMove}
          onConfirm={confirmBackwardMove}
        >
          <label htmlFor="backward-stage-reason" className="mb-2 block text-sm font-medium text-gray-700">
            Reason for correction
          </label>
          <textarea
            id="backward-stage-reason"
            value={stageMoveNote}
            onChange={(event) => setStageMoveNote(event.target.value)}
            maxLength={1_000}
            rows={4}
            placeholder="Explain why this application is moving to an earlier stage…"
            disabled={confirmingStageMove}
            className="w-full resize-y rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-gray-800 outline-none focus:border-[#006D77] focus:ring-2 focus:ring-[#006D77]/15 disabled:bg-gray-50"
          />
        </ConfirmationDialog>
      )}
      {pendingEventSchedule && applications.some((application) =>
        application._id === pendingEventSchedule.applicationId &&
        !application.archivedAt &&
        application.stage === pendingEventSchedule.destinationStage
      ) && (
        <EventFormDialog
          key={pendingEventSchedule.applicationId}
          applicationId={pendingEventSchedule.applicationId}
          initialType={pendingEventSchedule.destinationStage as EventType}
          busy={isCreatingEvent}
          skipLabel="Skip scheduling"
          onClose={() => setPendingEventSchedule(null)}
          onSave={(payload) => handleScheduleEvent(payload as CreateEventPayload)}
        />
      )}
    </DragDropProvider>
  );
}

export default KanbanBoard;
