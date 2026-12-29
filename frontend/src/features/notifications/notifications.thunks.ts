import { createAsyncThunk } from "@reduxjs/toolkit";
import { isAxiosError } from "axios";
import { fetchNotifications, fetchUnreadCount, markAllNotificationsRead, markNotificationRead } from "./notifications.service";
import type { Notification, NotificationsApiError, NotificationsListResult } from "./notifications.types";

interface ApiErrorResponse { message?: string; code?: string }
const toApiError = (error: unknown): NotificationsApiError => {
  if (isAxiosError<ApiErrorResponse>(error)) return { message: error.response?.data?.message ?? error.message ?? "Notification request failed.", status: error.response?.status ?? null, code: error.response?.data?.code };
  if (error instanceof Error) return { message: error.message, status: null };
  return { message: "Something went wrong while loading notifications.", status: null };
};

export const fetchNotificationsThunk = createAsyncThunk<{ userId: string; result: NotificationsListResult }, string, { rejectValue: NotificationsApiError }>(
  "notifications/fetchList", async (userId, { rejectWithValue }) => {
    try { return { userId, result: await fetchNotifications() }; } catch (error) { return rejectWithValue(toApiError(error)); }
  }
);

export const fetchUnreadCountThunk = createAsyncThunk<{ userId: string; count: number }, string, { rejectValue: NotificationsApiError }>(
  "notifications/fetchUnreadCount", async (userId, { rejectWithValue }) => {
    try { return { userId, count: await fetchUnreadCount() }; } catch (error) { return rejectWithValue(toApiError(error)); }
  }
);

export const markNotificationReadThunk = createAsyncThunk<{ userId: string; notification: Notification }, { userId: string; id: string }, { rejectValue: NotificationsApiError }>(
  "notifications/markRead", async ({ userId, id }, { rejectWithValue }) => {
    try { return { userId, notification: await markNotificationRead(id) }; } catch (error) { return rejectWithValue(toApiError(error)); }
  }
);

export const markAllNotificationsReadThunk = createAsyncThunk<{ userId: string; updatedCount: number }, string, { rejectValue: NotificationsApiError }>(
  "notifications/markAllRead", async (userId, { rejectWithValue }) => {
    try { return { userId, updatedCount: await markAllNotificationsRead() }; } catch (error) { return rejectWithValue(toApiError(error)); }
  }
);
