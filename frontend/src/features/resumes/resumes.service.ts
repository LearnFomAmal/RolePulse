import api from "../../lib/axios";
import type { Application, ApiSuccess, LinkApplicationResumeRequest } from "../applications/applications.types";
import type {
  ArchiveResumeResponse,
  DownloadResumeResponse,
  GetResumeResponse,
  ListResumesResponse,
  ResumeDownloadData,
  ResumeMetadata,
  UploadResumeRequest,
  UploadResumeResponse,
} from "./resumes.types";

export const uploadResume = async (payload: UploadResumeRequest): Promise<ResumeMetadata> => {
  const formData = new FormData();
  formData.append("title", payload.title);
  formData.append("file", payload.file);
  const response = await api.post<UploadResumeResponse>("/resumes", formData);
  return response.data.data.resume;
};

export const fetchResumes = async (): Promise<ResumeMetadata[]> => {
  const response = await api.get<ListResumesResponse>("/resumes");
  return response.data.data.resumes;
};

export const fetchResume = async (id: string): Promise<ResumeMetadata> => {
  const response = await api.get<GetResumeResponse>(`/resumes/${id}`);
  return response.data.data.resume;
};

export const downloadResume = async (id: string): Promise<ResumeDownloadData> => {
  const response = await api.get<DownloadResumeResponse>(`/resumes/${id}/download`);
  return response.data.data.download;
};

export const archiveResume = async (id: string): Promise<ResumeMetadata> => {
  const response = await api.patch<ArchiveResumeResponse>(`/resumes/${id}/archive`);
  return response.data.data.resume;
};

export const deleteResume = async (id: string): Promise<void> => {
  await api.delete<void>(`/resumes/${id}`);
};

export const linkApplicationResume = async (
  applicationId: string,
  payload: LinkApplicationResumeRequest
): Promise<Application> => {
  const response = await api.patch<ApiSuccess<{ application: Application }>>(
    `/applications/${applicationId}/resume`,
    payload
  );
  return response.data.data.application;
};
