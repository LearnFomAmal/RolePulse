import { Router } from "express";

const router = Router();


import authRoutes from "../modules/auth/auth.routes.js";
import usersRoutes from "../modules/users/users.routes.js";
import applicationsRoutes from "../modules/applications/applications.routes.js";
import resumesRoutes from "../modules/resumes/resumes.routes.js";
import eventsRoutes from "../modules/events/events.routes.js";
import notificationsRoutes from "../modules/notifications/notifications.routes.js";
import adminRoutes from "../modules/admin/admin.routes.js";
import aiRoutes from "../modules/ai/ai.routes.js";


router.use("/auth", authRoutes);
router.use("/users", usersRoutes);
router.use("/applications", applicationsRoutes);
router.use("/resumes", resumesRoutes);
router.use("/events", eventsRoutes);
router.use("/notifications", notificationsRoutes);
router.use("/admin", adminRoutes);
router.use("/ai", aiRoutes);

export default router;
