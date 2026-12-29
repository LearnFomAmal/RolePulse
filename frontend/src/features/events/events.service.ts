import api from "../../lib/axios";
import type { CreateEventPayload, Event, EventTypeResponse, EventsListResponse, UpdateEventPayload } from "./events.types";
export const fetchEventsByApplication = async (applicationId: string): Promise<Event[]> => {
  const response = await api.get<EventsListResponse>("/events", { params: { applicationId } });
  return response.data.data.events;
};
export const fetchAllEvents = async (): Promise<Event[]> => {
  const response = await api.get<EventsListResponse>("/events");
  return response.data.data.events;
};
export const createEvent = async (payload: CreateEventPayload): Promise<Event> => {
  const response = await api.post<EventTypeResponse>("/events", payload);
  return response.data.data.event;
};
export const updateEvent = async (id: string, payload: UpdateEventPayload): Promise<Event> => {
  const response = await api.patch<EventTypeResponse>(`/events/${id}`, payload);
  return response.data.data.event;
};
export const deleteEvent = async (id: string): Promise<void> => { await api.delete<void>(`/events/${id}`); };

