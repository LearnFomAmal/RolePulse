import express from "express";
import cookieParser from "cookie-parser";

import healthRoutes from "./routes/health.routes.js";
import authRoutes from "./modules/auth/auth.routes.js";

const app = express();

app.use(express.json());
app.use(cookieParser());

app.use("/api/v1", healthRoutes);
app.use("/api/v1/auth", authRoutes);

export default app;