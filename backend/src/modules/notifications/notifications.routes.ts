import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { validateParams, validateQuery } from "../../middleware/validate.js";
import { getUnreadCount, listNotifications, markAllNotificationsRead, markNotificationRead } from "./notifications.controller.js";
import { listNotificationsQuerySchema, notificationIdParamsSchema } from "./notifications.validation.js";

const router = Router();
router.use(authenticate);
router.get("/unread-count", getUnreadCount);
router.patch("/read-all", markAllNotificationsRead);
router.get("/", validateQuery(listNotificationsQuerySchema), listNotifications);
router.patch("/:id/read", validateParams(notificationIdParamsSchema), markNotificationRead);
export default router;
