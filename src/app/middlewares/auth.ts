import { UserStatus } from "@prisma/client";
import { NextFunction, Request, Response } from "express";
import httpStatus from "http-status";
import jwt, { Secret } from "jsonwebtoken";
import prisma from "../../shared/prisma";
import config from "../config";
import ApiError from "../errors/ApiError";

interface IAuthUser {
  id: string;
  email: string;
  role: string;
}

/**
 * Extracts the access token from (in order):
 *  1. `Authorization: Bearer <token>` (case-insensitive scheme)
 *  2. `Authorization: <token>` (raw token, no scheme)
 *  3. `x-access-token` header
 *  4. `accessToken` / `token` cookie
 */
const extractToken = (req: Request): string | null => {
  const header = req.headers.authorization;
  if (typeof header === "string" && header.trim()) {
    const value = header.trim();
    const token = /^bearer\s+/i.test(value) ? value.replace(/^bearer\s+/i, "") : value;
    const cleaned = token.replace(/^["']|["']$/g, "").trim();
    if (cleaned && cleaned !== "undefined" && cleaned !== "null") return cleaned;
  }

  const xToken = req.headers["x-access-token"];
  if (typeof xToken === "string" && xToken.trim()) return xToken.trim();

  const cookies = (req as Request & { cookies?: Record<string, string> }).cookies;
  const cookieToken = cookies?.accessToken || cookies?.token;
  if (cookieToken) return cookieToken;

  return null;
};

const auth = (...roles: string[]) => {
  return async (
    req: Request & { user?: IAuthUser },
    res: Response,
    next: NextFunction
  ) => {
    try {
      const token = extractToken(req);

      if (!token) {
        throw new ApiError(
          httpStatus.UNAUTHORIZED,
          "You are not authorized! Please log in again (no access token was sent with the request)."
        );
      }

      const decoded = jwt.verify(
        token,
        config.jwt.jwt_secret as Secret
      ) as IAuthUser;

      // Always trust the database for current role/status, not only the token
      const dbUser = await prisma.user.findUnique({
        where: { email: decoded.email },
        select: { id: true, email: true, role: true, status: true },
      });

      if (!dbUser || dbUser.status !== UserStatus.ACTIVE) {
        throw new ApiError(
          httpStatus.UNAUTHORIZED,
          "Your account is not active or no longer exists!"
        );
      }

      req.user = { id: dbUser.id, email: dbUser.email, role: dbUser.role };

      if (roles.length && !roles.includes(dbUser.role)) {
        throw new ApiError(
          httpStatus.FORBIDDEN,
          `Forbidden! This action requires one of these roles: ${roles.join(", ")} (you are logged in as ${dbUser.role}).`
        );
      }

      next();
    } catch (err: any) {
      if (err.name === "TokenExpiredError") {
        return next(
          new ApiError(
            httpStatus.UNAUTHORIZED,
            "Your session has expired. Please log in again."
          )
        );
      }
      if (err.name === "JsonWebTokenError") {
        return next(new ApiError(httpStatus.UNAUTHORIZED, err.message));
      }
      next(err);
    }
  };
};

export default auth;
