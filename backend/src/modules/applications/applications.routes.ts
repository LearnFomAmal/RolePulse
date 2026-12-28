import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { validateBody } from "../../middleware/validate.js";
import {
  archiveApplication,
  createApplication,
  deleteApplication,
  getApplication,
  getApplicationHistory,
  listApplications,
  moveApplicationStage,
  reorderApplications,
  restoreApplication,
  updateApplication,
} from "./applications.controller.js";
import {
  createApplicationSchema,
  moveApplicationStageSchema,
  reorderApplicationsSchema,
  updateApplicationSchema,
} from "./applications.validation.js";

const router = Router();

router.use(authenticate);

router.put(
  "/positions",
  validateBody(reorderApplicationsSchema),
  reorderApplications
);
router.post("/", validateBody(createApplicationSchema), createApplication);
router.get("/", listApplications);
router.get("/:id/history", getApplicationHistory);
router.get("/:id", getApplication);
router.patch(
  "/:id/stage",
  validateBody(moveApplicationStageSchema),
  moveApplicationStage
);
router.patch("/:id", validateBody(updateApplicationSchema), updateApplication);
router.patch("/:id/archive", archiveApplication);
router.patch("/:id/restore", restoreApplication);
router.delete("/:id", deleteApplication);

export default router;
