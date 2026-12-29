import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import {
  archiveResume,
  createResume,
  downloadResume,
  getResume,
  listResumes,
  permanentlyDeleteResume,
} from "./resumes.controller.js";
import { uploadResumeFile } from "./resumes.upload.js";

const router = Router();

router.use(authenticate);

router.post("/", uploadResumeFile, createResume);
router.get("/", listResumes);
router.get("/:id/download", downloadResume);
router.get("/:id", getResume);
router.patch("/:id/archive", archiveResume);
router.delete("/:id", permanentlyDeleteResume);

export default router;
