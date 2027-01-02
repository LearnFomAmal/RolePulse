import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { validateBody } from "../../middleware/validate.js";
import {
  addApplicationContact,
  addApplicationNote,
  aiMatchApplication,
  archiveApplication,
  createApplication,
  deleteApplicationContact,
  deleteApplicationNote,
  deleteApplication,
  getApplication,
  getApplicationHistory,
  linkApplicationResume,
  listApplications,
  moveApplicationStage,
  reorderApplications,
  restoreApplication,
  updateApplication,
} from "./applications.controller.js";
import {
  createApplicationContactSchema,
  createApplicationNoteSchema,
  createApplicationSchema,
  linkApplicationResumeSchema,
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
router.post(
  "/:id/notes",
  validateBody(createApplicationNoteSchema),
  addApplicationNote
);
router.delete("/:id/notes/:noteId", deleteApplicationNote);
router.post(
  "/:id/contacts",
  validateBody(createApplicationContactSchema),
  addApplicationContact
);
router.delete("/:id/contacts/:contactId", deleteApplicationContact);
router.post("/", validateBody(createApplicationSchema), createApplication);
router.get("/", listApplications);
router.get("/:id/history", getApplicationHistory);
router.post("/:id/ai-match", aiMatchApplication);
router.get("/:id", getApplication);
router.patch(
  "/:id/stage",
  validateBody(moveApplicationStageSchema),
  moveApplicationStage
);
router.patch(
  "/:id/resume",
  validateBody(linkApplicationResumeSchema),
  linkApplicationResume
);
router.patch("/:id", validateBody(updateApplicationSchema), updateApplication);
router.patch("/:id/archive", archiveApplication);
router.patch("/:id/restore", restoreApplication);
router.delete("/:id", deleteApplication);

export default router;
