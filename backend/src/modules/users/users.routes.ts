import {Router} from 'express';
import { generalSettingsSchema ,changePasswordSchema} from './users.validation.js';
import { validateBody } from '../../middleware/validate.js';
import { authenticate } from '../../middleware/authenticate.js';
import { updateGeneralSettings,changePassword } from './users.controller.js';
const router = Router();


router.patch('/me', authenticate, validateBody(generalSettingsSchema), updateGeneralSettings);
router.patch(
  "/me/change-password",
  authenticate,
  validateBody(changePasswordSchema),
  changePassword
);


export default router;