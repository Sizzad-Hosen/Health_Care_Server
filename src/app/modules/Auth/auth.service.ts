import { UserRole, UserStatus } from "@prisma/client";
import axios from "axios";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import httpStatus from "http-status";
import { Secret } from "jsonwebtoken";
import { generateToken, verifyToken } from "../../../helpars/jwtHelpers";
import prisma from "../../../shared/prisma";
import config from "../../config";
import ApiError from "../../errors/ApiError";
import emailSender from "./emailSender";

const loginUser = async (payload: { email: string; password: string }) => {
  if (!payload?.email || !payload?.password) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "Email and password are required!"
    );
  }

  const userData = await prisma.user.findUnique({
    where: {
      email: payload.email.trim(),
    },
  });

  if (!userData) {
    throw new ApiError(
      httpStatus.NOT_FOUND,
      "No account found with this email!"
    );
  }

  if (userData.status !== UserStatus.ACTIVE) {
    throw new ApiError(
      httpStatus.FORBIDDEN,
      `User account is ${userData.status.toLowerCase()}!`
    );
  }

  const isCorrectPassword: boolean = await bcrypt.compare(
    payload.password,
    userData.password
  );

  if (!isCorrectPassword) {
    throw new ApiError(httpStatus.UNAUTHORIZED, "Password incorrect!");
  }

  const tokenPayload = {
    id: userData.id,
    email: userData.email,
    role: userData.role,
  };

  const accessToken = generateToken(
    tokenPayload,
    config.jwt.jwt_secret as Secret,
    config.jwt.expires_in as string
  );

  const refreshToken = generateToken(
    tokenPayload,
    config.jwt.refresh_token_secret as Secret,
    config.jwt.refresh_token_expires_in as string
  );

  return {
    accessToken,
    refreshToken,
    needPasswordChange: userData.needPasswordChange,
  };
};

const refreshToken = async (token: string) => {
  if (!token) {
    throw new ApiError(httpStatus.UNAUTHORIZED, "Refresh token is required!");
  }

  let decodedData: any;
  try {
    decodedData = verifyToken(
      token,
      config.jwt.refresh_token_secret as Secret
    );
  } catch {
    throw new ApiError(httpStatus.UNAUTHORIZED, "You are not authorized!");
  }

  const userData = await prisma.user.findUnique({
    where: {
      email: decodedData.email,
    },
  });

  if (!userData || userData.status !== UserStatus.ACTIVE) {
    throw new ApiError(httpStatus.UNAUTHORIZED, "User is not active!");
  }

  const accessToken = generateToken(
    {
      id: userData.id,
      email: userData.email,
      role: userData.role,
    },
    config.jwt.jwt_secret as Secret,
    config.jwt.expires_in as string
  );

  return {
    accessToken,
    needPasswordChange: userData.needPasswordChange,
  };
};

const changePassword = async (
  user: { email: string },
  payload: {
    oldPassword?: string;
    currentPassword?: string;
    newPassword: string;
  }
) => {
  const currentPassword = payload?.oldPassword || payload?.currentPassword;
  if (!currentPassword || !payload?.newPassword) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "Current password and new password are required!"
    );
  }

  if (currentPassword === payload.newPassword) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "New password must be different from current password!"
    );
  }

  const userData = await prisma.user.findUnique({
    where: {
      email: user?.email,
    },
  });

  if (!userData || userData.status !== UserStatus.ACTIVE) {
    throw new ApiError(httpStatus.NOT_FOUND, "Active user account not found!");
  }

  const isCorrectPassword: boolean = await bcrypt.compare(
    currentPassword,
    userData.password
  );

  if (!isCorrectPassword) {
    throw new ApiError(
      httpStatus.UNAUTHORIZED,
      "Current password is incorrect!"
    );
  }

  const hashedPassword: string = await bcrypt.hash(
    payload.newPassword,
    Number(config.salt_round) || 12
  );

  await prisma.user.update({
    where: {
      id: userData.id,
    },
    data: {
      password: hashedPassword,
      needPasswordChange: false,
    },
  });

  return {
    message: "Password changed successfully!",
  };
};

const forgotPassword = async (payload: { email: string }) => {
  if (!payload?.email) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Email is required!");
  }

  const userData = await prisma.user.findUnique({
    where: {
      email: payload.email.trim(),
    },
  });

  if (!userData) {
    throw new ApiError(
      httpStatus.NOT_FOUND,
      "No account found with this email!"
    );
  }

  if (userData.status !== UserStatus.ACTIVE) {
    throw new ApiError(
      httpStatus.FORBIDDEN,
      `User account is ${userData.status.toLowerCase()}!`
    );
  }

  const resetPassToken = generateToken(
    {
      id: userData.id,
      email: userData.email,
      role: userData.role,
    },
    config.jwt.reset_pass_secret as Secret,
    config.jwt.reset_pass_token_expires_in as string
  );

  const separator = config.reset_pass_link.includes("?") ? "&" : "?";
  const encodedId = encodeURIComponent(userData.id);
  const encodedToken = encodeURIComponent(resetPassToken);
  const resetPassLink = `${config.reset_pass_link}${separator}id=${encodedId}&userId=${encodedId}&token=${encodedToken}`;

  const emailResult = await emailSender(
    userData.email,
    `
      <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
        <h2 style="color: #0f172a; margin-top: 0;">Reset Your Password</h2>
        <p style="color: #334155; line-height: 1.6;">
          We received a request to reset the password for your Health Care account (<strong>${userData.email}</strong>).
        </p>
        <p style="margin: 24px 0;">
          <a href="${resetPassLink}" style="display: inline-block; background-color: #0284c7; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-weight: 600;">
            Reset Password
          </a>
        </p>
        <p style="color: #64748b; font-size: 13px; line-height: 1.5;">
          This link expires in ${config.jwt.reset_pass_token_expires_in}. If you did not request a password reset, you can safely ignore this email.
        </p>
      </div>
    `
  );

  if (!emailResult.sent && config.env !== "production") {
    console.info(`[Auth:forgotPassword] Dev Reset Link for ${userData.email}: ${resetPassLink}`);
    if (emailResult.previewUrl) {
      console.info(`[Auth:forgotPassword] Ethereal Email Preview URL: ${emailResult.previewUrl}`);
    }
    return {
      emailSent: false,
      previewUrl: emailResult.previewUrl,
      smtpError: emailResult.smtpError,
      resetPassLink,
      token: resetPassToken,
      id: userData.id,
      userId: userData.id,
    };
  }

  return {
    emailSent: true,
  };
};

const resetPassword = async (
  token: string,
  payload: {
    id?: string | null;
    userId?: string | null;
    password?: string;
    newPassword?: string;
  }
) => {
  if (!token) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Reset token is required!");
  }

  const cleanedToken = decodeURIComponent(token).replace(/^["']|["']$/g, "").trim();

  const nextPassword = payload?.newPassword || payload?.password;
  if (!nextPassword) {
    throw new ApiError(httpStatus.BAD_REQUEST, "New password is required!");
  }

  let decoded: any;
  try {
    decoded = verifyToken(cleanedToken, config.jwt.reset_pass_secret as Secret);
  } catch {
    throw new ApiError(httpStatus.FORBIDDEN, "Invalid or expired reset token!");
  }

  const user = await prisma.user.findFirst({
    where: {
      email: decoded.email,
      status: UserStatus.ACTIVE,
    },
  });

  if (!user) {
    throw new ApiError(httpStatus.NOT_FOUND, "Active user account not found!");
  }

  const targetUserId = payload?.userId || payload?.id;
  if (targetUserId && targetUserId !== user.id) {
    throw new ApiError(
      httpStatus.FORBIDDEN,
      "Reset token does not match the specified user!"
    );
  }

  const hashedPassword = await bcrypt.hash(
    nextPassword,
    Number(config.salt_round) || 12
  );

  await prisma.user.update({
    where: { id: user.id },
    data: {
      password: hashedPassword,
      needPasswordChange: false,
    },
  });

  return {
    message: "Password reset successfully!",
  };
};

interface IVerifiedGoogleIdentity {
  email: string;
  name: string;
  picture?: string;
  sub?: string;
}

const verifyGoogleCredentials = async (payload: {
  idToken?: string;
  accessToken?: string;
}): Promise<IVerifiedGoogleIdentity> => {
  const configuredClientId = config.google.clientId;

  if (payload.idToken) {
    try {
      const res = await axios.get("https://oauth2.googleapis.com/tokeninfo", {
        params: { id_token: payload.idToken },
        timeout: 10000,
      });
      const info = res.data as {
        aud?: string;
        sub?: string;
        email?: string;
        email_verified?: string | boolean;
        name?: string;
        picture?: string;
      };

      const isVerified =
        info.email_verified === true || info.email_verified === "true";

      if (!info.email || !isVerified) {
        throw new ApiError(
          httpStatus.UNAUTHORIZED,
          "Google account email is not verified!"
        );
      }

      if (configuredClientId && info.aud && info.aud !== configuredClientId) {
        throw new ApiError(
          httpStatus.UNAUTHORIZED,
          "Google token audience does not match this application!"
        );
      }

      return {
        email: info.email.trim().toLowerCase(),
        name: info.name?.trim() || info.email.split("@")[0],
        picture: info.picture,
        sub: info.sub,
      };
    } catch (err: any) {
      if (err instanceof ApiError) throw err;
      if (!payload.accessToken) {
        throw new ApiError(
          httpStatus.UNAUTHORIZED,
          "Invalid or expired Google ID token!"
        );
      }
    }
  }

  if (payload.accessToken) {
    try {
      const res = await axios.get(
        "https://openidconnect.googleapis.com/v1/userinfo",
        {
          headers: { Authorization: `Bearer ${payload.accessToken}` },
          timeout: 10000,
        }
      );
      const info = res.data as {
        sub?: string;
        email?: string;
        email_verified?: boolean;
        name?: string;
        picture?: string;
      };

      if (!info.email || !info.email_verified) {
        throw new ApiError(
          httpStatus.UNAUTHORIZED,
          "Google account email is not verified!"
        );
      }

      return {
        email: info.email.trim().toLowerCase(),
        name: info.name?.trim() || info.email.split("@")[0],
        picture: info.picture,
        sub: info.sub,
      };
    } catch (err: any) {
      if (err instanceof ApiError) throw err;
      throw new ApiError(
        httpStatus.UNAUTHORIZED,
        "Invalid or expired Google access token!"
      );
    }
  }

  throw new ApiError(
    httpStatus.BAD_REQUEST,
    "Google idToken or accessToken is required!"
  );
};

const googleLogin = async (payload: {
  idToken?: string;
  accessToken?: string;
  name?: string;
  profilePhoto?: string;
}) => {
  const googleUser = await verifyGoogleCredentials(payload);
  const displayName = payload.name?.trim() || googleUser.name;
  const photoUrl = googleUser.picture || payload.profilePhoto || null;

  let userData = await prisma.user.findUnique({
    where: { email: googleUser.email },
    include: {
      admin: true,
      doctor: true,
      patient: true,
    },
  });

  if (userData) {
    if (userData.status !== UserStatus.ACTIVE) {
      throw new ApiError(
        httpStatus.FORBIDDEN,
        `User account is ${userData.status.toLowerCase()}!`
      );
    }

    // Backfill missing profile photo from Google if user doesn't have one yet
    if (photoUrl) {
      if (userData.role === UserRole.PATIENT && userData.patient && !userData.patient.profilePhoto) {
        await prisma.patient.update({
          where: { id: userData.patient.id },
          data: { profilePhoto: photoUrl },
        });
      } else if (userData.role === UserRole.DOCTOR && userData.doctor && !userData.doctor.profilePhoto) {
        await prisma.doctor.update({
          where: { id: userData.doctor.id },
          data: { profilePhoto: photoUrl },
        });
      } else if (userData.role === UserRole.ADMIN && userData.admin && !userData.admin.profilePhoto) {
        await prisma.admin.update({
          where: { id: userData.admin.id },
          data: { profilePhoto: photoUrl },
        });
      }
    }
  } else {
    // Auto-provision a new Patient + User account for first-time Google sign-in
    const randomPassword = crypto.randomBytes(24).toString("hex");
    const hashedPassword = await bcrypt.hash(
      randomPassword,
      Number(config.salt_round) || 12
    );

    userData = await prisma.$transaction(async (tx) => {
      const createdPatient = await tx.patient.create({
        data: {
          name: displayName,
          email: googleUser.email,
          profilePhoto: photoUrl,
          contactNumber: "Not provided",
          address: "Not provided",
        },
      });

      return tx.user.create({
        data: {
          email: googleUser.email,
          password: hashedPassword,
          role: UserRole.PATIENT,
          status: UserStatus.ACTIVE,
          needPasswordChange: false,
          patientId: createdPatient.id,
        },
        include: {
          admin: true,
          doctor: true,
          patient: true,
        },
      });
    });
  }

  const tokenPayload = {
    id: userData.id,
    email: userData.email,
    role: userData.role,
  };

  const accessToken = generateToken(
    tokenPayload,
    config.jwt.jwt_secret as Secret,
    config.jwt.expires_in as string
  );

  const refreshToken = generateToken(
    tokenPayload,
    config.jwt.refresh_token_secret as Secret,
    config.jwt.refresh_token_expires_in as string
  );

  return {
    accessToken,
    refreshToken,
    needPasswordChange: userData.needPasswordChange,
  };
};

export const AuthServices = {
  loginUser,
  googleLogin,
  refreshToken,
  changePassword,
  forgotPassword,
  resetPassword,
};
