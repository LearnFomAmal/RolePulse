import { createAsyncThunk } from "@reduxjs/toolkit";
import { isAxiosError } from "axios";
import type { RootState } from "../../app/store";
import { fetchAdminStats, fetchAdminUsers, setAdminUserBlocked } from "./admin.service";
import type { AdminApiError, AdminStats, AdminUser, AdminUsersQuery } from "./admin.types";

const toAdminApiError = (error: unknown): AdminApiError => {
  if (isAxiosError<{ message?: string }>(error)) {
    return {
      message: error.response?.data?.message ?? error.message ?? "Admin request failed.",
      status: error.response?.status ?? null,
    };
  }
  if (error instanceof Error) return { message: error.message, status: null };
  return { message: "Something went wrong while processing the admin request.", status: null };
};

export const fetchAdminStatsThunk = createAsyncThunk<
  AdminStats,
  boolean | undefined,
  { state: RootState; rejectValue: AdminApiError }
>("admin/fetchStats", async (_force, { rejectWithValue }) => {
  try { return await fetchAdminStats(); }
  catch (error) { return rejectWithValue(toAdminApiError(error)); }
}, {
  condition: (force, { getState }) => {
    const status = getState().admin.statsStatus;
    return Boolean(force) || (status !== "loading" && status !== "succeeded");
  },
});

export const fetchAdminUsersThunk = createAsyncThunk<
  { users: AdminUser[]; page: import("./admin.types").AdminUserPage },
  AdminUsersQuery,
  { state: RootState; rejectValue: AdminApiError }
>("admin/fetchUsers", async (query, { rejectWithValue }) => {
  try { return await fetchAdminUsers(query); }
  catch (error) { return rejectWithValue(toAdminApiError(error)); }
}, {
  condition: (query, { getState }) => {
    const state = getState().admin;
    const key = `${query.page}:${query.limit}:${query.search}`;
    return Boolean(query.force) || !(state.listKey === key && (state.listStatus === "loading" || state.listStatus === "succeeded"));
  },
});

export const setAdminUserBlockedThunk = createAsyncThunk<
  AdminUser,
  { id: string; isBlocked: boolean },
  { state: RootState; rejectValue: AdminApiError }
>("admin/setUserBlocked", async ({ id, isBlocked }, { rejectWithValue }) => {
  try { return await setAdminUserBlocked(id, isBlocked); }
  catch (error) { return rejectWithValue(toAdminApiError(error)); }
}, {
  condition: (_payload, { getState }) => getState().admin.mutationStatus !== "loading",
});
