import api from "../../lib/axios";
import type {
  ArchiveOrRestoreApplicationResponse,
  Application,
  ApplicationContact,
  ApplicationCreateData,
  ApplicationListData,
  ApplicationListParams,
  ApplicationMutationData,
  ApplicationNote,
  ApplicationUpdateData,
  AddApplicationContactResponse,
  AddApplicationNoteResponse,
  AddContactRequest,
  AddNoteRequest,
  CreateApplicationResponse,
  GetApplicationHistoryResponse,
  GetApplicationResponse,
  DeleteApplicationItemResponse,
  ListApplicationsResponse,
  MoveApplicationStageResponse,
  CreateApplicationPayload,
  ReorderApplicationsResponse,
  MoveApplicationStageData,
  MoveApplicationStagePayload,
  ReorderApplicationsData,
  ReorderApplicationsPayload,
  StageHistoryListData,
  UpdateApplicationResponse,
  UpdateApplicationPayload,
  AiAnalysisApiResponse,
  AiAnalysisResponse,
  AiUsageResponse,
  AiQuota,
} from "./applications.types";

export class ApplicationsClientError extends Error {
  readonly status: number | null;
  readonly code?: string;

  constructor(
    message: string,
    status: number | null,
    code?: string
  ) {
    super(message);
    this.name = "ApplicationsClientError";
    this.status = status;
    this.code = code;
  }
}

const toListParams = (params: ApplicationListParams = {}) => ({
  ...params,
  stage: Array.isArray(params.stage) ? params.stage.join(",") : params.stage,
  archived:
    params.archived === undefined ? undefined : String(params.archived),
});

export const fetchApplicationsPage = async (
  params: ApplicationListParams = {}
): Promise<ApplicationListData> => {
  const response = await api.get<ListApplicationsResponse>(
    "/applications",
    { params: toListParams(params) }
  );
  return response.data.data;
};

export const fetchAllApplications = async (
  params: ApplicationListParams = {}
): Promise<ApplicationListData> => {
  const { cursor: _ignoredCursor, ...initialParams } = params;
  let page = await fetchApplicationsPage(initialParams);
  const boardVersion = page.page.boardVersion;
  const itemsById = new Map(page.items.map((application) => [application._id, application]));
  const seenCursors = new Set<string>();

  while (page.page.nextCursor) {
    const cursor = page.page.nextCursor;
    if (seenCursors.has(cursor)) {
      throw new ApplicationsClientError(
        "The applications API repeated a pagination cursor.",
        409,
        "INVALID_PAGINATION_CURSOR"
      );
    }
    seenCursors.add(cursor);

    page = await fetchApplicationsPage({ ...initialParams, cursor });
    if (page.page.boardVersion !== boardVersion) {
      throw new ApplicationsClientError(
        "The application board changed while it was loading. Refresh and try again.",
        409,
        "STALE_BOARD_CURSOR"
      );
    }
    for (const application of page.items) {
      itemsById.set(application._id, application);
    }
  }

  return {
    items: [...itemsById.values()],
    page: { limit: page.page.limit, nextCursor: null, boardVersion },
  };
};

export const fetchApplication = async (id: string): Promise<Application> => {
  const response = await api.get<GetApplicationResponse>(
    `/applications/${id}`
  );
  return response.data.data.application;
};

export const fetchAiUsage = async (): Promise<AiQuota & { month: string }> => {
  const response = await api.get<AiUsageResponse>("/ai/usage");
  return response.data.data;
};

export const analyzeApplicationMatch = async (id: string): Promise<AiAnalysisResponse> => {
  const response = await api.post<AiAnalysisApiResponse>(`/applications/${id}/ai-match`);
  return response.data.data;
};

export const createApplication = async (
  payload: CreateApplicationPayload
): Promise<ApplicationCreateData> => {
  const response = await api.post<CreateApplicationResponse>(
    "/applications",
    payload
  );
  return response.data.data;
};

export const updateApplication = async (
  id: string,
  payload: UpdateApplicationPayload
): Promise<ApplicationUpdateData> => {
  const response = await api.patch<UpdateApplicationResponse>(
    `/applications/${id}`,
    payload
  );
  return response.data.data;
};

export const moveApplicationStage = async (
  id: string,
  payload: MoveApplicationStagePayload
): Promise<MoveApplicationStageData> => {
  const response = await api.patch<MoveApplicationStageResponse>(
    `/applications/${id}/stage`,
    payload
  );
  return response.data.data;
};

export const reorderApplications = async (
  payload: ReorderApplicationsPayload
): Promise<ReorderApplicationsData> => {
  const response = await api.put<ReorderApplicationsResponse>(
    "/applications/positions",
    payload
  );
  return response.data.data;
};

export const archiveApplication = async (
  id: string
): Promise<ApplicationMutationData> => {
  const response = await api.patch<ArchiveOrRestoreApplicationResponse>(
    `/applications/${id}/archive`
  );
  return response.data.data;
};

export const restoreApplication = async (
  id: string
): Promise<ApplicationMutationData> => {
  const response = await api.patch<ArchiveOrRestoreApplicationResponse>(
    `/applications/${id}/restore`
  );
  return response.data.data;
};

export const deleteApplication = async (id: string): Promise<void> => {
  await api.delete<void>(`/applications/${id}`);
};

export const fetchApplicationHistory = async (
  id: string,
  params: { limit?: number; cursor?: string } = {}
): Promise<StageHistoryListData> => {
  const response = await api.get<GetApplicationHistoryResponse>(
    `/applications/${id}/history`,
    {
      params: {
        limit: params.limit,
        cursor: params.cursor,
      },
    }
  );
  return response.data.data;
};

export const addApplicationNote = async (
  applicationId: string,
  payload: AddNoteRequest
): Promise<ApplicationNote> => {
  const response = await api.post<AddApplicationNoteResponse>(
    `/applications/${applicationId}/notes`,
    payload
  );
  return response.data.data.note;
};

export const deleteApplicationNote = async (
  applicationId: string,
  noteId: string
): Promise<void> => {
  await api.delete<DeleteApplicationItemResponse>(
    `/applications/${applicationId}/notes/${noteId}`
  );
};

export const addApplicationContact = async (
  applicationId: string,
  payload: AddContactRequest
): Promise<ApplicationContact> => {
  const response = await api.post<AddApplicationContactResponse>(
    `/applications/${applicationId}/contacts`,
    payload
  );
  return response.data.data.contact;
};

export const deleteApplicationContact = async (
  applicationId: string,
  contactId: string
): Promise<void> => {
  await api.delete<DeleteApplicationItemResponse>(
    `/applications/${applicationId}/contacts/${contactId}`
  );
};

