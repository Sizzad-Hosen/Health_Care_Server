import fs from "fs";
import path from "path";
import dotenv from "dotenv";
import nodemailer from "nodemailer";
import config from "../../config";

export interface EmailSendResult {
  sent: boolean;
  previewUrl?: string;
  smtpError?: string;
}

const getLiveSmtpCredentials = (): { email: string; pass: string } => {
  let rawEmail = config.email ?? "";
  let rawPass = config.app_pass ?? "";

  try {
    const envPath = path.join(process.cwd(), ".env");
    if (fs.existsSync(envPath)) {
      const parsed = dotenv.parse(fs.readFileSync(envPath));
      if (parsed.EMAIL) rawEmail = parsed.EMAIL;
      if (parsed.APP_PASS) rawPass = parsed.APP_PASS;
    }
  } catch {
    // fallback to startup config
  }

  return {
    email: rawEmail.trim(),
    // Google App Passwords are often copied as "xxxx xxxx xxxx xxxx"; strip spaces
    pass: rawPass.replace(/\s+/g, ""),
  };
};

export const isPlaceholderSmtp = (email: string, pass: string): boolean => {
  if (!email || !pass) return true;
  if (
    email === "change-me" ||
    pass === "change-me" ||
    email === "example@example.com" ||
    email.endsWith("@example.com") ||
    pass === "test-app-pass"
  ) {
    return true;
  }
  return false;
};

const sendDevPreviewEmail = async (
  to: string,
  subject: string,
  html: string
): Promise<string | undefined> => {
  try {
    const testAccount = await nodemailer.createTestAccount();
    const previewTransport = nodemailer.createTransport({
      host: testAccount.smtp.host,
      port: testAccount.smtp.port,
      secure: testAccount.smtp.secure,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass,
      },
    });

    const info = await previewTransport.sendMail({
      from: `"Health Care (Dev Preview)" <${testAccount.user}>`,
      to,
      subject,
      html,
    });

    const url = nodemailer.getTestMessageUrl(info);
    return typeof url === "string" ? url : undefined;
  } catch {
    return undefined;
  }
};

const emailSender = async (
  email: string,
  html: string,
  subject = "Reset Your Health Care Password"
): Promise<EmailSendResult> => {
  const { email: senderEmail, pass: senderPass } = getLiveSmtpCredentials();

  if (isPlaceholderSmtp(senderEmail, senderPass)) {
    const previewUrl =
      config.env !== "production"
        ? await sendDevPreviewEmail(email, subject, html)
        : undefined;
    return {
      sent: false,
      previewUrl,
      smtpError: "Placeholder EMAIL/APP_PASS configured in .env",
    };
  }

  const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 587,
    secure: false,
    auth: {
      user: senderEmail,
      pass: senderPass,
    },
    tls: {
      rejectUnauthorized: false,
    },
  });

  try {
    await transporter.sendMail({
      from: `"Health Care" <${senderEmail}>`,
      to: email,
      subject,
      html,
    });
    return { sent: true };
  } catch (err: any) {
    const errMsg = err?.message || String(err);
    console.error(`[emailSender] Gmail SMTP error for ${senderEmail}: ${errMsg}`);

    if (config.env !== "production") {
      const previewUrl = await sendDevPreviewEmail(email, subject, html);
      return {
        sent: false,
        previewUrl,
        smtpError: errMsg,
      };
    }
    throw err;
  }
};

export default emailSender;
