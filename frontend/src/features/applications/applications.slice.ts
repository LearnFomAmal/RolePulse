import { createSlice } from "@reduxjs/toolkit";
import { clearSession } from "../auth/auth.slice";
import { getCurrentUserThunk, loginThunk, logoutThunk } from "../auth/auth.thunks";
import type {
  Application,
  ApplicationsApiError,
  ApplicationListParams,
  StageHistory,
  AiQuota,
} from "./applications.types";
import {
  addApplicationContactThunk,
  addApplicationNoteThunk,
  archiveApplicationThunk,
  createApplicationThunk,
  deleteApplicationContactThunk,
  deleteApplicationThunk,
  deleteApplicationNoteThunk,
  fetchApplicationHistoryThunk,
  fetchApplicationThunk,
  fetchApplicationsThunk,
  fetchNextApplicationsPageThunk,
  fetchAiUsageThunk,
  analyzeApplicationMatchThunk,
  moveApplicationStageThunk,
  reorderApplicationsThunk,
  restoreApplicationThunk,
  updateApplicationThunk,
} from "./applications.thunks";
import { linkApplicationResumeThunk } from "../resumes/resumes.thunks";

export type RequestStatus = "idle" | "loading" | "succeeded" | "failed";
export type ApplicationMutation =
  | "create"
  | "update"
  | "moveStage"
  | "reorder"
  | "archive"
  | "restore"
  | "delete"
  | "addNote"
  | "deleteNote"
  | "addContact"
  | "deleteContact"
  | "linkResume";

interface MutationRequest {
  status: RequestStatus;
  error: ApplicationsApiError | null;
}

interface BoardSnapshot {
  items: Application[];
  boardVersion: number | null;
}

export interface ApplicationsState {
  items: Application[];
  boardVersion: number | null;
  nextCursor: string | null;
  isComplete: boolean;
  listParams: ApplicationListParams;
  listStatus: RequestStatus;
  listError: ApplicationsApiError | null;
  nextPageStatus: RequestStatus;
  nextPageError: ApplicationsApiError | null;
  selectedApplication: Application | null;
  detailStatus: RequestStatus;
  detailError: ApplicationsApiError | null;
  historyApplicationId: string | null;
  historyItems: StageHistory[];
  historyNextCursor: string | null;
  historyStatus: RequestStatus;
  historyError: ApplicationsApiError | null;
  aiQuota: AiQuota | null;
  aiQuotaStatus: RequestStatus;
  aiQuotaError: ApplicationsApiError | null;
  aiAnalysisRequests: Record<string, { status: RequestStatus; error: ApplicationsApiError | null }>;
  aiAnalysisCached: Record<string, boolean>;
  mutations: Record<ApplicationMutation, MutationRequest>;
}

const idleMutation = (): MutationRequest => ({ status: "idle", error: null });

const initialState: ApplicationsState = {
  items: [],
  boardVersion: null,
  nextCursor: null,
  isComplete: false,
  listParams: { archived: false, sort: "position", direction: "asc" },
  listStatus: "idle",
  listError: null,
  nextPageStatus: "idle",
  nextPageError: null,
  selectedApplication: null,
  detailStatus: "idle",
  detailError: null,
  historyApplicationId: null,
  historyItems: [],
  historyNextCursor: null,
  historyStatus: "idle",
  historyError: null,
  aiQuota: null,
  aiQuotaStatus: "idle",
  aiQuotaError: null,
  aiAnalysisRequests: {},
  aiAnalysisCached: {},
  mutations: {
    create: idleMutation(),
    update: idleMutation(),
    moveStage: idleMutation(),
    reorder: idleMutation(),
    archive: idleMutation(),
    restore: idleMutation(),
    delete: idleMutation(),
    addNote: idleMutation(),
    deleteNote: idleMutation(),
    addContact: idleMutation(),
    deleteContact: idleMutation(),
    linkResume: idleMutation(),
  },
};

const upsertApplication = (state: ApplicationsState, application: Application) => {
  const index = state.items.findIndex((item) => item._id === application._id);
  if (index === -1) state.items.push(application);
  else state.items[index] = application;
  if (state.selectedApplication?._id === application._id) {
    state.selectedApplication = application;
  }
};

const appendUniqueApplications = (
  state: ApplicationsState,
  applications: Application[]
) => {
  for (const application of applications) upsertApplication(state, application);
};

const isUnfilteredActiveBoard = (params: ApplicationListParams): boolean =>
  params.archived !== true &&
  !params.q &&
  !params.stage &&
  !params.workType &&
  !params.source &&
  !params.appliedFrom &&
  !params.appliedTo;

const compactStageInState = (state: ApplicationsState, stage: Application["stage"]) => {
  if (!state.isComplete) return;
  const applications = state.items
    .filter((application) => application.stage === stage && !application.archivedAt)
    .sort(
      (left, right) =>
        left.position - right.position || left._id.localeCompare(right._id)
    );
  applications.forEach((application, position) => {
    if (application.position !== position) {
      application.position = position;
      application.__v += 1;
    }
  });
};

const completeMutation = (
  state: ApplicationsState,
  operation: ApplicationMutation,
  boardVersion?: number
) => {
  state.mutations[operation] = { status: "succeeded", error: null };
  if (boardVersion !== undefined) {
    state.boardVersion = boardVersion;
    if (!state.isComplete) state.nextCursor = null;
  }
};

const rejectMutation = (
  state: ApplicationsState,
  operation: ApplicationMutation,
  error: ApplicationsApiError | undefined
) => {
  state.mutations[operation] = {
    status: "failed",
    error: error ?? { message: "Application request failed.", status: null },
  };
};

const applicationsSlice = createSlice({
  name: "applications",
  initialState,
  reducers: {
    optimisticallyReorderStage: (
      state,
      action: { payload: { stage: Application["stage"]; orderedApplicationIds: string[] } }
    ) => {
      const positionById = new Map(
        action.payload.orderedApplicationIds.map((id, position) => [id, position])
      );
      for (const application of state.items) {
        const position = positionById.get(application._id);
        if (application.stage === action.payload.stage && position !== undefined) {
          if (application.position !== position) {
            application.position = position;
            application.__v += 1;
          }
        }
      }
    },
    optimisticallyMoveStage: (
      state,
      action: { payload: { applicationId: string; toStage: Application["stage"] } }
    ) => {
      const application = state.items.find(
        (item) => item._id === action.payload.applicationId
      );
      if (!application || application.archivedAt) return;

      const fromStage = application.stage;
      const destinationPosition = state.items.filter(
        (item) => item.stage === action.payload.toStage && !item.archivedAt
      ).length;
      application.stage = action.payload.toStage;
      application.position = destinationPosition;
      compactStageInState(state, fromStage);
    },
    restoreBoardSnapshot: (state, action: { payload: BoardSnapshot }) => {
      state.items = action.payload.items;
      state.boardVersion = action.payload.boardVersion;
      state.nextCursor = null;
      state.isComplete = true;
    },
    clearApplicationsError: (state) => {
      state.listError = null;
      state.nextPageError = null;
      state.detailError = null;
      state.historyError = null;
      for (const request of Object.values(state.mutations)) request.error = null;
    },
    clearSelectedApplication: (state) => {
      state.selectedApplication = null;
      state.detailStatus = "idle";
      state.detailError = null;
    },
    clearApplicationHistory: (state) => {
      state.historyApplicationId = null;
      state.historyItems = [];
      state.historyNextCursor = null;
      state.historyStatus = "idle";
      state.historyError = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(clearSession, () => initialState)
      .addCase(loginThunk.fulfilled, () => initialState)
      .addCase(logoutThunk.fulfilled, () => initialState)
      .addCase(getCurrentUserThunk.fulfilled, () => initialState)
      .addCase(getCurrentUserThunk.rejected, (_state, action) => {
        if (action.payload?.status === 401 || action.payload?.status === 403) return initialState;
      })
      .addCase(fetchAiUsageThunk.pending, (state) => {
        state.aiQuotaStatus = "loading";
        state.aiQuotaError = null;
      })
      .addCase(fetchAiUsageThunk.fulfilled, (state, action) => {
        state.aiQuota = action.payload;
        state.aiQuotaStatus = "succeeded";
        state.aiQuotaError = null;
      })
      .addCase(fetchAiUsageThunk.rejected, (state, action) => {
        state.aiQuotaStatus = "failed";
        state.aiQuotaError = action.payload ?? { message: action.error.message ?? "Unable to load AI usage.", status: null };
      })
      .addCase(analyzeApplicationMatchThunk.pending, (state, action) => {
  state.aiAnalysisRequests[action.meta.arg] = {
    status: "loading",
    error: null,
  };

  state.aiAnalysisCached[action.meta.arg] = false;
})
      .addCase(analyzeApplicationMatchThunk.fulfilled, (state, action) => {
        const { applicationId, result } = action.payload;
        const application = state.items.find((item) => item._id === applicationId);
        if (application) application.aiMatch = result.match;
        if (state.selectedApplication?._id === applicationId) state.selectedApplication.aiMatch = result.match;
        state.aiQuota = result.quota;
        state.aiAnalysisCached[applicationId] = result.cached;
        state.aiAnalysisRequests[applicationId] = { status: "succeeded", error: null };
      })
      .addCase(analyzeApplicationMatchThunk.rejected, (state, action) => {
        state.aiAnalysisRequests[action.meta.arg] = {
          status: "failed",
          error: action.payload ?? { message: action.error.message ?? "Unable to analyze this job match.", status: null },
        };
      })
      .addCase(fetchApplicationsThunk.pending, (state) => {
        state.listStatus = "loading";
        state.listError = null;
        state.nextCursor = null;
        state.isComplete = false;
      })
      .addCase(fetchApplicationsThunk.fulfilled, (state, action) => {
        state.items = action.payload.data.items;
        state.boardVersion = action.payload.data.page.boardVersion;
        state.nextCursor = action.payload.data.page.nextCursor;
        state.listParams = action.payload.params;
        state.isComplete =
          state.nextCursor === null && isUnfilteredActiveBoard(state.listParams);
        state.listStatus = "succeeded";
        state.listError = null;
      })
      .addCase(fetchApplicationsThunk.rejected, (state, action) => {
        state.listStatus = "failed";
        state.listError = action.payload ?? {
          message: action.error.message ?? "Unable to load applications.",
          status: null,
        };
        state.isComplete = false;
      })
      .addCase(fetchNextApplicationsPageThunk.pending, (state) => {
        state.nextPageStatus = "loading";
        state.nextPageError = null;
      })
      .addCase(fetchNextApplicationsPageThunk.fulfilled, (state, action) => {
        appendUniqueApplications(state, action.payload.data.items);
        state.boardVersion = action.payload.data.page.boardVersion;
        state.nextCursor = action.payload.data.page.nextCursor;
        state.isComplete =
          state.nextCursor === null && isUnfilteredActiveBoard(state.listParams);
        state.nextPageStatus = "succeeded";
        state.nextPageError = null;
      })
      .addCase(fetchNextApplicationsPageThunk.rejected, (state, action) => {
        state.nextPageStatus = "failed";
        state.nextPageError = action.payload ?? {
          message: action.error.message ?? "Unable to load the next page.",
          status: null,
        };
        state.isComplete = false;
      })
      .addCase(fetchApplicationThunk.pending, (state) => {
        state.detailStatus = "loading";
        state.detailError = null;
      })
      .addCase(fetchApplicationThunk.fulfilled, (state, action) => {
        state.selectedApplication = action.payload;
        state.detailStatus = "succeeded";
      })
      .addCase(fetchApplicationThunk.rejected, (state, action) => {
        state.detailStatus = "failed";
        state.detailError = action.payload ?? {
          message: action.error.message ?? "Unable to load application details.",
          status: null,
        };
      })
      .addCase(createApplicationThunk.pending, (state) => {
        state.mutations.create = { status: "loading", error: null };
      })
      .addCase(createApplicationThunk.fulfilled, (state, action) => {
        upsertApplication(state, action.payload.application);
        completeMutation(state, "create", action.payload.boardVersion);
      })
      .addCase(createApplicationThunk.rejected, (state, action) => {
        rejectMutation(state, "create", action.payload);
      })
      .addCase(updateApplicationThunk.pending, (state) => {
        state.mutations.update = { status: "loading", error: null };
      })
      .addCase(updateApplicationThunk.fulfilled, (state, action) => {
        upsertApplication(state, action.payload.application);
        completeMutation(state, "update");
      })
      .addCase(updateApplicationThunk.rejected, (state, action) => {
        rejectMutation(state, "update", action.payload);
      })
      .addCase(moveApplicationStageThunk.pending, (state) => {
        state.mutations.moveStage = { status: "loading", error: null };
      })
      .addCase(moveApplicationStageThunk.fulfilled, (state, action) => {
        const fromStage = action.payload.stage.fromStage;
        upsertApplication(state, action.payload.application);
        compactStageInState(state, fromStage);
        completeMutation(state, "moveStage", action.payload.stage.boardVersion);
      })
      .addCase(moveApplicationStageThunk.rejected, (state, action) => {
        rejectMutation(state, "moveStage", action.payload);
      })
      .addCase(reorderApplicationsThunk.pending, (state) => {
        state.mutations.reorder = { status: "loading", error: null };
      })
      .addCase(reorderApplicationsThunk.fulfilled, (state, action) => {
        const positionById = new Map(
          action.payload.orderedApplicationIds.map((id, position) => [id, position])
        );
        for (const application of state.items) {
          const position = positionById.get(application._id);
          if (application.stage === action.payload.stage && position !== undefined) {
            if (application.position !== position) {
              application.position = position;
              application.__v += 1;
            }
          }
        }
        completeMutation(state, "reorder", action.payload.boardVersion);
      })
      .addCase(reorderApplicationsThunk.rejected, (state, action) => {
        rejectMutation(state, "reorder", action.payload);
      })
      .addCase(archiveApplicationThunk.pending, (state) => {
        state.mutations.archive = { status: "loading", error: null };
      })
      .addCase(archiveApplicationThunk.fulfilled, (state, action) => {
        const archivedStage = action.payload.application.stage;
        state.items = state.items.filter(
          (application) => application._id !== action.payload.application._id
        );
        if (state.selectedApplication?._id === action.payload.application._id) {
          state.selectedApplication = action.payload.application;
        }
        compactStageInState(state, archivedStage);
        completeMutation(state, "archive", action.payload.boardVersion);
      })
      .addCase(archiveApplicationThunk.rejected, (state, action) => {
        rejectMutation(state, "archive", action.payload);
      })
      .addCase(restoreApplicationThunk.pending, (state) => {
        state.mutations.restore = { status: "loading", error: null };
      })
      .addCase(restoreApplicationThunk.fulfilled, (state, action) => {
        if (!action.payload.application.archivedAt) {
          upsertApplication(state, action.payload.application);
        }
        completeMutation(state, "restore", action.payload.boardVersion);
      })
      .addCase(restoreApplicationThunk.rejected, (state, action) => {
        rejectMutation(state, "restore", action.payload);
      })
      .addCase(deleteApplicationThunk.pending, (state) => {
        state.mutations.delete = { status: "loading", error: null };
      })
      .addCase(deleteApplicationThunk.fulfilled, (state, action) => {
        const deletedApplication = state.items.find(
          (application) => application._id === action.payload
        );
        state.items = state.items.filter((application) => application._id !== action.payload);
        if (state.selectedApplication?._id === action.payload) {
          state.selectedApplication = null;
        }
        state.boardVersion = null;
        state.nextCursor = null;
        state.isComplete = false;
        state.historyItems = state.historyItems.filter(
          (history) => history.applicationId !== action.payload
        );
        if (deletedApplication && !deletedApplication.archivedAt) {
          compactStageInState(state, deletedApplication.stage);
        }
        completeMutation(state, "delete");
      })
      .addCase(deleteApplicationThunk.rejected, (state, action) => {
        rejectMutation(state, "delete", action.payload);
      })
      .addCase(fetchApplicationHistoryThunk.pending, (state) => {
        state.historyStatus = "loading";
        state.historyError = null;
      })
      .addCase(fetchApplicationHistoryThunk.fulfilled, (state, action) => {
        const { applicationId, data, cursor } = action.payload;
        const isNextPage = cursor !== null && state.historyApplicationId === applicationId;
        if (!isNextPage) {
          state.historyItems = data.items;
        } else {
          const known = new Set(state.historyItems.map((item) => item._id));
          state.historyItems.push(...data.items.filter((item) => !known.has(item._id)));
        }
        state.historyApplicationId = applicationId;
        state.historyNextCursor = data.page.nextCursor;
        state.historyStatus = "succeeded";
        state.historyError = null;
      })
      .addCase(fetchApplicationHistoryThunk.rejected, (state, action) => {
        state.historyStatus = "failed";
        state.historyError = action.payload ?? {
          message: action.error.message ?? "Unable to load application history.",
          status: null,
        };
      })
      .addCase(addApplicationNoteThunk.pending, (state) => {
        state.mutations.addNote = { status: "loading", error: null };
      })
      .addCase(addApplicationNoteThunk.fulfilled, (state, action) => {
        if (state.selectedApplication?._id === action.payload.applicationId) {
          state.selectedApplication.notes ??= [];
          state.selectedApplication.notes.push(action.payload.note);
        }
        completeMutation(state, "addNote");
      })
      .addCase(addApplicationNoteThunk.rejected, (state, action) => {
        rejectMutation(state, "addNote", action.payload);
      })
      .addCase(deleteApplicationNoteThunk.pending, (state) => {
        state.mutations.deleteNote = { status: "loading", error: null };
      })
      .addCase(deleteApplicationNoteThunk.fulfilled, (state, action) => {
        if (state.selectedApplication?._id === action.payload.applicationId) {
          state.selectedApplication.notes = (state.selectedApplication.notes ?? []).filter(
            (note) => note._id !== action.payload.noteId
          );
        }
        completeMutation(state, "deleteNote");
      })
      .addCase(deleteApplicationNoteThunk.rejected, (state, action) => {
        rejectMutation(state, "deleteNote", action.payload);
      })
      .addCase(addApplicationContactThunk.pending, (state) => {
        state.mutations.addContact = { status: "loading", error: null };
      })
      .addCase(addApplicationContactThunk.fulfilled, (state, action) => {
        if (state.selectedApplication?._id === action.payload.applicationId) {
          state.selectedApplication.contacts ??= [];
          state.selectedApplication.contacts.push(action.payload.contact);
        }
        completeMutation(state, "addContact");
      })
      .addCase(addApplicationContactThunk.rejected, (state, action) => {
        rejectMutation(state, "addContact", action.payload);
      })
      .addCase(deleteApplicationContactThunk.pending, (state) => {
        state.mutations.deleteContact = { status: "loading", error: null };
      })
      .addCase(deleteApplicationContactThunk.fulfilled, (state, action) => {
        if (state.selectedApplication?._id === action.payload.applicationId) {
          state.selectedApplication.contacts = (state.selectedApplication.contacts ?? []).filter(
            (contact) => contact._id !== action.payload.contactId
          );
        }
        completeMutation(state, "deleteContact");
      })
      .addCase(deleteApplicationContactThunk.rejected, (state, action) => {
        rejectMutation(state, "deleteContact", action.payload);
      })
      .addCase(linkApplicationResumeThunk.pending, (state) => {
        state.mutations.linkResume = { status: "loading", error: null };
      })
      .addCase(linkApplicationResumeThunk.fulfilled, (state, action) => {
        const index = state.items.findIndex((item) => item._id === action.payload._id);
        if (index !== -1) state.items[index] = action.payload;
        if (state.selectedApplication?._id === action.payload._id) {
          state.selectedApplication = action.payload;
        }
        completeMutation(state, "linkResume");
      })
      .addCase(linkApplicationResumeThunk.rejected, (state, action) => {
        rejectMutation(state, "linkResume", action.payload);
      });
  },
});

export const {
  clearApplicationHistory,
  clearApplicationsError,
  clearSelectedApplication,
  optimisticallyMoveStage,
  optimisticallyReorderStage,
  restoreBoardSnapshot,
} = applicationsSlice.actions;
export default applicationsSlice.reducer;
