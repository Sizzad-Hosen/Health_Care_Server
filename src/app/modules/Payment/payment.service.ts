import {
  AppointmentStatus,
  PaymentStatus,
  Prisma,
  UserRole,
} from "@prisma/client";
import { randomUUID } from "crypto";
import httpStatus from "http-status";
import { paginationHelper } from "../../../helpars/paginationHelpers";
import prisma from "../../../shared/prisma";
import ApiError from "../../errors/ApiError";
import { IAuthUser } from "../../interface/common";
import { IPaginationOptions } from "../../interface/pagination";
import { SSLService } from "../SSL/ssl.service";

const SETTLED_PAYMENT_STATUSES: PaymentStatus[] = [
  PaymentStatus.PAID,
  PaymentStatus.APPROVED,
  PaymentStatus.COMPLETED,
];

const isSettledPayment = (status: PaymentStatus): boolean =>
  SETTLED_PAYMENT_STATUSES.includes(status);

export const generateTransactionId = (): string => {
  const shortId = randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase();
  return `PH-HC-${Date.now()}-${shortId}`;
};

const initPayment = async (appointmentId: string) => {
  const paymentData = await prisma.payment.findUnique({
    where: {
      appointmentId,
    },
    include: {
      appointment: {
        include: {
          patient: true,
          doctor: true,
          schedule: true,
        },
      },
    },
  });

  if (!paymentData) {
    throw new ApiError(
      httpStatus.NOT_FOUND,
      "Payment record not found for this appointment!"
    );
  }

  if (
    isSettledPayment(paymentData.status) ||
    isSettledPayment(paymentData.appointment.paymentStatus)
  ) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "This appointment has already been paid!"
    );
  }

  if (
    paymentData.status === PaymentStatus.CANCELLED ||
    paymentData.appointment.status === AppointmentStatus.CANCELED
  ) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "Cannot initiate payment for a cancelled appointment!"
    );
  }

  // Generate a fresh unique transactionId on retry so SSLCommerz never rejects a previously attempted tran_id
  const freshTransactionId = generateTransactionId();
  await prisma.payment.update({
    where: { id: paymentData.id },
    data: { transactionId: freshTransactionId },
  });

  const slotDate = paymentData.appointment.schedule.startDate
    .toISOString()
    .slice(0, 16)
    .replace("T", " ");

  const result = await SSLService.initPayment({
    amount: paymentData.amount,
    transactionId: freshTransactionId,
    name: paymentData.appointment.patient.name,
    email: paymentData.appointment.patient.email,
    address: paymentData.appointment.patient.address,
    phoneNumber: paymentData.appointment.patient.contactNumber,
    productName: `Consultation with ${paymentData.appointment.doctor.name} (${slotDate})`,
    appointmentId: paymentData.appointmentId,
    doctorId: paymentData.appointment.doctorId,
    scheduleId: paymentData.appointment.scheduleId,
  });

  return {
    paymentUrl: result.GatewayPageURL,
    transactionId: freshTransactionId,
    amount: paymentData.amount,
    appointmentId: paymentData.appointmentId,
  };
};

/**
 * Verifies a payment with SSLCommerz's Server Validation API before confirming
 * the Payment and Appointment in PostgreSQL.
 */
const validatePayment = async (payload: Record<string, any>) => {
  const tranId = payload?.tran_id as string | undefined;
  const valId = payload?.val_id as string | undefined;

  if (!tranId) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "Transaction ID (tran_id) is required for payment verification!"
    );
  }

  const existingPayment = await prisma.payment.findUnique({
    where: { transactionId: tranId },
    include: { appointment: true },
  });

  if (!existingPayment) {
    throw new ApiError(
      httpStatus.NOT_FOUND,
      `No payment found for transaction ID: ${tranId}`
    );
  }

  // Idempotent return if IPN or callback already verified this transaction
  if (
    isSettledPayment(existingPayment.status) &&
    isSettledPayment(existingPayment.appointment.paymentStatus)
  ) {
    return {
      verified: true,
      alreadyPaid: true,
      message: "Payment already verified and confirmed!",
      transactionId: existingPayment.transactionId,
      appointmentId: existingPayment.appointmentId,
      amount: existingPayment.amount,
    };
  }

  if (!valId) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "SSLCommerz val_id is required to verify payment on the server!"
    );
  }

  // Server-to-server verification call to SSLCommerz Validation API
  const verifiedResponse = await SSLService.validatePayment({ val_id: valId });

  if (
    verifiedResponse?.status !== "VALID" &&
    verifiedResponse?.status !== "VALIDATED"
  ) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      `SSLCommerz payment verification failed (gateway status: ${
        verifiedResponse?.status || "UNKNOWN"
      })`
    );
  }

  if (verifiedResponse.tran_id !== existingPayment.transactionId) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "Transaction ID mismatch during SSLCommerz server verification!"
    );
  }

  const paidAmount = Number(verifiedResponse.amount);
  if (
    Number.isNaN(paidAmount) ||
    Math.abs(paidAmount - existingPayment.amount) > 0.01
  ) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      `Paid amount (${verifiedResponse.amount}) does not match full appointment fee (${existingPayment.amount})!`
    );
  }

  if (
    existingPayment.status === PaymentStatus.CANCELLED ||
    existingPayment.appointment.status === AppointmentStatus.CANCELED
  ) {
    throw new ApiError(
      httpStatus.CONFLICT,
      "This appointment was already cancelled before payment confirmation!"
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.payment.update({
      where: { id: existingPayment.id },
      data: {
        status: PaymentStatus.PAID,
        paymentGatewayData: verifiedResponse as unknown as Prisma.InputJsonValue,
      },
    });

    await tx.appointment.update({
      where: { id: existingPayment.appointmentId },
      data: {
        paymentStatus: PaymentStatus.PAID,
      },
    });

    await tx.doctorSchedules.update({
      where: {
        doctorId_scheduleId: {
          doctorId: existingPayment.appointment.doctorId,
          scheduleId: existingPayment.appointment.scheduleId,
        },
      },
      data: {
        isBooked: true,
        appointmentId: existingPayment.appointmentId,
      },
    });
  });

  return {
    verified: true,
    message: "Payment verified and appointment confirmed!",
    transactionId: existingPayment.transactionId,
    appointmentId: existingPayment.appointmentId,
    amount: existingPayment.amount,
  };
};

const handleFailedPayment = async (payload: Record<string, any>) => {
  const tranId = payload?.tran_id as string | undefined;
  if (!tranId) {
    return {
      status: "FAILED",
      message: "Payment failed!",
    };
  }

  const existingPayment = await prisma.payment.findUnique({
    where: { transactionId: tranId },
  });

  if (!existingPayment) {
    return {
      status: "FAILED",
      transactionId: tranId,
      message: "Payment failed!",
    };
  }

  if (!isSettledPayment(existingPayment.status)) {
    await prisma.payment.update({
      where: { id: existingPayment.id },
      data: {
        paymentGatewayData: {
          ...(payload || {}),
          gatewayOutcome: "FAILED",
          recordedAt: new Date().toISOString(),
        } as Prisma.InputJsonValue,
      },
    });
  }

  return {
    status: "FAILED",
    transactionId: existingPayment.transactionId,
    appointmentId: existingPayment.appointmentId,
    amount: existingPayment.amount,
    message: "Payment failed! You can retry payment from My Appointments.",
  };
};

const handleCanceledPayment = async (payload: Record<string, any>) => {
  const tranId = payload?.tran_id as string | undefined;
  if (!tranId) {
    return {
      status: "CANCELED",
      message: "Payment was canceled!",
    };
  }

  const existingPayment = await prisma.payment.findUnique({
    where: { transactionId: tranId },
    include: { appointment: true },
  });

  if (!existingPayment) {
    return {
      status: "CANCELED",
      transactionId: tranId,
      message: "Payment was canceled!",
    };
  }

  if (!isSettledPayment(existingPayment.status)) {
    await prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: existingPayment.id },
        data: {
          status: PaymentStatus.CANCELLED,
          paymentGatewayData: {
            ...(payload || {}),
            gatewayOutcome: "CANCELLED",
            recordedAt: new Date().toISOString(),
          } as Prisma.InputJsonValue,
        },
      });

      await tx.appointment.update({
        where: { id: existingPayment.appointmentId },
        data: {
          status: AppointmentStatus.CANCELED,
          paymentStatus: PaymentStatus.CANCELLED,
        },
      });

      // Release the doctor's schedule slot immediately so another patient can book it
      await tx.doctorSchedules.updateMany({
        where: {
          doctorId: existingPayment.appointment.doctorId,
          scheduleId: existingPayment.appointment.scheduleId,
          appointmentId: existingPayment.appointmentId,
        },
        data: {
          isBooked: false,
          appointmentId: null,
        },
      });
    });
  }

  return {
    status: "CANCELED",
    transactionId: existingPayment.transactionId,
    appointmentId: existingPayment.appointmentId,
    amount: existingPayment.amount,
    message: "Payment canceled and doctor schedule slot released.",
  };
};

const getPaymentReceiptByTransaction = async (transactionOrAppointmentId: string) => {
  const payment = await prisma.payment.findFirst({
    where: {
      OR: [
        { transactionId: transactionOrAppointmentId },
        { appointmentId: transactionOrAppointmentId },
        { id: transactionOrAppointmentId },
      ],
    },
    include: {
      appointment: {
        include: {
          doctor: {
            include: {
              doctorSpecialties: {
                include: { specialties: true },
              },
            },
          },
          patient: true,
          schedule: true,
        },
      },
    },
  });

  if (!payment) {
    throw new ApiError(httpStatus.NOT_FOUND, "Payment record not found!");
  }

  return payment;
};

const getAllPaymentsForAdmin = async (
  filters: Record<string, any>,
  options: IPaginationOptions
) => {
  const { limit, page, skip } = paginationHelper.calculatePagination(options);
  const { searchTerm, ...filterData } = filters;

  const andConditions: Prisma.PaymentWhereInput[] = [];

  if (searchTerm) {
    andConditions.push({
      OR: [
        { transactionId: { contains: searchTerm, mode: "insensitive" } },
        {
          appointment: {
            patient: { name: { contains: searchTerm, mode: "insensitive" } },
          },
        },
        {
          appointment: {
            patient: { email: { contains: searchTerm, mode: "insensitive" } },
          },
        },
        {
          appointment: {
            doctor: { name: { contains: searchTerm, mode: "insensitive" } },
          },
        },
        {
          appointment: {
            doctor: { email: { contains: searchTerm, mode: "insensitive" } },
          },
        },
      ],
    });
  }

  if (Object.keys(filterData).length > 0) {
    andConditions.push({
      AND: Object.keys(filterData).map((key) => ({
        [key]: { equals: filterData[key] },
      })),
    });
  }

  const whereConditions: Prisma.PaymentWhereInput =
    andConditions.length > 0 ? { AND: andConditions } : {};

  const orderBy: Prisma.PaymentOrderByWithRelationInput =
    options.sortBy && options.sortOrder
      ? { [options.sortBy]: options.sortOrder as Prisma.SortOrder }
      : { createdAt: "desc" };

  const [data, total, paidAgg, pendingCount, approvedCount, completedCount, cancelledCount] =
    await Promise.all([
      prisma.payment.findMany({
        where: whereConditions,
        skip,
        take: limit,
        orderBy,
        include: {
          appointment: {
            include: {
              patient: true,
              doctor: {
                include: {
                  doctorSpecialties: { include: { specialties: true } },
                },
              },
              schedule: true,
            },
          },
        },
      }),
      prisma.payment.count({ where: whereConditions }),
      prisma.payment.aggregate({
        _sum: { amount: true },
        _count: { id: true },
        where: { status: { in: SETTLED_PAYMENT_STATUSES } },
      }),
      prisma.payment.count({ where: { status: PaymentStatus.PENDING } }),
      prisma.payment.count({ where: { status: PaymentStatus.APPROVED } }),
      prisma.payment.count({ where: { status: PaymentStatus.COMPLETED } }),
      prisma.payment.count({ where: { status: PaymentStatus.CANCELLED } }),
    ]);

  return {
    meta: {
      page,
      limit,
      total,
      totalRevenue: paidAgg._sum.amount ?? 0,
      paidCount: paidAgg._count.id,
      unpaidCount: pendingCount,
      pendingCount,
      approvedCount,
      completedCount,
      cancelledCount,
    },
    data,
  };
};

const extractPaymentMethodDetails = (
  gatewayData: Prisma.JsonValue | null | undefined,
  status: PaymentStatus
) => {
  const gw =
    gatewayData && typeof gatewayData === "object" && !Array.isArray(gatewayData)
      ? (gatewayData as Record<string, any>)
      : {};

  const cardType = typeof gw.card_type === "string" && gw.card_type.trim() ? gw.card_type.trim() : null;
  const cardBrand = typeof gw.card_brand === "string" && gw.card_brand.trim() ? gw.card_brand.trim() : null;
  const cardIssuer = typeof gw.card_issuer === "string" && gw.card_issuer.trim() ? gw.card_issuer.trim() : null;
  const bankTranId = typeof gw.bank_tran_id === "string" && gw.bank_tran_id.trim() ? gw.bank_tran_id.trim() : null;
  const provider = typeof gw.provider === "string" && gw.provider.trim() ? gw.provider.trim() : "SSLCommerz";
  const currency = typeof gw.currency === "string" && gw.currency.trim() ? gw.currency.trim() : "BDT";
  const tranDate = typeof gw.tran_date === "string" && gw.tran_date.trim() ? gw.tran_date.trim() : null;

  const paymentMethod =
    cardType ||
    [cardBrand, cardIssuer].filter(Boolean).join(" - ") ||
    (isSettledPayment(status)
      ? `${provider} (Online)`
      : status === PaymentStatus.CANCELLED
        ? "Cancelled"
        : "Pending (SSLCommerz)");

  return {
    paymentMethod,
    paymentDetails: {
      provider,
      cardType,
      cardBrand,
      cardIssuer,
      bankTranId,
      currency,
      tranDate,
    },
  };
};

const getMyPayments = async (
  user: IAuthUser,
  filters: Record<string, any>,
  options: IPaginationOptions
) => {
  const { limit, page, skip } = paginationHelper.calculatePagination(options);

  const roleScope: Prisma.PaymentWhereInput =
    user?.role === UserRole.PATIENT
      ? { appointment: { patient: { email: user.email } } }
      : user?.role === UserRole.DOCTOR
        ? { appointment: { doctor: { email: user.email } } }
        : {};

  const andConditions: Prisma.PaymentWhereInput[] = [roleScope];

  if (filters.status) {
    andConditions.push({ status: filters.status });
  }

  const whereConditions: Prisma.PaymentWhereInput = { AND: andConditions };

  const [rawData, total, paidAgg, unpaidCount] = await Promise.all([
    prisma.payment.findMany({
      where: whereConditions,
      skip,
      take: limit,
      orderBy:
        options.sortBy && options.sortOrder
          ? { [options.sortBy]: options.sortOrder as Prisma.SortOrder }
          : { createdAt: "desc" },
      include: {
        appointment: {
          include: {
            doctor: {
              include: {
                doctorSpecialties: { include: { specialties: true } },
              },
            },
            patient: true,
            schedule: true,
          },
        },
      },
    }),
    prisma.payment.count({ where: whereConditions }),
    prisma.payment.aggregate({
      _sum: { amount: true },
      _count: { id: true },
      where: { AND: [roleScope, { status: { in: SETTLED_PAYMENT_STATUSES } }] },
    }),
    prisma.payment.count({
      where: { AND: [roleScope, { status: PaymentStatus.PENDING }] },
    }),
  ]);

  const data = rawData.map((payment) => ({
    ...payment,
    ...extractPaymentMethodDetails(payment.paymentGatewayData, payment.status),
  }));

  return {
    meta: {
      page,
      limit,
      total,
      totalPaidAmount: paidAgg._sum.amount ?? 0,
      paidCount: paidAgg._count.id,
      unpaidCount,
    },
    data,
  };
};

/**
 * Role-based PaymentStatus state machine:
 *   PENDING   -> PAID (only via server-side SSLCommerz verification)
 *             -> CANCELLED (PATIENT for own booking, DOCTOR for own booking, or ADMIN)
 *   PAID      -> APPROVED (ADMIN or DOCTOR for own booking)
 *             -> COMPLETED (DOCTOR for own booking, or ADMIN)
 *             -> CANCELLED (ADMIN only)
 *   APPROVED  -> COMPLETED (DOCTOR for own booking, or ADMIN)
 *             -> CANCELLED (ADMIN only)
 *   COMPLETED -> terminal
 *   CANCELLED -> terminal
 */
const updatePaymentStatus = async (
  paymentId: string,
  nextStatus: PaymentStatus,
  user: IAuthUser
) => {
  const existingPayment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: {
      appointment: {
        include: {
          patient: true,
          doctor: true,
          schedule: true,
        },
      },
    },
  });

  if (!existingPayment) {
    throw new ApiError(httpStatus.NOT_FOUND, "Payment record not found!");
  }

  const currentStatus = existingPayment.status;

  if (currentStatus === nextStatus) {
    return existingPayment;
  }

  // Terminal states cannot transition
  if (
    currentStatus === PaymentStatus.COMPLETED ||
    currentStatus === PaymentStatus.CANCELLED
  ) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      `Cannot change status of an already ${currentStatus.toLowerCase()} payment!`
    );
  }

  // Security rule: PAID can only be set by server-verified SSLCommerz callback
  if (nextStatus === PaymentStatus.PAID) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "Payment can only be marked PAID through verified SSLCommerz checkout!"
    );
  }

  if (nextStatus === PaymentStatus.PENDING) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "Cannot revert payment status back to PENDING!"
    );
  }

  // Role & ownership authorization
  if (user?.role === UserRole.PATIENT) {
    if (existingPayment.appointment.patient.email !== user.email) {
      throw new ApiError(
        httpStatus.FORBIDDEN,
        "You can only manage your own payments!"
      );
    }
    if (
      nextStatus !== PaymentStatus.CANCELLED ||
      currentStatus !== PaymentStatus.PENDING
    ) {
      throw new ApiError(
        httpStatus.FORBIDDEN,
        "Patients can only cancel their own PENDING payments!"
      );
    }
  } else if (user?.role === UserRole.DOCTOR) {
    if (existingPayment.appointment.doctor.email !== user.email) {
      throw new ApiError(
        httpStatus.FORBIDDEN,
        "You can only update payment status for your own appointments!"
      );
    }
    if (
      nextStatus === PaymentStatus.CANCELLED &&
      currentStatus !== PaymentStatus.PENDING
    ) {
      throw new ApiError(
        httpStatus.FORBIDDEN,
        "Only admins can cancel a payment that has already been paid or approved!"
      );
    }
  }

  // State transition business rules
  if (
    nextStatus === PaymentStatus.APPROVED &&
    currentStatus !== PaymentStatus.PAID
  ) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "Only a PAID payment can be APPROVED!"
    );
  }

  if (
    nextStatus === PaymentStatus.COMPLETED &&
    currentStatus !== PaymentStatus.PAID &&
    currentStatus !== PaymentStatus.APPROVED
  ) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "Only a PAID or APPROVED payment can be marked COMPLETED!"
    );
  }

  const updated = await prisma.$transaction(async (tx) => {
    const payment = await tx.payment.update({
      where: { id: existingPayment.id },
      data: { status: nextStatus },
      include: {
        appointment: {
          include: {
            patient: true,
            doctor: true,
            schedule: true,
          },
        },
      },
    });

    // Keep Appointment.paymentStatus and Appointment.status synchronized
    let nextAppointmentStatus = existingPayment.appointment.status;
    if (
      nextStatus === PaymentStatus.APPROVED &&
      existingPayment.appointment.status === AppointmentStatus.SCHEDULED
    ) {
      nextAppointmentStatus = AppointmentStatus.INPROGRESS;
    } else if (nextStatus === PaymentStatus.COMPLETED) {
      nextAppointmentStatus = AppointmentStatus.COMPLETED;
    } else if (nextStatus === PaymentStatus.CANCELLED) {
      nextAppointmentStatus = AppointmentStatus.CANCELED;
    }

    await tx.appointment.update({
      where: { id: existingPayment.appointmentId },
      data: {
        paymentStatus: nextStatus,
        status: nextAppointmentStatus,
      },
    });

    if (nextStatus === PaymentStatus.CANCELLED) {
      await tx.doctorSchedules.updateMany({
        where: {
          doctorId: existingPayment.appointment.doctorId,
          scheduleId: existingPayment.appointment.scheduleId,
          appointmentId: existingPayment.appointmentId,
        },
        data: {
          isBooked: false,
          appointmentId: null,
        },
      });
    }

    return payment;
  });

  return updated;
};

export const PaymentService = {
  initPayment,
  validatePayment,
  handleFailedPayment,
  handleCanceledPayment,
  getPaymentReceiptByTransaction,
  getAllPaymentsForAdmin,
  getMyPayments,
  updatePaymentStatus,
};
