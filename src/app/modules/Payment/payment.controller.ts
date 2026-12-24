import { Request, Response } from "express";
import httpStatus from "http-status";
import { catchAsync } from "../../../shared/catchAsync";
import pick from "../../../shared/pick";
import { sendResponse } from "../../../shared/sendResponse";
import config from "../../config";
import { IAuthUser } from "../../interface/common";
import { paymentFilterableFields } from "./payment.constant";
import { PaymentService } from "./payment.service";

const mergeGatewayPayload = (req: Request): Record<string, any> => ({
  ...(req.query || {}),
  ...(req.body && typeof req.body === "object" ? req.body : {}),
});

const prefersJsonResponse = (req: Request): boolean => {
  if (req.query?.format === "json") return true;
  const accept = req.headers.accept || "";
  return accept.includes("application/json") && !accept.includes("text/html");
};

const buildFrontendPaymentRedirect = (
  pathSegment: "success" | "fail" | "cancel",
  params: Record<string, string | number | undefined>
): string => {
  const url = new URL(`${config.frontendUrl}/payment/${pathSegment}`);
  for (const [key, val] of Object.entries(params)) {
    if (val !== undefined && val !== "") {
      url.searchParams.set(key, String(val));
    }
  }
  return url.toString();
};

const initPayment = catchAsync(async (req: Request, res: Response) => {
  const { appointmentId } = req.params;
  const result = await PaymentService.initPayment(appointmentId);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Payment session initiated successfully!",
    data: result,
  });
});

const validatePayment = catchAsync(async (req: Request, res: Response) => {
  const payload = mergeGatewayPayload(req);
  const result = await PaymentService.validatePayment(payload);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Payment verified successfully!",
    data: result,
  });
});

const paymentSuccessCallback = catchAsync(async (req: Request, res: Response) => {
  const payload = mergeGatewayPayload(req);

  try {
    const result = await PaymentService.validatePayment(payload);

    if (prefersJsonResponse(req)) {
      return sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: result.message,
        data: result,
      });
    }

    return res.redirect(
      303,
      buildFrontendPaymentRedirect("success", {
        tran_id: result.transactionId,
        appointmentId: result.appointmentId,
        amount: result.amount,
        status: "PAID",
      })
    );
  } catch (err: any) {
    if (prefersJsonResponse(req)) {
      throw err;
    }

    return res.redirect(
      303,
      buildFrontendPaymentRedirect("fail", {
        tran_id: payload?.tran_id,
        status: "VERIFICATION_FAILED",
        reason: err?.message || "Payment verification failed",
      })
    );
  }
});

const paymentFailCallback = catchAsync(async (req: Request, res: Response) => {
  const payload = mergeGatewayPayload(req);
  const result = await PaymentService.handleFailedPayment(payload);

  if (prefersJsonResponse(req)) {
    return sendResponse(res, {
      statusCode: httpStatus.OK,
      success: false,
      message: result.message,
      data: result,
    });
  }

  return res.redirect(
    303,
    buildFrontendPaymentRedirect("fail", {
      tran_id: result.transactionId,
      appointmentId: result.appointmentId,
      status: "FAILED",
    })
  );
});

const paymentCancelCallback = catchAsync(async (req: Request, res: Response) => {
  const payload = mergeGatewayPayload(req);
  const result = await PaymentService.handleCanceledPayment(payload);

  if (prefersJsonResponse(req)) {
    return sendResponse(res, {
      statusCode: httpStatus.OK,
      success: false,
      message: result.message,
      data: result,
    });
  }

  return res.redirect(
    303,
    buildFrontendPaymentRedirect("cancel", {
      tran_id: result.transactionId,
      appointmentId: result.appointmentId,
      status: "CANCELED",
    })
  );
});

const getPaymentReceipt = catchAsync(async (req: Request, res: Response) => {
  const { transactionId } = req.params;
  const result = await PaymentService.getPaymentReceiptByTransaction(transactionId);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Payment details retrieved successfully!",
    data: result,
  });
});

const getAllFromDB = catchAsync(async (req: Request, res: Response) => {
  const filters = pick(req.query, paymentFilterableFields);
  const options = pick(req.query, ["limit", "page", "sortBy", "sortOrder"]);
  const result = await PaymentService.getAllPaymentsForAdmin(filters, options);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Payments retrieved successfully!",
    meta: result.meta,
    data: result.data,
  });
});

const getMyPayments = catchAsync(
  async (req: Request & { user?: IAuthUser }, res: Response) => {
    const filters = pick(req.query, ["status"]);
    const options = pick(req.query, ["limit", "page", "sortBy", "sortOrder"]);
    const result = await PaymentService.getMyPayments(
      req.user as IAuthUser,
      filters,
      options
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "My payments retrieved successfully!",
      meta: result.meta,
      data: result.data,
    });
  }
);

const updatePaymentStatus = catchAsync(
  async (req: Request & { user?: IAuthUser }, res: Response) => {
    const { id } = req.params;
    const { status } = req.body;
    const result = await PaymentService.updatePaymentStatus(
      id,
      status,
      req.user as IAuthUser
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: `Payment status updated to ${status} successfully!`,
      data: result,
    });
  }
);

export const PaymentController = {
  initPayment,
  validatePayment,
  paymentSuccessCallback,
  paymentFailCallback,
  paymentCancelCallback,
  getPaymentReceipt,
  getAllFromDB,
  getMyPayments,
  updatePaymentStatus,
};
