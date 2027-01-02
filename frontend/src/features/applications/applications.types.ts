export const APPLICATION_STAGE_ORDER = [
  "wishlist",
  "applied",
  "oa",
  "interview",
  "offer",
  "accepted",
  "declined",
  "rejected",
] as const;

export type ApplicationStage = (typeof APPLICATION_STAGE_ORDER)[number];

export type WorkType = "remote" | "hybrid" | "onsite";

export type JobSource =
  | "linkedin"
  | "company_website"
  | "referral"
  | "recruiter"
  | "job_board"
  | "other";

export type StageVia = "user" | "import" | "system";

export interface ApplicationNote {
  _id: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface ApplicationContact {
  _id: string;
  name: string;
  role?: string;
  email?: string;
  phone?: string;
  linkedinUrl?: string;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AddNoteRequest {
  content: string;
}

export interface AddContactRequest {
  name: string;
  role?: string;
  email?: string;
  phone?: string;
  linkedinUrl?: string;
}

export interface ApplicationOffer {
  fixedPay?: number;
  variablePay?: number;
  joiningBonus?: number;
  noticePeriodDays?: number;
  joiningDate?: string;
  notes?: string;
}

export interface ApplicationAiMatch {
  score: number;
  matchedSkills: string[];
  missingSkills: string[];
  analyzedAt: string;
  inputHash: string;
}

export interface AiQuota {
  month?: string;
  plan: "free" | "pro";
  used: number;
  limit: number;
  remaining: number;
}

export interface AiAnalysisResponse {
  match: ApplicationAiMatch;
  quota: AiQuota;
  cached: boolean;
}

export type AiUsageResponse = ApiSuccess<AiQuota & { month: string }>;
export type AiAnalysisApiResponse = ApiSuccess<AiAnalysisResponse>;

export interface Application {
  _id: string;
  userId?: string;
  company: string;
  jobTitle: string;
  jobLink?: string;
  location?: string;
  workType?: WorkType;
  source?: JobSource;
  salaryMin?: number;
  salaryMax?: number;
  salaryCurrency?: string;
  experienceYearsMin?: number;
  /** Omitted by the backend from list responses. */
  jobDescription?: string;
  stage: ApplicationStage;
  stageChangedAt: string;
  position: number;
  appliedAt: string | null;
  resumeId: string | null;
  offer?: ApplicationOffer;
  aiMatch: ApplicationAiMatch | null;
  /** Omitted by the backend from list responses. */
  notes?: ApplicationNote[];
  /** Omitted by the backend from list responses. */
  contacts?: ApplicationContact[];
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  __v: number;
}

export interface StageHistory {
  _id: string;
  applicationId: string;
  userId: string;
  fromStage: ApplicationStage | null;
  toStage: ApplicationStage;
  movedAt: string;
  via: StageVia;
  note?: string;
  createdAt: string;
  __v: number;
}

export type ApplicationSort = "position" | "appliedAt" | "createdAt" | "updatedAt";
export type SortDirection = "asc" | "desc";

export interface ApplicationListParams {
  q?: string;
  stage?: ApplicationStage | ApplicationStage[];
  workType?: WorkType;
  source?: JobSource;
  appliedFrom?: string;
  appliedTo?: string;
  archived?: boolean;
  sort?: ApplicationSort;
  direction?: SortDirection;
  limit?: number;
  cursor?: string;
}

export interface ApplicationPagination {
  limit: number;
  nextCursor: string | null;
  boardVersion: number;
}

export interface HistoryPagination {
  limit: number;
  nextCursor: string | null;
}

export interface ApplicationListData {
  items: Application[];
  page: ApplicationPagination;
}

export interface StageHistoryListData {
  items: StageHistory[];
  page: HistoryPagination;
}

export interface ApiSuccess<T> {
  success: true;
  data: T;
}

export type ListApplicationsResponse = ApiSuccess<ApplicationListData>;
export type GetApplicationResponse = ApiSuccess<{ application: Application }>;
export type CreateApplicationResponse = ApiSuccess<ApplicationCreateData>;
export type UpdateApplicationResponse = ApiSuccess<ApplicationUpdateData>;
export type MoveApplicationStageResponse = ApiSuccess<MoveApplicationStageData>;
export type ReorderApplicationsResponse = ApiSuccess<ReorderApplicationsData>;
export type ArchiveOrRestoreApplicationResponse = ApiSuccess<ApplicationMutationData>;
export type GetApplicationHistoryResponse = ApiSuccess<StageHistoryListData>;
export type AddApplicationNoteResponse = ApiSuccess<{ note: ApplicationNote }>;
export type AddApplicationContactResponse = ApiSuccess<{ contact: ApplicationContact }>;
export type DeleteApplicationItemResponse = ApiSuccess<{ message: string }>;

export interface ApiErrorResponse {
  success: false;
  code?: string;
  message?: string;
}

export interface ApplicationsApiError {
  message: string;
  status: number | null;
  code?: string;
}

export interface DuplicateApplicationCandidate {
  id: string;
  company: string;
  jobTitle: string;
  stage: ApplicationStage;
}

export interface DuplicateWarning {
  hasPossibleDuplicates: boolean;
  candidates: DuplicateApplicationCandidate[];
}

export interface CreateApplicationPayload {
  company: string;
  jobTitle: string;
  jobLink?: string;
  location?: string;
  workType?: WorkType;
  source?: JobSource;
  salaryMin?: number;
  salaryMax?: number;
  salaryCurrency?: string;
  experienceYearsMin?: number;
  jobDescription?: string;
  stage?: ApplicationStage;
  appliedAt?: string | null;
  resumeId?: string | null;
  offer?: ApplicationOffer;
}

export interface UpdateApplicationPayload {
  company?: string;
  jobTitle?: string;
  jobLink?: string;
  location?: string;
  workType?: WorkType;
  source?: JobSource;
  salaryMin?: number;
  salaryMax?: number;
  salaryCurrency?: string;
  experienceYearsMin?: number;
  jobDescription?: string;
  appliedAt?: string | null;
  resumeId?: string | null;
  offer?: Partial<ApplicationOffer> | null;
}

export interface LinkApplicationResumeRequest {
  resumeId: string | null;
}

export interface MoveApplicationStagePayload {
  toStage: ApplicationStage;
  expectedVersion: number;
  note?: string;
  reopen?: boolean;
}

export interface MoveApplicationStageData {
  application: Application;
  stage: {
    fromStage: ApplicationStage;
    toStage: ApplicationStage;
    stageChangedAt: string;
    position: number;
    version: number;
    boardVersion: number;
  };
}

export interface ReorderApplicationsPayload {
  stage: ApplicationStage;
  orderedApplicationIds: string[];
  expectedBoardVersion: number;
}

export interface ReorderApplicationsData {
  stage: ApplicationStage;
  orderedApplicationIds: string[];
  boardVersion: number;
}

export interface ApplicationMutationData {
  application: Application;
  boardVersion: number;
}

export interface ApplicationCreateData extends ApplicationMutationData {
  duplicateWarning: DuplicateWarning;
}

export interface ApplicationUpdateData {
  application: Application;
  duplicateWarning: DuplicateWarning;
}

export interface ApiMessageResponse {
  success: true;
  message: string;
}
