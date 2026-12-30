import { createSlice } from "@reduxjs/toolkit";
import type { AdminApiError, AdminStats, AdminUser, AdminUserPage } from "./admin.types";
import { fetchAdminStatsThunk, fetchAdminUsersThunk, setAdminUserBlockedThunk } from "./admin.thunks";

type RequestStatus = "idle" | "loading" | "succeeded" | "failed";

interface AdminState {
  stats: AdminStats | null;
  statsStatus: RequestStatus;
  statsError: AdminApiError | null;
  users: AdminUser[];
  page: AdminUserPage;
  listStatus: RequestStatus;
  listError: AdminApiError | null;
  listKey: string | null;
  listRequestId: string | null;
  mutationStatus: RequestStatus;
  mutationError: AdminApiError | null;
}

const initialState: AdminState = {
  stats: null,
  statsStatus: "idle",
  statsError: null,
  users: [],
  page: { page: 1, limit: 10, total: 0, totalPages: 0 },
  listStatus: "idle",
  listError: null,
  listKey: null,
  listRequestId: null,
  mutationStatus: "idle",
  mutationError: null,
};

const adminSlice = createSlice({
  name: "admin",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchAdminStatsThunk.pending, (state) => {
        state.statsStatus = "loading";
        state.statsError = null;
      })
      .addCase(fetchAdminStatsThunk.fulfilled, (state, action) => {
        state.stats = action.payload;
        state.statsStatus = "succeeded";
        state.statsError = null;
      })
      .addCase(fetchAdminStatsThunk.rejected, (state, action) => {
        if (action.meta.condition) return;
        state.statsStatus = "failed";
        state.statsError = action.payload ?? { message: action.error.message ?? "Unable to load statistics.", status: null };
      })
      .addCase(fetchAdminUsersThunk.pending, (state, action) => {
        state.listStatus = "loading";
        state.listError = null;
        state.listKey = `${action.meta.arg.page}:${action.meta.arg.limit}:${action.meta.arg.search}`;
        state.listRequestId = action.meta.requestId;
      })
      .addCase(fetchAdminUsersThunk.fulfilled, (state, action) => {
        if (state.listRequestId !== action.meta.requestId) return;
        state.users = action.payload.users;
        state.page = action.payload.page;
        state.listStatus = "succeeded";
        state.listError = null;
      })
      .addCase(fetchAdminUsersThunk.rejected, (state, action) => {
        if (action.meta.condition || state.listRequestId !== action.meta.requestId) return;
        state.listStatus = "failed";
        state.listError = action.payload ?? { message: action.error.message ?? "Unable to load users.", status: null };
      })
      .addCase(setAdminUserBlockedThunk.pending, (state) => {
        state.mutationStatus = "loading";
        state.mutationError = null;
      })
      .addCase(setAdminUserBlockedThunk.fulfilled, (state, action) => {
        const index = state.users.findIndex((user) => user._id === action.payload._id);
        if (index !== -1) state.users[index] = action.payload;
        state.mutationStatus = "succeeded";
        state.mutationError = null;
      })
      .addCase(setAdminUserBlockedThunk.rejected, (state, action) => {
        if (action.meta.condition) return;
        state.mutationStatus = "failed";
        state.mutationError = action.payload ?? { message: action.error.message ?? "Unable to update user status.", status: null };
      });
  },
});

export default adminSlice.reducer;
