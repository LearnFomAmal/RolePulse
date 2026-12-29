import { createSlice } from "@reduxjs/toolkit";
import type { ResumeApiError, ResumeDownloadData, ResumeMetadata } from "./resumes.types";
import {
  archiveResumeThunk,
  deleteResumeThunk,
  downloadResumeThunk,
  fetchResumeThunk,
  fetchResumesThunk,
  uploadResumeThunk,
} from "./resumes.thunks";

export type ResumeRequestStatus = "idle" | "loading" | "succeeded" | "failed";

interface ResumeMutationState {
  status: ResumeRequestStatus;
  error: ResumeApiError | null;
}

export interface ResumesState {
  items: ResumeMetadata[];
  selectedResume: ResumeMetadata | null;
  listStatus: ResumeRequestStatus;
  listError: ResumeApiError | null;
  detailStatus: ResumeRequestStatus;
  detailError: ResumeApiError | null;
  download: ResumeDownloadData | null;
  downloadStatus: ResumeRequestStatus;
  downloadError: ResumeApiError | null;
  mutations: {
    upload: ResumeMutationState;
    archive: ResumeMutationState;
    delete: ResumeMutationState;
  };
}

const idleMutation = (): ResumeMutationState => ({ status: "idle", error: null });

const initialState: ResumesState = {
  items: [], selectedResume: null,
  listStatus: "idle", listError: null,
  detailStatus: "idle", detailError: null,
  download: null, downloadStatus: "idle", downloadError: null,
  mutations: { upload: idleMutation(), archive: idleMutation(), delete: idleMutation() },
};

const upsertResume = (state: ResumesState, resume: ResumeMetadata) => {
  const index = state.items.findIndex((item) => item._id === resume._id);
  if (resume.archivedAt) state.items = state.items.filter((item) => item._id !== resume._id);
  else if (index === -1) state.items.unshift(resume);
  else state.items[index] = resume;
  if (state.selectedResume?._id === resume._id) state.selectedResume = resume;
};

const resumesSlice = createSlice({
  name: "resumes",
  initialState,
  reducers: {
    clearResumeDownload: (state) => {
      state.download = null;
      state.downloadStatus = "idle";
      state.downloadError = null;
    },
    clearSelectedResume: (state) => {
      state.selectedResume = null;
      state.detailStatus = "idle";
      state.detailError = null;
      state.download = null;
      state.downloadStatus = "idle";
      state.downloadError = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchResumesThunk.pending, (state) => { state.listStatus = "loading"; state.listError = null; })
      .addCase(fetchResumesThunk.fulfilled, (state, action) => {
        state.items = action.payload;
        state.listStatus = "succeeded";
        state.listError = null;
      })
      .addCase(fetchResumesThunk.rejected, (state, action) => {
        state.listStatus = "failed";
        state.listError = action.payload ?? { message: action.error.message ?? "Unable to load resumes.", status: null };
      })
      .addCase(fetchResumeThunk.pending, (state) => { state.detailStatus = "loading"; state.detailError = null; })
      .addCase(fetchResumeThunk.fulfilled, (state, action) => {
        state.selectedResume = action.payload;
        state.detailStatus = "succeeded";
        state.detailError = null;
      })
      .addCase(fetchResumeThunk.rejected, (state, action) => {
        state.detailStatus = "failed";
        state.detailError = action.payload ?? { message: action.error.message ?? "Unable to load resume details.", status: null };
      })
      .addCase(downloadResumeThunk.pending, (state) => {
        state.download = null;
        state.downloadStatus = "loading";
        state.downloadError = null;
      })
      .addCase(downloadResumeThunk.fulfilled, (state, action) => {
        state.download = action.payload.download;
        state.downloadStatus = "succeeded";
        state.downloadError = null;
      })
      .addCase(downloadResumeThunk.rejected, (state, action) => {
        state.downloadStatus = "failed";
        state.downloadError = action.payload ?? { message: action.error.message ?? "Unable to prepare resume download.", status: null };
      })
      .addCase(uploadResumeThunk.pending, (state) => { state.mutations.upload = { status: "loading", error: null }; })
      .addCase(uploadResumeThunk.fulfilled, (state, action) => {
        upsertResume(state, action.payload);
        state.mutations.upload = { status: "succeeded", error: null };
      })
      .addCase(uploadResumeThunk.rejected, (state, action) => {
        state.mutations.upload = { status: "failed", error: action.payload ?? { message: action.error.message ?? "Unable to upload resume.", status: null } };
      })
      .addCase(archiveResumeThunk.pending, (state) => { state.mutations.archive = { status: "loading", error: null }; })
      .addCase(archiveResumeThunk.fulfilled, (state, action) => {
        upsertResume(state, action.payload);
        state.mutations.archive = { status: "succeeded", error: null };
      })
      .addCase(archiveResumeThunk.rejected, (state, action) => {
        state.mutations.archive = { status: "failed", error: action.payload ?? { message: action.error.message ?? "Unable to archive resume.", status: null } };
      })
      .addCase(deleteResumeThunk.pending, (state) => { state.mutations.delete = { status: "loading", error: null }; })
      .addCase(deleteResumeThunk.fulfilled, (state, action) => {
        state.items = state.items.filter((item) => item._id !== action.payload);
        if (state.selectedResume?._id === action.payload) state.selectedResume = null;
        state.mutations.delete = { status: "succeeded", error: null };
      })
      .addCase(deleteResumeThunk.rejected, (state, action) => {
        state.mutations.delete = { status: "failed", error: action.payload ?? { message: action.error.message ?? "Unable to delete resume.", status: null } };
      });
  },
});

export const { clearResumeDownload, clearSelectedResume } = resumesSlice.actions;
export default resumesSlice.reducer;
