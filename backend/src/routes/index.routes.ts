import { Router } from "express";

const router = Router();


import authRoutes from "../modules/auth/auth.routes.js";
import usersRoutes from "../modules/users/users.routes.js";


router.use("/auth", authRoutes);
router.use("/users", usersRoutes);

export default router;