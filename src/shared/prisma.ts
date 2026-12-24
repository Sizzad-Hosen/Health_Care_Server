import { neonConfig } from "@neondatabase/serverless";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "@prisma/client";
import dotenv from "dotenv";
import path from "path";
import ws from "ws";

// Ensure .env is loaded if prisma.ts is imported before config/index.ts (e.g. CLI scripts or tests)
dotenv.config({ path: path.join(process.cwd(), ".env") });

// Configure WebSocket constructor for Neon serverless driver across all Node.js / Vercel runtimes
neonConfig.webSocketConstructor = ws;

const isNeonDatabaseUrl = (url?: string): boolean => {
  if (!url) return false;
  if (process.env.USE_NEON_ADAPTER === "true") return true;
  if (process.env.USE_NEON_ADAPTER === "false") return false;

  try {
    const parsed = new URL(url.trim());
    return (
      parsed.hostname.endsWith(".neon.tech") ||
      parsed.hostname.includes(".neon.")
    );
  } catch {
    return url.includes("neon.tech");
  }
};

const createPrismaClient = (): PrismaClient => {
  const connectionString = process.env.DATABASE_URL?.trim();

  if (connectionString && isNeonDatabaseUrl(connectionString)) {
    const adapter = new PrismaNeon({
      connectionString,
      max: Number(process.env.DB_POOL_MAX) || 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 15_000,
    });

    return new PrismaClient({
      adapter,
      log:
        process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
    });
  }

  return new PrismaClient({
    log:
      process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });
};

type GlobalWithPrisma = typeof globalThis & {
  __healthCarePrisma?: PrismaClient;
};

const globalForPrisma = globalThis as GlobalWithPrisma;

// Reuse a single PrismaClient across hot-reloads in development and warm invocations in Vercel Serverless
const prisma: PrismaClient =
  globalForPrisma.__healthCarePrisma ?? createPrismaClient();

globalForPrisma.__healthCarePrisma = prisma;

export default prisma;
