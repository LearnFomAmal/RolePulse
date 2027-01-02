import { createAsyncThunk } from "@reduxjs/toolkit";
import { isAxiosError } from "axios";
import {
  ApplicationsClientError,
  addApplicationContact,
  addApplicationNote,
  archiveApplication,
  createApplication,
  deleteApplicationContact,
  deleteApplicationNote,
  deleteApplication,
  fetchAllApplications,
  fetchApplication,
  fetchApplicationHistory,
  fetchApplicationsPage,
  moveApplicationStage,
  reorderApplications,
  restoreApplication,
  updateApplication,
  analyzeApplicationMatch,
  fetchAiUsage,
} from "./applications.service";
import type {
  ApiErrorResponse,
  ApplicationsApiError,
  ApplicationContact,
  ApplicationCreateData,
  ApplicationListData,
  ApplicationListParams,
  ApplicationMutationData,
  ApplicationNote,
  ApplicationUpdateData,
  CreateApplicationPayload,
  AddContactRequest,
  AddNoteRequest,
  MoveApplicationStageData,
  MoveApplicationStagePayload,
  ReorderApplicationsData,
  ReorderApplicationsPayload,
  StageHistoryListData,
  UpdateApplicationPayload,
  AiAnalysisResponse,
  AiQuota,
} from "./applications.types";

interface ThunkState {
  applications: {
    boardVersion: number | null;
    nextCursor: string | null;
    listParams: ApplicationListParams;
  };
}

interface ThunkConfig {
  rejectValue: ApplicationsApiError;
  state: ThunkState;
}

const toApiError = (error: unknown): ApplicationsApiError => {
  if (error instanceof ApplicationsClientError) {
    return { message: error.message, status: error.status, code: error.code };
  }
  if (isAxiosError<ApiErrorResponse>(error)) {
    return {
      message: error.response?.data?.message ?? error.message ?? "Application request failed.",
      status: error.response?.status ?? null,
      code: error.response?.data?.code,
    };
  }
  if (error instanceof Error) return { message: error.message, status: null };
  return { message: "Something went wrong while processing applications.", status: null };
};

export interface FetchApplicationsArg {
  params?: ApplicationListParams;
  /** Defaults to true so a board load is fulfilled only after every page succeeds. */
  fetchAll?: boolean;
}

interface FetchApplicationsResult {
  data: ApplicationListData;
  params: ApplicationListParams;
}

export const fetchApplicationsThunk = createAsyncThunk<
  FetchApplicationsResult,
  FetchApplicationsArg | void,
  ThunkConfig
>(
  "applications/fetch",
  async (arg, { rejectWithValue }) => {
    const params: ApplicationListParams = {
      ...arg?.params,
      archived: arg?.params?.archived ?? false,
    };
    try {
      const data = arg?.fetchAll === false
        ? await fetchApplicationsPage(params)
        : await fetchAllApplications(params);
      const { cursor: _cursor, ...listParams } = params;
      return { data, params: listParams };
    } catch (error) {
      return rejectWithValue(toApiError(error));
    }
  }
);

export const fetchNextApplicationsPageThunk = createAsyncThunk<
  { data: ApplicationListData },
  void,
  ThunkConfig
>(
  "applications/fetchNextPage",
  async (_, { getState, rejectWithValue }) => {
    const { boardVersion, nextCursor, listParams } = getState().applications;
    if (!nextCursor || boardVersion === null) {
      return rejectWithValue({
        message: "There is no next application page to load.",
        status: null,
        code: "NO_NEXT_PAGE",
      });
    }
    try {
      const data = await fetchApplicationsPage({ ...listParams, cursor: nextCursor });
      if (data.page.boardVersion !== boardVersion) {
        throw new ApplicationsClientError(
          "The application board changed while loading another page. Refresh the board.",
          409,
          "STALE_BOARD_CURSOR"
        );
      }
      return { data };
    } catch (error) {
      return rejectWithValue(toApiError(error));
    }
  },
  { condition: (_, { getState }) => Boolean(getState().applications.nextCursor) }
);

export const fetchApplicationThunk = createAsyncThunk<
  Awaited<ReturnType<typeof fetchApplication>>,
  string,
  ThunkConfig
>(
  "applications/fetchOne",
  async (id, { rejectWithValue }) => {
    try {
      return await fetchApplication(id);
    } catch (error) {
      return rejectWithValue(toApiError(error));
    }
  }
);

export const fetchAiUsageThunk = createAsyncThunk<AiQuota & { month: string }, void, ThunkConfig>(
  "applications/fetchAiUsage",
  async (_, { rejectWithValue }) => {
    try { return await fetchAiUsage(); }
    catch (error) { return rejectWithValue(toApiError(error)); }
  }
);

export const analyzeApplicationMatchThunk = createAsyncThunk<
  { applicationId: string; result: AiAnalysisResponse },
  string,
  ThunkConfig
>(
  "applications/analyzeMatch",
  async (applicationId, { rejectWithValue }) => {
    try {
      return { applicationId, result: await analyzeApplicationMatch(applicationId) };
    } catch (error) {
      return rejectWithValue(toApiError(error));
    }
  }
);

export const createApplicationThunk = createAsyncThunk<
  ApplicationCreateData,
  CreateApplicationPayload,
  ThunkConfig
>(
  "applications/create",
  async (payload, { rejectWithValue }) => {
    try {
      return await createApplication(payload);
    } catch (error) {
      return rejectWithValue(toApiError(error));
    }
  }
);

export const updateApplicationThunk = createAsyncThunk<
  ApplicationUpdateData,
  { id: string; payload: UpdateApplicationPayload },
  ThunkConfig
>(
  "applications/update",
  async ({ id, payload }, { rejectWithValue }) => {
    try {
      return await updateApplication(id, payload);
    } catch (error) {
      return rejectWithValue(toApiError(error));
    }
  }
);

export const moveApplicationStageThunk = createAsyncThunk<
  MoveApplicationStageData,
  { id: string; payload: MoveApplicationStagePayload },
  ThunkConfig
>(
  "applications/moveStage",
  async ({ id, payload }, { rejectWithValue }) => {
    try {
      return await moveApplicationStage(id, payload);
    } catch (error) {
      return rejectWithValue(toApiError(error));
    }
  }
);

export const reorderApplicationsThunk = createAsyncThunk<
  ReorderApplicationsData,
  ReorderApplicationsPayload,
  ThunkConfig
>(
  "applications/reorder",
  async (payload, { rejectWithValue }) => {
    try {
      return await reorderApplications(payload);
    } catch (error) {
      return rejectWithValue(toApiError(error));
    }
  }
);

const createIdThunk = <T extends ApplicationMutationData>(
  typePrefix: string,
  operation: (id: string) => Promise<T>
) =>
  createAsyncThunk<T, string, ThunkConfig>(
    typePrefix,
    async (id, { rejectWithValue }) => {
      try {
        return await operation(id);
      } catch (error) {
        return rejectWithValue(toApiError(error));
      }
    }
  );

export const archiveApplicationThunk = createIdThunk(
  "applications/archive",
  archiveApplication
);

export const restoreApplicationThunk = createIdThunk(
  "applications/restore",
  restoreApplication
);

export const deleteApplicationThunk = createAsyncThunk<
  string,
  string,
  ThunkConfig
>(
  "applications/delete",
  async (id, { rejectWithValue }) => {
    try {
      await deleteApplication(id);
      return id;
    } catch (error) {
      return rejectWithValue(toApiError(error));
    }
  }
);

export const fetchApplicationHistoryThunk = createAsyncThunk<
  { applicationId: string; data: StageHistoryListData; cursor: string | null },
  { applicationId: string; limit?: number; cursor?: string },
  ThunkConfig
>(
  "applications/fetchHistory",
  async ({ applicationId, limit, cursor }, { rejectWithValue }) => {
    try {
      const data = await fetchApplicationHistory(applicationId, {
        limit,
        cursor,
      });
      return { applicationId, data, cursor: cursor ?? null };
    } catch (error) {
      return rejectWithValue(toApiError(error));
    }
  }
);

export const addApplicationNoteThunk = createAsyncThunk<
  { applicationId: string; note: ApplicationNote },
  { applicationId: string; payload: AddNoteRequest },
  ThunkConfig
>(
  "applications/addNote",
  async ({ applicationId, payload }, { rejectWithValue }) => {
    try {
      const note = await addApplicationNote(applicationId, payload);
      return { applicationId, note };
    } catch (error) {
      return rejectWithValue(toApiError(error));
    }
  }
);

export const deleteApplicationNoteThunk = createAsyncThunk<
  { applicationId: string; noteId: string },
  { applicationId: string; noteId: string },
  ThunkConfig
>(
  "applications/deleteNote",
  async ({ applicationId, noteId }, { rejectWithValue }) => {
    try {
      await deleteApplicationNote(applicationId, noteId);
      return { applicationId, noteId };
    } catch (error) {
      return rejectWithValue(toApiError(error));
    }
  }
);

export const addApplicationContactThunk = createAsyncThunk<
  { applicationId: string; contact: ApplicationContact },
  { applicationId: string; payload: AddContactRequest },
  ThunkConfig
>(
  "applications/addContact",
  async ({ applicationId, payload }, { rejectWithValue }) => {
    try {
      const contact = await addApplicationContact(applicationId, payload);
      return { applicationId, contact };
    } catch (error) {
      return rejectWithValue(toApiError(error));
    }
  }
);

export const deleteApplicationContactThunk = createAsyncThunk<
  { applicationId: string; contactId: string },
  { applicationId: string; contactId: string },
  ThunkConfig
>(
  "applications/deleteContact",
  async ({ applicationId, contactId }, { rejectWithValue }) => {
    try {
      await deleteApplicationContact(applicationId, contactId);
      return { applicationId, contactId };
    } catch (error) {
      return rejectWithValue(toApiError(error));
    }
  }
);
