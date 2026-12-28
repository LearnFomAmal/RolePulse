import { createAsyncThunk } from "@reduxjs/toolkit";
import { isAxiosError } from "axios";
import {
  ApplicationsClientError,
  archiveApplication,
  createApplication,
  deleteApplication,
  fetchAllApplications,
  fetchApplication,
  fetchApplicationHistory,
  fetchApplicationsPage,
  moveApplicationStage,
  reorderApplications,
  restoreApplication,
  updateApplication,
} from "./applications.service";
import type {
  ApiErrorResponse,
  ApplicationsApiError,
  ApplicationCreateData,
  ApplicationListData,
  ApplicationListParams,
  ApplicationMutationData,
  ApplicationUpdateData,
  CreateApplicationPayload,
  MoveApplicationStageData,
  MoveApplicationStagePayload,
  ReorderApplicationsData,
  ReorderApplicationsPayload,
  StageHistoryListData,
  UpdateApplicationPayload,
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
