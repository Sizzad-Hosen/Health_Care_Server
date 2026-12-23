import fs from "fs";
import path from "path";
import axios from "axios";
import dotenv from "dotenv";
import httpStatus from "http-status";
import config from "../../config";
import ApiError from "../../errors/ApiError";
import {
  IPaymentData,
  ISSLInitResponse,
  ISSLValidationResponse,
} from "./ssl.interface";

const getLiveSslConfig = () => {
  let storeId = config.ssl.storeId;
  let storePass = config.ssl.storePass;
  let successUrl = config.ssl.successUrl;
  let failUrl = config.ssl.failUrl;
  let cancelUrl = config.ssl.cancelUrl;
  let sslPaymentApi = config.ssl.sslPaymentApi;
  let sslValidationApi = config.ssl.sslValidationApi;

  try {
    const envPath = path.join(process.cwd(), ".env");
    if (fs.existsSync(envPath)) {
      const parsed = dotenv.parse(fs.readFileSync(envPath));
      if (parsed.STORE_ID) storeId = parsed.STORE_ID.trim();
      if (parsed.STORE_PASSWORD || parsed.STORE_PASS) {
        storePass = (parsed.STORE_PASSWORD || parsed.STORE_PASS).trim();
      }
      if (parsed.SUCCESS_URL) successUrl = parsed.SUCCESS_URL.trim();
      if (parsed.FAIL_URL) failUrl = parsed.FAIL_URL.trim();
      if (parsed.CANCEL_URL) cancelUrl = parsed.CANCEL_URL.trim();
      if (parsed.SSL_PAYMENT_API) sslPaymentApi = parsed.SSL_PAYMENT_API.trim();
      if (parsed.SSL_VALIDATIOIN_API) {
        sslValidationApi = parsed.SSL_VALIDATIOIN_API.trim();
      }
    }
  } catch {
    // fallback to startup config
  }

  const backendOrigin = new URL(successUrl).origin;
  const ipnUrl = `${backendOrigin}/api/v1/payments/ipn`;

  return {
    storeId,
    storePass,
    successUrl,
    failUrl,
    cancelUrl,
    ipnUrl,
    sslPaymentApi,
    sslValidationApi,
  };
};

const initPayment = async (
  paymentData: IPaymentData
): Promise<ISSLInitResponse> => {
  const ssl = getLiveSslConfig();

  if (
    !ssl.storeId ||
    !ssl.storePass ||
    ssl.storeId === "change-me" ||
    ssl.storePass === "change-me"
  ) {
    throw new ApiError(
      httpStatus.SERVICE_UNAVAILABLE,
      "SSLCommerz credentials are not configured in .env"
    );
  }

  try {
    const params = new URLSearchParams({
      store_id: ssl.storeId,
      store_passwd: ssl.storePass,
      total_amount: Number(paymentData.amount).toFixed(2),
      currency: "BDT",
      tran_id: paymentData.transactionId,
      success_url: ssl.successUrl,
      fail_url: ssl.failUrl,
      cancel_url: ssl.cancelUrl,
      ipn_url: ssl.ipnUrl,
      shipping_method: "NO",
      product_name: paymentData.productName || "Doctor Appointment Consultation",
      product_category: "Healthcare",
      product_profile: "general",
      cus_name: paymentData.name || "Patient",
      cus_email: paymentData.email,
      cus_add1: paymentData.address || "Dhaka, Bangladesh",
      cus_add2: "Bangladesh",
      cus_city: "Dhaka",
      cus_state: "Dhaka",
      cus_postcode: "1207",
      cus_country: "Bangladesh",
      cus_phone: paymentData.phoneNumber || "+8801700000000",
      cus_fax: paymentData.phoneNumber || "+8801700000000",
      ship_name: paymentData.name || "Patient",
      ship_add1: paymentData.address || "Dhaka, Bangladesh",
      ship_add2: "Bangladesh",
      ship_city: "Dhaka",
      ship_state: "Dhaka",
      ship_postcode: "1207",
      ship_country: "Bangladesh",
      value_a: paymentData.appointmentId || "",
      value_b: paymentData.doctorId || "",
      value_c: paymentData.scheduleId || "",
    });

    const response = await axios.post<ISSLInitResponse>(
      ssl.sslPaymentApi,
      params.toString(),
      {
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        timeout: 15000,
      }
    );

    if (
      response.data?.status !== "SUCCESS" ||
      !response.data?.GatewayPageURL
    ) {
      throw new ApiError(
        httpStatus.BAD_GATEWAY,
        response.data?.failedreason ||
          "SSLCommerz failed to generate a checkout session!"
      );
    }

    return response.data;
  } catch (err: any) {
    if (err instanceof ApiError) {
      throw err;
    }
    throw new ApiError(
      httpStatus.BAD_GATEWAY,
      err?.message || "Payment gateway initialization error occurred!"
    );
  }
};

const validatePayment = async (payload: {
  val_id?: string;
}): Promise<ISSLValidationResponse> => {
  const ssl = getLiveSslConfig();

  if (!payload?.val_id) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "SSLCommerz val_id is required for server-side payment verification!"
    );
  }

  try {
    const query = new URLSearchParams({
      val_id: payload.val_id,
      store_id: ssl.storeId,
      store_passwd: ssl.storePass,
      format: "json",
    });

    const response = await axios.get<ISSLValidationResponse>(
      `${ssl.sslValidationApi}?${query.toString()}`,
      { timeout: 15000 }
    );

    return response.data;
  } catch (err: any) {
    throw new ApiError(
      httpStatus.BAD_GATEWAY,
      err?.message || "SSLCommerz server-side payment validation failed!"
    );
  }
};

export const SSLService = {
  initPayment,
  validatePayment,
  getLiveSslConfig,
};
