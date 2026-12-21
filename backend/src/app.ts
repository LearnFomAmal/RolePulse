import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import healthRoutes from "./routes/health.routes.js";
import authRoutes from "./modules/auth/auth.routes.js";

const app = express();
app.use(cors({
  origin: process.env.FRONTEND_URL || "http://localhost:5173",
  credentials: true,
}));
app.use(express.json());
app.use(cookieParser());

app.use("/api/v1", healthRoutes);
app.use("/api/v1/auth", authRoutes);

export default app;