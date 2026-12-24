import { neonConfig } from "@neondatabase/serverless";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "@prisma/client";
import dotenv from "dotenv";
import path from "path";
import ws from "ws";

// Ensure .env is loaded if prisma.ts is imported before config/index.ts
dotenv.config({ path: path.join(process.cwd(), ".env") });

// Configure WebSocket constructor for Neon serverless driver across all Node.js / Vercel runtimes
neonConfig.webSocketConstructor = ws;

const cleanEnvUrl = (raw?: string): string | undefined => {
  if (!raw) return undefined;
  const trimmed = raw.trim().replace(/^['"]|['"]$/g, "").trim();
  return trimmed.length > 0 ? trimmed : undefined;
};

const parseHostname = (urlStr?: string): string => {
  if (!urlStr) return "";
  try {
    return new URL(urlStr).hostname.toLowerCase();
  } catch {
    return "";
  }
};

const isLocalHostname = (host: string): boolean =>
  host === "localhost" || host === "127.0.0.1" || host === "::1";

const isNeonHostname = (host: string, rawUrl?: string): boolean => {
  if (process.env.USE_NEON_ADAPTER === "true") return true;
  if (process.env.USE_NEON_ADAPTER === "false") return false;
  if (host) {
    return host.endsWith(".neon.tech") || host.includes(".neon.");
  }
  return Boolean(rawUrl && rawUrl.includes("neon.tech"));
};

const toNeonPooledUrl = (urlStr: string): string => {
  try {
    const parsed = new URL(urlStr);
    const host = parsed.hostname;
    // Upgrade a direct Neon endpoint (ep-xxx.region.aws.neon.tech) to its -pooler endpoint at runtime
    if (
      host.startsWith("ep-") &&
      host.endsWith(".neon.tech") &&
      !host.includes("-pooler.")
    ) {
      const dotIdx = host.indexOf(".");
      if (dotIdx > 3) {
        parsed.hostname = `${host.slice(0, dotIdx)}-pooler${host.slice(dotIdx)}`;
        return parsed.toString();
      }
    }
    return urlStr;
  } catch {
    return urlStr;
  }
};

const DB_ENV_CANDIDATE_KEYS = [
  "DATABASE_URL",
  "POSTGRES_PRISMA_URL",
  "POSTGRES_URL",
  "NEON_DATABASE_URL",
  "DIRECT_URL",
  "POSTGRES_URL_NON_POOLING",
  "DATABASE_URL_UNPOOLED",
] as const;

const resolveRuntimeDatabaseConfig = () => {
  const isServerless = Boolean(
    process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME
  );

  const availableDbEnvKeys = DB_ENV_CANDIDATE_KEYS.filter((key) =>
    Boolean(cleanEnvUrl(process.env[key]))
  );

  // Pick the first candidate URL; on Vercel Serverless, skip localhost URLs if a cloud/Neon URL exists
  let chosenKey: string | null = null;
  let chosenUrl: string | undefined;

  for (const key of DB_ENV_CANDIDATE_KEYS) {
    const candidate = cleanEnvUrl(process.env[key]);
    if (!candidate) continue;
    const host = parseHostname(candidate);
    if (isServerless && isLocalHostname(host)) {
      continue;
    }
    chosenKey = key;
    chosenUrl = candidate;
    break;
  }

  // Fallback to DATABASE_URL even if localhost (e.g. local dev or if no cloud URL was configured on Vercel yet)
  if (!chosenUrl) {
    chosenKey = cleanEnvUrl(process.env.DATABASE_URL) ? "DATABASE_URL" : null;
    chosenUrl = cleanEnvUrl(process.env.DATABASE_URL);
  }

  const rawHost = parseHostname(chosenUrl);
  const isNeon = isNeonHostname(rawHost, chosenUrl);

  if (chosenUrl && isNeon && chosenKey === "DIRECT_URL") {
    chosenUrl = toNeonPooledUrl(chosenUrl);
  }

  const finalHost = parseHostname(chosenUrl);

  return {
    connectionString: chosenUrl,
    envKey: chosenKey,
    host: finalHost || null,
    isNeon,
    isLocalhostOnVercel: Boolean(isServerless && isLocalHostname(finalHost)),
    availableDbEnvKeys,
  };
};

export const prismaConnectionMeta = resolveRuntimeDatabaseConfig();

const createPrismaClient = (): PrismaClient => {
  const { connectionString, isNeon } = prismaConnectionMeta;

  if (connectionString && isNeon) {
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
    ...(connectionString
      ? { datasources: { db: { url: connectionString } } }
      : {}),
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
