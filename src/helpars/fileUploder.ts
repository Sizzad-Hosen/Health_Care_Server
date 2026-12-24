import multer from "multer";
import os from "os";
import path from "path";
import fs from "fs";
import { NextFunction, Request, Response } from "express";
import httpStatus from "http-status";
import { v2 as cloudinary } from "cloudinary";
import { ICloudinaryResponse, IFile } from "../app/interface/file";
import config from "../app/config";
import ApiError from "../app/errors/ApiError";

cloudinary.config({
  cloud_name: config.cloudinary_name?.trim(),
  api_key: config.cloudinary_api_key?.trim(),
  api_secret: config.cloudinary_api_secret?.trim(),
});

const resolveUploadDir = (): string => {
  const isServerless = Boolean(
    process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME
  );
  const preferred = isServerless
    ? path.join(os.tmpdir(), "uploads")
    : path.join(process.cwd(), "uploads");

  try {
    fs.mkdirSync(preferred, { recursive: true });
    return preferred;
  } catch {
    const fallback = path.join(os.tmpdir(), "uploads");
    fs.mkdirSync(fallback, { recursive: true });
    return fallback;
  }
};

const uploadDir = resolveUploadDir();

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/svg+xml",
  "image/avif",
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const unique = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
    cb(null, `${unique}-${safeName}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)) {
      return cb(
        new ApiError(
          httpStatus.BAD_REQUEST,
          `Unsupported image type "${file.mimetype}". Allowed: JPEG, PNG, WEBP, GIF, SVG, AVIF.`
        )
      );
    }
    cb(null, true);
  },
});

const IMAGE_FIELD_DEFINITIONS: multer.Field[] = [
  { name: "file", maxCount: 1 },
  { name: "profilePhoto", maxCount: 1 },
  { name: "image", maxCount: 1 },
  { name: "avatar", maxCount: 1 },
];

/**
 * Flexible image upload middleware:
 * - No-op when Content-Type is application/json (preserves standard JSON requests).
 * - Accepts file under 'file', 'profilePhoto', 'image', or 'avatar' and normalizes it onto req.file.
 * - Safely parses req.body.data JSON if present, or falls back to flat multipart fields / {}.
 */
const uploadProfileImage = (req: Request, res: Response, next: NextFunction) => {
  const contentType = req.headers["content-type"] || "";
  if (!contentType.includes("multipart/form-data")) {
    return next();
  }

  const fieldsMiddleware = upload.fields(IMAGE_FIELD_DEFINITIONS);
  fieldsMiddleware(req, res, (err: any) => {
    if (err) {
      return next(err);
    }

    const filesMap = req.files as Record<string, Express.Multer.File[]> | undefined;
    if (!req.file && filesMap) {
      const firstFile =
        filesMap.file?.[0] ||
        filesMap.profilePhoto?.[0] ||
        filesMap.image?.[0] ||
        filesMap.avatar?.[0];
      if (firstFile) {
        req.file = firstFile;
      }
    }

    try {
      if (typeof req.body?.data === "string") {
        const trimmed = req.body.data.trim();
        req.body = trimmed.length > 0 ? JSON.parse(trimmed) : {};
      } else if (!req.body || typeof req.body !== "object") {
        req.body = {};
      } else {
        const { data: _unusedData, ...flatFields } = req.body;
        req.body = flatFields;
      }
      next();
    } catch {
      if (req.file?.path) {
        fs.rmSync(req.file.path, { force: true });
      }
      next(new ApiError(httpStatus.BAD_REQUEST, "Invalid JSON payload in form field 'data'"));
    }
  });
};

const hasCloudinaryConfig = () => {
  return Boolean(
    config.cloudinary_name &&
      config.cloudinary_api_key &&
      config.cloudinary_api_secret &&
      config.cloudinary_name !== "change-me" &&
      config.cloudinary_api_key !== "change-me" &&
      config.cloudinary_api_secret !== "change-me"
  );
};

const uploadToCloudinary = async (file: IFile): Promise<ICloudinaryResponse> => {
  if (!hasCloudinaryConfig()) {
    fs.rmSync(file.path, { force: true });
    return {} as ICloudinaryResponse;
  }

  return new Promise((resolve, reject) => {
    cloudinary.uploader.upload(
      file.path,
      {
        folder: "health_care/profiles",
        resource_type: "image",
      },
      (error, result) => {
        fs.rmSync(file.path, { force: true });
        if (error) return reject(error);
        resolve(result as unknown as ICloudinaryResponse);
      }
    );
  });
};

/**
 * Optional helper middleware for entity PATCH routes (/doctor/:id, /patient/:id, /admin/:id):
 * If a multipart image was uploaded onto req.file, uploads it to Cloudinary and sets req.body.profilePhoto.
 */
const attachUploadedProfilePhoto = async (
  req: Request,
  _res: Response,
  next: NextFunction
) => {
  try {
    if (req.file) {
      const uploaded = await uploadToCloudinary(req.file as IFile);
      if (uploaded?.secure_url) {
        req.body = req.body ?? {};
        req.body.profilePhoto = uploaded.secure_url;
      }
    }
    next();
  } catch (err) {
    next(err);
  }
};

export const fileUploader = {
  upload,
  uploadProfileImage,
  attachUploadedProfilePhoto,
  uploadToCloudinary,
};
