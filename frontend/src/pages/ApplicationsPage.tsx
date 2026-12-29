import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { AlertCircle, BriefcaseBusiness, LoaderCircle, Plus, RefreshCw } from "lucide-react";
import { useAppDispatch, useAppSelector } from "../app/hooks";
import ApplicationDetailPanel from "../components/applications/ApplicationDetailPanel";
import ApplicationFormDialog from "../components/applications/ApplicationFormDialog";
import FollowUpSuggestions from "../components/applications/FollowUpSuggestions";
import KanbanBoard from "../components/applications/KanbanBoard";
import { fetchApplicationsThunk } from "../features/applications/applications.thunks";
import type { ApplicationStage } from "../features/applications/applications.types";

function ApplicationsPage() {
  const dispatch = useAppDispatch();
  const location = useLocation();
  const navigate = useNavigate();
  const [createStage, setCreateStage] = useState<ApplicationStage | null>(null);
  const [selectedApplicationId, setSelectedApplicationId] = useState<string | null>(null);
  const [selectedApplicationSection, setSelectedApplicationSection] = useState<"events" | null>(null);
  const startedInitialFetch = useRef(false);
  const isComplete = useAppSelector((state) => state.applications.isComplete);
  const listStatus = useAppSelector((state) => state.applications.listStatus);
  const listError = useAppSelector((state) => state.applications.listError);
  const applications = useAppSelector((state) => state.applications.items);
  const itemCount = useAppSelector(
    (state) => state.applications.items.filter((item) => !item.archivedAt).length
  );
  const navigationState = location.state as { openApplicationId?: string; section?: string } | null;

  useEffect(() => {
    if (!isComplete || !navigationState?.openApplicationId) return;
    setSelectedApplicationId(navigationState.openApplicationId);
    setSelectedApplicationSection(navigationState.section === "events" ? "events" : null);
    navigate(location.pathname, { replace: true, state: null });
  }, [isComplete, location.pathname, navigate, navigationState?.openApplicationId]);

  useEffect(() => {
    if (startedInitialFetch.current) return;
    startedInitialFetch.current = true;
    if (isComplete || listStatus === "loading") return;
    void dispatch(fetchApplicationsThunk());
  }, [dispatch, isComplete, listStatus]);

  const retry = () => {
    startedInitialFetch.current = true;
    void dispatch(fetchApplicationsThunk());
  };

  const isLoading = listStatus === "loading" || (listStatus === "succeeded" && !isComplete);
  const hasError = listStatus === "failed";

  return (
    <div className="mx-auto flex h-full min-h-0 max-w-[1800px] flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-sm font-medium text-[#006D77]">
            <BriefcaseBusiness size={16} aria-hidden="true" />
            Your job search
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
            Applications
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Keep track of every opportunity as it moves forward.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {isComplete && (
            <p className="rounded-full border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-500">
              {itemCount} applications
            </p>
          )}
          <button
            type="button"
            onClick={() => setCreateStage("wishlist")}
            disabled={!isComplete}
            className="inline-flex items-center gap-2 rounded-lg bg-[#006D77] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#005860] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#006D77] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus size={17} aria-hidden="true" />
            Add application
          </button>
        </div>
      </header>

      {isLoading && (
        <div className="flex min-h-64 flex-1 flex-col items-center justify-center gap-3 rounded-2xl border border-gray-200 bg-white text-sm text-gray-500" role="status">
          <LoaderCircle className="h-7 w-7 animate-spin text-[#006D77]" aria-hidden="true" />
          Loading your applications…
        </div>
      )}

      {hasError && (
        <div className="flex min-h-64 flex-1 flex-col items-center justify-center rounded-2xl border border-red-100 bg-white px-6 text-center" role="alert">
          <AlertCircle className="h-8 w-8 text-red-500" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-gray-900">Couldn’t load your applications</h2>
          <p className="mt-1 max-w-md text-sm text-gray-500">
            {listError?.message ?? "Something went wrong while loading the board."}
          </p>
          <button
            type="button"
            onClick={retry}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#006D77] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#005860] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#006D77]"
          >
            <RefreshCw size={15} aria-hidden="true" />
            Try again
          </button>
        </div>
      )}

      {isComplete && (
        <>
          <FollowUpSuggestions applications={applications} onSelectApplication={setSelectedApplicationId} />
          <KanbanBoard
            onAddApplication={setCreateStage}
            onSelectApplication={setSelectedApplicationId}
          />
        </>
      )}

      {createStage && (
        <ApplicationFormDialog
          stage={createStage}
          onClose={() => setCreateStage(null)}
        />
      )}

      {selectedApplicationId && (
        <ApplicationDetailPanel
          applicationId={selectedApplicationId}
          initialSection={selectedApplicationSection ?? undefined}
          onClose={() => { setSelectedApplicationId(null); setSelectedApplicationSection(null); }}
        />
      )}

      {!isLoading && !hasError && !isComplete && (
        <div className="flex min-h-64 flex-1 flex-col items-center justify-center gap-3 rounded-2xl border border-gray-200 bg-white text-center text-sm text-gray-500" role="status">
          <LoaderCircle className="h-7 w-7 animate-spin text-[#006D77]" aria-hidden="true" />
          Preparing the complete applications board…
        </div>
      )}
    </div>
  );
}

export default ApplicationsPage;
