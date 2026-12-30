import { Router } from "express";

import { authenticate } from "../../middleware/authenticate.js";
import { authorizeAdmin } from "../../middleware/authorize-admin.js";
import { validateBody, validateParams, validateQuery } from "../../middleware/validate.js";
import { getStats, listUsers, updateUserBlock } from "./admin.controller.js";
import { adminUserIdParamsSchema, adminUserQuerySchema, blockUserBodySchema } from "./admin.validation.js";

const router = Router();

router.use(authenticate, authorizeAdmin);

router.get("/stats", getStats);
router.get("/users", validateQuery(adminUserQuerySchema), listUsers);
router.patch(
  "/users/:id/block",
  validateParams(adminUserIdParamsSchema),
  validateBody(blockUserBodySchema),
  updateUserBlock
);

export default router;
