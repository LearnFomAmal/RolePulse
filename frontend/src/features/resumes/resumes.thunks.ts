import { createAsyncThunk } from "@reduxjs/toolkit";
import { isAxiosError } from "axios";
import type { Application, LinkApplicationResumeRequest } from "../applications/applications.types";
import {
  archiveResume,
  deleteResume,
  downloadResume,
  fetchResume,
  fetchResumes,
  linkApplicationResume,
  uploadResume,
} from "./resumes.service";
import type {
  ResumeApiError,
  ResumeApiErrorResponse,
  ResumeDownloadData,
  ResumeMetadata,
  UploadResumeRequest,
} from "./resumes.types";

const toResumeApiError = (error: unknown): ResumeApiError => {
  if (isAxiosError<ResumeApiErrorResponse>(error)) {
    return {
      message: error.response?.data?.message ?? error.message ?? "Resume request failed.",
      status: error.response?.status ?? null,
      code: error.response?.data?.code,
      errors: error.response?.data?.errors,
    };
  }
  if (error instanceof Error) return { message: error.message, status: null };
  return { message: "Something went wrong while processing resumes.", status: null };
};

export const fetchResumesThunk = createAsyncThunk<ResumeMetadata[], void, { rejectValue: ResumeApiError }>(
  "resumes/fetch",
  async (_, { rejectWithValue }) => {
    try { return await fetchResumes(); }
    catch (error) { return rejectWithValue(toResumeApiError(error)); }
  }
);

export const fetchResumeThunk = createAsyncThunk<ResumeMetadata, string, { rejectValue: ResumeApiError }>(
  "resumes/fetchOne",
  async (id, { rejectWithValue }) => {
    try { return await fetchResume(id); }
    catch (error) { return rejectWithValue(toResumeApiError(error)); }
  }
);

export const downloadResumeThunk = createAsyncThunk<
  { resumeId: string; download: ResumeDownloadData }, string,
  { rejectValue: ResumeApiError }
>("resumes/download", async (id, { rejectWithValue }) => {
  try { return { resumeId: id, download: await downloadResume(id) }; }
  catch (error) { return rejectWithValue(toResumeApiError(error)); }
});

export const uploadResumeThunk = createAsyncThunk<ResumeMetadata, UploadResumeRequest, { rejectValue: ResumeApiError }>(
  "resumes/upload",
  async (payload, { rejectWithValue }) => {
    try { return await uploadResume(payload); }
    catch (error) { return rejectWithValue(toResumeApiError(error)); }
  }
);

export const archiveResumeThunk = createAsyncThunk<ResumeMetadata, string, { rejectValue: ResumeApiError }>(
  "resumes/archive",
  async (id, { rejectWithValue }) => {
    try { return await archiveResume(id); }
    catch (error) { return rejectWithValue(toResumeApiError(error)); }
  }
);

export const deleteResumeThunk = createAsyncThunk<string, string, { rejectValue: ResumeApiError }>(
  "resumes/delete",
  async (id, { rejectWithValue }) => {
    try { await deleteResume(id); return id; }
    catch (error) { return rejectWithValue(toResumeApiError(error)); }
  }
);

export const linkApplicationResumeThunk = createAsyncThunk<
  Application,
  { applicationId: string; payload: LinkApplicationResumeRequest },
  { rejectValue: ResumeApiError }
>("resumes/linkApplication", async ({ applicationId, payload }, { rejectWithValue }) => {
  try { return await linkApplicationResume(applicationId, payload); }
  catch (error) { return rejectWithValue(toResumeApiError(error)); }
});
