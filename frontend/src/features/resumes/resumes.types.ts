import type { ApiSuccess } from "../applications/applications.types";

export interface ResumeMetadata {
  _id: string;
  title: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ResumeDownloadData {
  url: string;
  expiresAt: string;
  expiresInSeconds: number;
}

export interface UploadResumeRequest {
  title: string;
  file: File;
}

export interface ResumeListData { resumes: ResumeMetadata[] }
export interface ResumeDetailsData { resume: ResumeMetadata }
export interface ResumeDownloadResponseData { download: ResumeDownloadData }

export type UploadResumeResponse = ApiSuccess<ResumeDetailsData>;
export type ListResumesResponse = ApiSuccess<ResumeListData>;
export type GetResumeResponse = ApiSuccess<ResumeDetailsData>;
export type DownloadResumeResponse = ApiSuccess<ResumeDownloadResponseData>;
export type ArchiveResumeResponse = ApiSuccess<ResumeDetailsData>;

export interface ResumeValidationError { field: string; message: string }
export interface ResumeApiError {
  message: string;
  status: number | null;
  code?: string;
  errors?: ResumeValidationError[];
}
export interface ResumeApiErrorResponse {
  success: false;
  message?: string;
  code?: string;
  errors?: ResumeValidationError[];
}

