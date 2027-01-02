import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { getUsage } from "./ai.controller.js";

const router = Router();
router.use(authenticate);
router.get("/usage", getUsage);

export default router;
