import express from "express";
import cors from "cors";
import cookieParser from 'cookie-parser';
import router from "./app/routes";
import config from "./app/config";
import { prismaConnectionMeta } from "./shared/prisma";

import { notFoundHandler } from "./app/middlewares/notFound";
import globalErrorHandler from "./app/middlewares/globalErrorHandler";
const app = express();

app.use(
  cors({
    origin: true,
    credentials: true,
  })
);
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));

app.use(cookieParser());
app.get("/", (req, res) => {
  res.send({ message: "Health Care Server is running!" });
});

app.get("/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "ok",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    database: {
      envKey: prismaConnectionMeta.envKey,
      host: prismaConnectionMeta.host,
      isNeon: prismaConnectionMeta.isNeon,
      isLocalhostOnVercel: prismaConnectionMeta.isLocalhostOnVercel,
      availableDbEnvKeys: prismaConnectionMeta.availableDbEnvKeys,
    },
    ...(config.configWarnings.length > 0
      ? { configWarnings: config.configWarnings }
      : {}),
  });
});

app.use("/api/v1", router);
app.use("/api", router);
app.use(notFoundHandler)
app.use(globalErrorHandler)
export default app;
