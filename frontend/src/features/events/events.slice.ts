import { createSlice } from "@reduxjs/toolkit";
import type { Event, EventsApiError } from "./events.types";
import { createEventThunk, deleteEventThunk, fetchEventsByApplicationThunk, updateEventThunk } from "./events.thunks";
export type EventsRequestStatus = "idle" | "loading" | "succeeded" | "failed";
interface EventsState {
  applicationId: string | null; items: Event[]; listStatus: EventsRequestStatus; listError: EventsApiError | null;
  createStatus: EventsRequestStatus; updateStatus: EventsRequestStatus; deleteStatus: EventsRequestStatus;
}
const initialState: EventsState = { applicationId: null, items: [], listStatus: "idle", listError: null, createStatus: "idle", updateStatus: "idle", deleteStatus: "idle" };
const upsertEvent = (state: EventsState, event: Event) => {
  const index = state.items.findIndex((item) => item._id === event._id);
  if (index === -1) state.items.push(event); else state.items[index] = event;
  state.items.sort((left, right) => left.scheduledAt.localeCompare(right.scheduledAt));
  state.listStatus = "succeeded";
  state.listError = null;
};
const eventsSlice = createSlice({
  name: "events", initialState, reducers: { clearEvents: () => initialState },
  extraReducers: (builder) => {
    builder
      .addCase(fetchEventsByApplicationThunk.pending, (state, action) => { state.applicationId = action.meta.arg; state.items = []; state.listStatus = "loading"; state.listError = null; })
      .addCase(fetchEventsByApplicationThunk.fulfilled, (state, action) => { if (state.applicationId !== action.payload.applicationId) return; state.items = action.payload.events; state.listStatus = "succeeded"; })
      .addCase(fetchEventsByApplicationThunk.rejected, (state, action) => { if (state.applicationId !== action.meta.arg) return; state.listStatus = "failed"; state.listError = action.payload ?? { message: action.error.message ?? "Unable to load events.", status: null }; })
      .addCase(createEventThunk.pending, (state) => { state.createStatus = "loading"; })
      .addCase(createEventThunk.fulfilled, (state, action) => { state.createStatus = "succeeded"; if (state.applicationId === action.payload.applicationId) upsertEvent(state, action.payload.event); })
      .addCase(createEventThunk.rejected, (state) => { state.createStatus = "failed"; })
      .addCase(updateEventThunk.pending, (state) => { state.updateStatus = "loading"; })
      .addCase(updateEventThunk.fulfilled, (state, action) => { state.updateStatus = "succeeded"; if (state.applicationId === action.payload.applicationId) upsertEvent(state, action.payload.event); })
      .addCase(updateEventThunk.rejected, (state) => { state.updateStatus = "failed"; })
      .addCase(deleteEventThunk.pending, (state) => { state.deleteStatus = "loading"; })
      .addCase(deleteEventThunk.fulfilled, (state, action) => { state.deleteStatus = "succeeded"; if (state.applicationId === action.payload.applicationId) { state.items = state.items.filter((event) => event._id !== action.payload.id); state.listStatus = "succeeded"; state.listError = null; } })
      .addCase(deleteEventThunk.rejected, (state) => { state.deleteStatus = "failed"; });
  },
});
export const { clearEvents } = eventsSlice.actions;
export default eventsSlice.reducer;

