import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { validateBody, validateParams, validateQuery } from "../../middleware/validate.js";
import { createEvent, deleteEvent, getEvent, listEvents, updateEvent } from "./events.controller.js";
import { createEventSchema, eventIdParamsSchema, listEventsQuerySchema, updateEventSchema } from "./events.validation.js";

const router = Router();
router.use(authenticate);
router.post("/", validateBody(createEventSchema), createEvent);
router.get("/", validateQuery(listEventsQuerySchema), listEvents);
router.get("/:id", validateParams(eventIdParamsSchema), getEvent);
router.patch("/:id", validateParams(eventIdParamsSchema), validateBody(updateEventSchema), updateEvent);
router.delete("/:id", validateParams(eventIdParamsSchema), deleteEvent);
export default router;
