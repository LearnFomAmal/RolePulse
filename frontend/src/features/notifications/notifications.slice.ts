import { createSlice } from "@reduxjs/toolkit";
import { clearSession } from "../auth/auth.slice";
import { getCurrentUserThunk, loginThunk, logoutThunk } from "../auth/auth.thunks";
import type { Notification, NotificationPage, NotificationsApiError } from "./notifications.types";
import { fetchNotificationsThunk, fetchUnreadCountThunk, markAllNotificationsReadThunk, markNotificationReadThunk } from "./notifications.thunks";

type RequestStatus = "idle" | "loading" | "succeeded" | "failed";
interface NotificationsState {
  ownerUserId: string | null;
  items: Notification[];
  page: NotificationPage | null;
  unreadCount: number;
  listStatus: RequestStatus;
  countStatus: RequestStatus;
  markAllStatus: RequestStatus;
  listError: NotificationsApiError | null;
  countError: NotificationsApiError | null;
  markAllError: NotificationsApiError | null;
}

const initialState: NotificationsState = {
  ownerUserId: null, items: [], page: null, unreadCount: 0, listStatus: "idle", countStatus: "idle", markAllStatus: "idle",
  listError: null, countError: null, markAllError: null,
};

const notificationsSlice = createSlice({
  name: "notifications",
  initialState,
  reducers: { clearNotifications: () => initialState },
  extraReducers: (builder) => {
    builder
      .addCase(loginThunk.fulfilled, () => initialState)
      .addCase(logoutThunk.fulfilled, () => initialState)
      .addCase(clearSession, () => initialState)
      .addCase(getCurrentUserThunk.fulfilled, () => initialState)
      .addCase(getCurrentUserThunk.rejected, (_state, action) => {
        if (action.payload?.status === 401 || action.payload?.status === 403) return initialState;
      })
      .addCase(fetchNotificationsThunk.pending, (state, action) => { state.ownerUserId = action.meta.arg; state.listStatus = "loading"; state.listError = null; })
      .addCase(fetchNotificationsThunk.fulfilled, (state, action) => { if (state.ownerUserId !== action.payload.userId) return; state.items = action.payload.result.notifications; state.page = action.payload.result.page; state.listStatus = "succeeded"; })
      .addCase(fetchNotificationsThunk.rejected, (state, action) => { if (state.ownerUserId !== action.meta.arg) return; state.listStatus = "failed"; state.listError = action.payload ?? { message: action.error.message ?? "Could not load notifications.", status: null }; })
      .addCase(fetchUnreadCountThunk.pending, (state, action) => { state.ownerUserId = action.meta.arg; state.countStatus = "loading"; state.countError = null; })
      .addCase(fetchUnreadCountThunk.fulfilled, (state, action) => { if (state.ownerUserId !== action.payload.userId) return; state.unreadCount = action.payload.count; state.countStatus = "succeeded"; })
      .addCase(fetchUnreadCountThunk.rejected, (state, action) => { if (state.ownerUserId !== action.meta.arg) return; state.countStatus = "failed"; state.countError = action.payload ?? { message: action.error.message ?? "Could not refresh unread notifications.", status: null }; })
      .addCase(markNotificationReadThunk.fulfilled, (state, action) => {
        if (state.ownerUserId !== action.payload.userId) return;
        const index = state.items.findIndex((item) => item._id === action.payload.notification._id);
        if (index !== -1) {
          if (!state.items[index].readAt && action.payload.notification.readAt) state.unreadCount = Math.max(0, state.unreadCount - 1);
          state.items[index] = action.payload.notification;
        }
      })
      .addCase(markAllNotificationsReadThunk.pending, (state, action) => { state.ownerUserId = action.meta.arg; state.markAllStatus = "loading"; state.markAllError = null; })
      .addCase(markAllNotificationsReadThunk.fulfilled, (state, action) => {
        if (state.ownerUserId !== action.payload.userId) return;
        const readAt = new Date().toISOString();
        state.items.forEach((item) => { if (!item.readAt) item.readAt = readAt; });
        state.unreadCount = 0;
        state.markAllStatus = "succeeded";
      })
      .addCase(markAllNotificationsReadThunk.rejected, (state, action) => {
        if (state.ownerUserId !== action.meta.arg) return;
        state.markAllStatus = "failed";
        state.markAllError = action.payload ?? { message: action.error.message ?? "Could not mark notifications as read.", status: null };
      });
  },
});

export const { clearNotifications } = notificationsSlice.actions;
export default notificationsSlice.reducer;
