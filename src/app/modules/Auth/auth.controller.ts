import httpStatus from "http-status";
import { catchAsync } from "../../../shared/catchAsync";
import { sendResponse } from "../../../shared/sendResponse";
import ApiError from "../../errors/ApiError";
import { AuthServices } from "./auth.service";

declare global {
  namespace Express {
    interface Request {
      user?: any;
    }
  }
}

const loginUser = catchAsync(async (req, res) => {
  const result = await AuthServices.loginUser(req.body);
  const { refreshToken } = result;

  res.cookie("refreshToken", refreshToken, {
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
    sameSite: "lax",
  });

  // Also expose the access token as a cookie so cookie-based frontends work without a manual header
  res.cookie("accessToken", result.accessToken, {
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
    sameSite: "lax",
    maxAge: 24 * 60 * 60 * 1000,
  });

  sendResponse(res, {
    success: true,
    statusCode: httpStatus.OK,
    message: "Login successful!",
    data: result,
  });
});

const refreshToken = catchAsync(async (req, res) => {
  const token = req.cookies?.refreshToken || req.body?.refreshToken;
  const result = await AuthServices.refreshToken(token);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Access token generated successfully!",
    data: result,
  });
});

const changePasword = catchAsync(async (req, res) => {
  const user = req.user;
  const result = await AuthServices.changePassword(user, req.body);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Password changed successfully!",
    data: result,
  });
});

const forgotPasword = catchAsync(async (req, res) => {
  const result = await AuthServices.forgotPassword(req.body);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: result.emailSent
      ? "Please check your email for the password reset link!"
      : "Reset link ready! (Gmail SMTP rejected EMAIL/APP_PASS with 535 BadCredentials — use resetPassLink or previewUrl in response/console, or generate a new 16-char Gmail App Password)",
    data: result,
  });
});

export const resetPassword = catchAsync(async (req, res) => {
  const headerAuth = req.headers.authorization;
  let token =
    (typeof headerAuth === "string" ? headerAuth : undefined) ||
    req.body?.token ||
    (typeof req.query?.token === "string" ? req.query.token : undefined);

  if (!token) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Reset token is required!");
  }

  if (token.startsWith("Bearer ")) {
    token = token.slice(7).trim();
  }

  const result = await AuthServices.resetPassword(token, req.body);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Password reset successfully!",
    data: result,
  });
});

const googleLogin = catchAsync(async (req, res) => {
  const result = await AuthServices.googleLogin(req.body);
  const { refreshToken } = result;

  res.cookie("refreshToken", refreshToken, {
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
    sameSite: "lax",
  });

  res.cookie("accessToken", result.accessToken, {
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
    sameSite: "lax",
    maxAge: 24 * 60 * 60 * 1000,
  });

  sendResponse(res, {
    success: true,
    statusCode: httpStatus.OK,
    message: "Google login successful!",
    data: result,
  });
});

export const AuthControllers = {
  loginUser,
  googleLogin,
  refreshToken,
  resetPassword,
  changePasword,
  forgotPasword,
};
