import type { RequestHandler } from "express";
import mongoose from "mongoose";
import { EventServiceError, createEvent as createEventService, deleteEvent as deleteEventService, getEvent as getEventService, listEvents as listEventsService, updateEvent as updateEventService } from "./events.service.js";
import type { ListEventsQuery } from "./events.validation.js";

const getUserId = (req: Parameters<RequestHandler>[0]): string | null => req.user?._id?.toString() ?? null;
const handleError = (res: Parameters<RequestHandler>[1], error: unknown) => {
  if (error instanceof EventServiceError) return res.status(error.status).json({ success: false, code: error.code, message: error.message });
  if (error instanceof mongoose.Error.ValidationError || error instanceof mongoose.Error.CastError) {
    return res.status(400).json({ success: false, code: "VALIDATION_ERROR", message: "Event data failed validation." });
  }
  console.error("Events API error:", error);
  return res.status(500).json({ success: false, code: "INTERNAL_ERROR", message: "Something went wrong while processing the event request." });
};

export const createEvent: RequestHandler = async (req, res) => {
  const userId = getUserId(req);
  if (!userId) return res.status(401).json({ success: false, message: "Authentication required." });
  try {
    const event = await createEventService(userId, req.body);
    return res.status(201).json({ success: true, data: { event } });
  } catch (error) { return handleError(res, error); }
};

export const listEvents: RequestHandler = async (req, res) => {
  const userId = getUserId(req);
  if (!userId) return res.status(401).json({ success: false, message: "Authentication required." });
  try {
    const events = await listEventsService(userId, res.locals.validatedQuery as ListEventsQuery);
    return res.status(200).json({ success: true, data: { events } });
  } catch (error) { return handleError(res, error); }
};

export const getEvent: RequestHandler = async (req, res) => {
  const userId = getUserId(req);
  if (!userId) return res.status(401).json({ success: false, message: "Authentication required." });
  try {
    const event = await getEventService(userId, res.locals.validatedParams.id);
    return res.status(200).json({ success: true, data: { event } });
  } catch (error) { return handleError(res, error); }
};

export const updateEvent: RequestHandler = async (req, res) => {
  const userId = getUserId(req);
  if (!userId) return res.status(401).json({ success: false, message: "Authentication required." });
  try {
    const event = await updateEventService(userId, res.locals.validatedParams.id, req.body);
    return res.status(200).json({ success: true, data: { event } });
  } catch (error) { return handleError(res, error); }
};

export const deleteEvent: RequestHandler = async (req, res) => {
  const userId = getUserId(req);
  if (!userId) return res.status(401).json({ success: false, message: "Authentication required." });
  try {
    await deleteEventService(userId, res.locals.validatedParams.id);
    return res.status(204).send();
  } catch (error) { return handleError(res, error); }
};
