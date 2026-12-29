import { createAsyncThunk } from "@reduxjs/toolkit";
import { isAxiosError } from "axios";
import { createEvent, deleteEvent, fetchAllEvents, fetchEventsByApplication, updateEvent } from "./events.service";
import type { CreateEventPayload, Event, EventsApiError, UpdateEventPayload } from "./events.types";
interface ApiErrorResponse { message?: string; code?: string }
const toApiError = (error: unknown): EventsApiError => {
  if (isAxiosError<ApiErrorResponse>(error)) return { message: error.response?.data?.message ?? error.message ?? "Event request failed.", status: error.response?.status ?? null, code: error.response?.data?.code };
  if (error instanceof Error) return { message: error.message, status: null };
  return { message: "Something went wrong while processing events.", status: null };
};
export const fetchEventsByApplicationThunk = createAsyncThunk<{ applicationId: string; events: Event[] }, string, { rejectValue: EventsApiError }>(
  "events/fetchByApplication", async (applicationId, { rejectWithValue }) => {
    try { return { applicationId, events: await fetchEventsByApplication(applicationId) }; }
    catch (error) { return rejectWithValue(toApiError(error)); }
  }
);
export const fetchCalendarEventsThunk = createAsyncThunk<{ userId: string; events: Event[] }, string, { rejectValue: EventsApiError }>(
  "events/fetchCalendarEvents", async (userId, { rejectWithValue }) => {
    try { return { userId, events: await fetchAllEvents() }; }
    catch (error) { return rejectWithValue(toApiError(error)); }
  }
);
export const createEventThunk = createAsyncThunk<{ applicationId: string; event: Event }, CreateEventPayload, { rejectValue: EventsApiError }>(
  "events/create", async (payload, { rejectWithValue }) => {
    try { return { applicationId: payload.applicationId, event: await createEvent(payload) }; }
    catch (error) { return rejectWithValue(toApiError(error)); }
  }
);
export const updateEventThunk = createAsyncThunk<{ applicationId: string; event: Event }, { applicationId: string; id: string; payload: UpdateEventPayload }, { rejectValue: EventsApiError }>(
  "events/update", async ({ applicationId, id, payload }, { rejectWithValue }) => {
    try { return { applicationId, event: await updateEvent(id, payload) }; }
    catch (error) { return rejectWithValue(toApiError(error)); }
  }
);
export const deleteEventThunk = createAsyncThunk<{ applicationId: string; id: string }, { applicationId: string; id: string }, { rejectValue: EventsApiError }>(
  "events/delete", async ({ applicationId, id }, { rejectWithValue }) => {
    try { await deleteEvent(id); return { applicationId, id }; }
    catch (error) { return rejectWithValue(toApiError(error)); }
  }
);

