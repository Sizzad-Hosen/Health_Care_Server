import dotenv from "dotenv";
import path from "path";
import { z } from "zod";

dotenv.config({ path: path.join(process.cwd(), ".env") });

const vercelOrigin = process.env.VERCEL_URL
  ? `https://${process.env.VERCEL_URL.trim()}`
  : "http://localhost:5000";

const trimOpt = (val?: string) => {
  const t = val?.trim();
  return t && t.length > 0 ? t : undefined;
};

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    PORT: z.coerce.number().int().positive().default(5000),
    DATABASE_URL: z
      .string()
      .trim()
      .min(1, "DATABASE_URL is required")
      .refine(
        (value) => !value.includes("USER:PASSWORD"),
        "DATABASE_URL still contains placeholder credentials"
      ),
    DIRECT_URL: z
      .string()
      .trim()
      .optional()
      .refine(
        (value) => !value || !value.includes("USER:PASSWORD"),
        "DIRECT_URL still contains placeholder credentials"
      ),
    JWT_SECRET: z.string().trim().min(1, "JWT_SECRET is required"),
    EXPIRE_IN: z.string().trim().default("1h"),
    REFRESH_TOKEN_SECRET: z
      .string()
      .trim()
      .min(1, "REFRESH_TOKEN_SECRET is required"),
    REFRESH_TOKEN_EXPIRES_IN: z.string().trim().default("30d"),
    RESET_PASS_TOKEN: z.string().trim().optional(),
    RESET_PASS_TOKEN_EXPIRES_IN: z.string().trim().default("15m"),
    RESET_PASS_URL: z.string().trim().url().optional(),
    FRONTEND_URL: z.string().trim().url().optional(),
    BACKEND_URL: z.string().trim().url().optional(),
    EMAIL: z.string().trim().optional().default(""),
    APP_PASS: z.string().trim().optional().default(""),
    SALT_ROUND: z.coerce.number().int().positive().default(12),
    CLOUDINARY_CLOUD_NAME: z.string().trim().optional().default(""),
    CLOUDINARY_API_KEY: z.string().trim().optional().default(""),
    CLOUDINARY_API_SECRET: z.string().trim().optional().default(""),
    STORE_ID: z.string().trim().optional().default(""),
    STORE_PASS: z.string().trim().optional(),
    STORE_PASSWORD: z.string().trim().optional(),
    SSL_COMMERZ_MODE: z.string().trim().optional().default("sandbox"),
    SUCCESS_URL: z.string().trim().url().optional(),
    CANCEL_URL: z.string().trim().url().optional(),
    FAIL_URL: z.string().trim().url().optional(),
    SSL_PAYMENT_API: z
      .string()
      .trim()
      .url()
      .default("https://sandbox.sslcommerz.com/gwprocess/v3/api.php"),
    SSL_VALIDATIOIN_API: z
      .string()
      .trim()
      .url()
      .default(
        "https://sandbox.sslcommerz.com/validator/api/validationserverAPI.php"
      ),
    GOOGLE_CLIENT_ID: z.string().trim().optional(),
    GOOGLE_CLIENT_SECRET: z.string().trim().optional(),
  });

const parsedEnv = envSchema.safeParse(process.env);

let configWarnings: string[] = [];

if (!parsedEnv.success) {
  configWarnings = parsedEnv.error.issues.map(
    (issue) => `${issue.path.join(".")}: ${issue.message}`
  );
  const formattedErrors = configWarnings.join("; ");

  if (!process.env.VERCEL) {
    throw new Error(`Invalid environment configuration: ${formattedErrors}`);
  } else {
    console.error(
      `[Vercel Config Warning] Missing or invalid environment variables: ${formattedErrors}`
    );
  }
}

const raw = process.env;
const env = parsedEnv.success
  ? parsedEnv.data
  : {
      NODE_ENV: "production" as const,
      PORT: 5000,
      DATABASE_URL: trimOpt(raw.DATABASE_URL) || "",
      DIRECT_URL: trimOpt(raw.DIRECT_URL),
      JWT_SECRET: trimOpt(raw.JWT_SECRET) || "",
      EXPIRE_IN: trimOpt(raw.EXPIRE_IN) || "1h",
      REFRESH_TOKEN_SECRET:
        trimOpt(raw.REFRESH_TOKEN_SECRET) || trimOpt(raw.JWT_SECRET) || "",
      REFRESH_TOKEN_EXPIRES_IN: trimOpt(raw.REFRESH_TOKEN_EXPIRES_IN) || "30d",
      RESET_PASS_TOKEN:
        trimOpt(raw.RESET_PASS_TOKEN) || trimOpt(raw.JWT_SECRET),
      RESET_PASS_TOKEN_EXPIRES_IN:
        trimOpt(raw.RESET_PASS_TOKEN_EXPIRES_IN) || "15m",
      RESET_PASS_URL: trimOpt(raw.RESET_PASS_URL),
      FRONTEND_URL: trimOpt(raw.FRONTEND_URL),
      BACKEND_URL: trimOpt(raw.BACKEND_URL),
      EMAIL: trimOpt(raw.EMAIL) || "",
      APP_PASS: trimOpt(raw.APP_PASS) || "",
      SALT_ROUND: Number(raw.SALT_ROUND) || 12,
      CLOUDINARY_CLOUD_NAME: trimOpt(raw.CLOUDINARY_CLOUD_NAME) || "",
      CLOUDINARY_API_KEY: trimOpt(raw.CLOUDINARY_API_KEY) || "",
      CLOUDINARY_API_SECRET: trimOpt(raw.CLOUDINARY_API_SECRET) || "",
      STORE_ID: trimOpt(raw.STORE_ID) || "",
      STORE_PASS: trimOpt(raw.STORE_PASS),
      STORE_PASSWORD: trimOpt(raw.STORE_PASSWORD),
      SSL_COMMERZ_MODE: trimOpt(raw.SSL_COMMERZ_MODE) || "sandbox",
      SUCCESS_URL: trimOpt(raw.SUCCESS_URL),
      CANCEL_URL: trimOpt(raw.CANCEL_URL),
      FAIL_URL: trimOpt(raw.FAIL_URL),
      SSL_PAYMENT_API:
        trimOpt(raw.SSL_PAYMENT_API) ||
        "https://sandbox.sslcommerz.com/gwprocess/v3/api.php",
      SSL_VALIDATIOIN_API:
        trimOpt(raw.SSL_VALIDATIOIN_API) ||
        "https://sandbox.sslcommerz.com/validator/api/validationserverAPI.php",
      GOOGLE_CLIENT_ID: trimOpt(raw.GOOGLE_CLIENT_ID),
      GOOGLE_CLIENT_SECRET: trimOpt(raw.GOOGLE_CLIENT_SECRET),
    };

const safeOrigin = (urlStr?: string, fallback = "http://localhost:3000") => {
  if (!urlStr) return fallback;
  try {
    return new URL(urlStr).origin;
  } catch {
    return fallback;
  }
};

const derivedFrontendOrigin =
  env.FRONTEND_URL || safeOrigin(env.RESET_PASS_URL, "http://localhost:3000");
const derivedBackendOrigin =
  env.BACKEND_URL || safeOrigin(env.SUCCESS_URL, vercelOrigin);

export default {
  env: env.NODE_ENV,
  port: env.PORT,
  databaseUrl: env.DATABASE_URL,
  directUrl: env.DIRECT_URL || env.DATABASE_URL,
  frontendUrl: derivedFrontendOrigin,
  backendUrl: derivedBackendOrigin,
  configWarnings,
  jwt: {
    jwt_secret: env.JWT_SECRET,
    expires_in: env.EXPIRE_IN,
    refresh_token_secret: env.REFRESH_TOKEN_SECRET,
    refresh_token_expires_in: env.REFRESH_TOKEN_EXPIRES_IN,
    reset_pass_secret: env.RESET_PASS_TOKEN || env.JWT_SECRET,
    reset_pass_token_expires_in: env.RESET_PASS_TOKEN_EXPIRES_IN,
  },
  reset_pass_link:
    env.RESET_PASS_URL || `${derivedFrontendOrigin}/reset-password`,
  email: env.EMAIL,
  app_pass: env.APP_PASS,
  salt_round: env.SALT_ROUND,
  cloudinary_name: env.CLOUDINARY_CLOUD_NAME,
  cloudinary_api_key: env.CLOUDINARY_API_KEY,
  cloudinary_api_secret: env.CLOUDINARY_API_SECRET,
  ssl: {
    storeId: env.STORE_ID,
    storePass: (env.STORE_PASSWORD || env.STORE_PASS || "") as string,
    mode: env.SSL_COMMERZ_MODE,
    successUrl:
      env.SUCCESS_URL || `${derivedBackendOrigin}/api/v1/payments/success`,
    cancelUrl:
      env.CANCEL_URL || `${derivedBackendOrigin}/api/v1/payments/cancel`,
    failUrl: env.FAIL_URL || `${derivedBackendOrigin}/api/v1/payments/fail`,
    ipnUrl: `${derivedBackendOrigin}/api/v1/payments/ipn`,
    sslPaymentApi: env.SSL_PAYMENT_API,
    sslValidationApi: env.SSL_VALIDATIOIN_API,
  },
  google: {
    clientId: env.GOOGLE_CLIENT_ID || "",
    clientSecret: env.GOOGLE_CLIENT_SECRET || "",
  },
};
