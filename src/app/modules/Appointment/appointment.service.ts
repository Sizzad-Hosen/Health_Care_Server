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
import { generateTransactionId } from "../Payment/payment.service";
import { SSLService } from "../SSL/ssl.service";

const SETTLED_PAYMENT_STATUSES: PaymentStatus[] = [
  PaymentStatus.PAID,
  PaymentStatus.APPROVED,
  PaymentStatus.COMPLETED,
];

const createAppointment = async (
  user: IAuthUser,
  payload: {
    doctorId: string;
    scheduleId: string;
    skipPaymentInit?: boolean;
  }
) => {
  const patientData = await prisma.patient.findUnique({
    where: {
      email: user?.email,
    },
  });

  if (!patientData || patientData.isDeleted) {
    throw new ApiError(httpStatus.NOT_FOUND, "Active patient profile not found!");
  }

  const doctorData = await prisma.doctor.findUnique({
    where: {
      id: payload.doctorId,
    },
  });

  if (!doctorData || doctorData.isDeleted) {
    throw new ApiError(httpStatus.NOT_FOUND, "Doctor not found or unavailable!");
  }

  const doctorSchedule = await prisma.doctorSchedules.findUnique({
    where: {
      doctorId_scheduleId: {
        doctorId: doctorData.id,
        scheduleId: payload.scheduleId,
      },
    },
    include: {
      schedule: true,
    },
  });

  if (!doctorSchedule) {
    throw new ApiError(
      httpStatus.NOT_FOUND,
      "This schedule slot is not assigned to the selected doctor!"
    );
  }

  if (doctorSchedule.isBooked) {
    throw new ApiError(
      httpStatus.CONFLICT,
      "This doctor schedule slot is already booked! Please choose another slot."
    );
  }

  if (doctorSchedule.schedule.endDate < new Date()) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "Cannot book a schedule slot in the past!"
    );
  }

  // Prevent the same patient from booking two overlapping active consultations at the exact same schedule slot
  const overlappingPatientBooking = await prisma.appointment.findFirst({
    where: {
      patientId: patientData.id,
      scheduleId: payload.scheduleId,
      status: {
        not: AppointmentStatus.CANCELED,
      },
    },
  });

  if (overlappingPatientBooking) {
    throw new ApiError(
      httpStatus.CONFLICT,
      "You already have an active appointment booked during this time slot!"
    );
  }

  const videoCallingId = randomUUID();
  const transactionId = generateTransactionId();

  const { appointmentData, paymentData } = await prisma.$transaction(async (tx) => {
    // Atomic conditional lock prevents race-condition double booking under concurrent requests
    const locked = await tx.doctorSchedules.updateMany({
      where: {
        doctorId: doctorData.id,
        scheduleId: payload.scheduleId,
        isBooked: false,
      },
      data: {
        isBooked: true,
      },
    });

    if (locked.count === 0) {
      throw new ApiError(
        httpStatus.CONFLICT,
        "This doctor schedule slot was just booked by another patient!"
      );
    }

    const createdAppointment = await tx.appointment.create({
      data: {
        patientId: patientData.id,
        doctorId: doctorData.id,
        scheduleId: payload.scheduleId,
        videoCallingId,
        status: AppointmentStatus.SCHEDULED,
        paymentStatus: PaymentStatus.PENDING,
      },
      include: {
        patient: true,
        doctor: {
          include: {
            doctorSpecialties: {
              include: { specialties: true },
            },
          },
        },
        schedule: true,
      },
    });

    await tx.doctorSchedules.update({
      where: {
        doctorId_scheduleId: {
          doctorId: doctorData.id,
          scheduleId: payload.scheduleId,
        },
      },
      data: {
        isBooked: true,
        appointmentId: createdAppointment.id,
      },
    });

    const createdPayment = await tx.payment.create({
      data: {
        appointmentId: createdAppointment.id,
        amount: doctorData.appointmentFee,
        transactionId,
        status: PaymentStatus.PENDING,
      },
    });

    return {
      appointmentData: createdAppointment,
      paymentData: createdPayment,
    };
  });

  let paymentUrl: string | null = null;

  if (!payload.skipPaymentInit) {
    const slotDate = appointmentData.schedule.startDate
      .toISOString()
      .slice(0, 16)
      .replace("T", " ");

    const sslSession = await SSLService.initPayment({
      amount: paymentData.amount,
      transactionId: paymentData.transactionId,
      name: patientData.name,
      email: patientData.email,
      address: patientData.address,
      phoneNumber: patientData.contactNumber,
      productName: `Consultation with ${doctorData.name} (${slotDate})`,
      appointmentId: appointmentData.id,
      doctorId: doctorData.id,
      scheduleId: payload.scheduleId,
    });

    paymentUrl = sslSession.GatewayPageURL || null;
  }

  return {
    ...appointmentData,
    payment: paymentData,
    transactionId: paymentData.transactionId,
    paymentUrl,
  };
};

const getMyAppointment = async (
  user: IAuthUser,
  filters: Record<string, any>,
  options: IPaginationOptions
) => {
  const { limit, page, skip } = paginationHelper.calculatePagination(options);
  const { ...filterData } = filters;

  const andConditions: Prisma.AppointmentWhereInput[] = [];

  if (user?.role === UserRole.PATIENT) {
    andConditions.push({
      patient: {
        email: user?.email,
      },
    });
  } else if (user?.role === UserRole.DOCTOR) {
    andConditions.push({
      doctor: {
        email: user?.email,
      },
    });
  }

  if (Object.keys(filterData).length > 0) {
    const filterConditions = Object.keys(filterData).map((key) => ({
      [key]: {
        equals: filterData[key],
      },
    }));
    andConditions.push(...filterConditions);
  }

  const whereConditions: Prisma.AppointmentWhereInput =
    andConditions.length > 0 ? { AND: andConditions } : {};

  const [result, total] = await Promise.all([
    prisma.appointment.findMany({
      where: whereConditions,
      skip,
      take: limit,
      orderBy:
        options.sortBy && options.sortOrder
          ? { [options.sortBy]: options.sortOrder }
          : { createdAt: "desc" },
      include:
        user?.role === UserRole.PATIENT
          ? {
              doctor: {
                include: {
                  doctorSpecialties: { include: { specialties: true } },
                },
              },
              schedule: true,
              payment: true,
              prescription: true,
              review: true,
            }
          : {
              patient: {
                include: {
                  medicalReports: true,
                  patientHealthData: true,
                },
              },
              schedule: true,
              payment: true,
              prescription: true,
              review: true,
            },
    }),
    prisma.appointment.count({
      where: whereConditions,
    }),
  ]);

  return {
    meta: {
      total,
      page,
      limit,
    },
    data: result,
  };
};

const getByIdFromDB = async (appointmentId: string, user: IAuthUser) => {
  const appointment = await prisma.appointment.findUnique({
    where: { id: appointmentId },
    include: {
      doctor: {
        include: {
          doctorSpecialties: { include: { specialties: true } },
        },
      },
      patient: {
        include: {
          patientHealthData: true,
          medicalReports: true,
        },
      },
      schedule: true,
      payment: true,
      prescription: true,
      review: true,
    },
  });

  if (!appointment) {
    throw new ApiError(httpStatus.NOT_FOUND, "Appointment not found!");
  }

  if (
    user?.role === UserRole.PATIENT &&
    appointment.patient.email !== user.email
  ) {
    throw new ApiError(
      httpStatus.FORBIDDEN,
      "You are not authorized to view this appointment!"
    );
  }

  if (
    user?.role === UserRole.DOCTOR &&
    appointment.doctor.email !== user.email
  ) {
    throw new ApiError(
      httpStatus.FORBIDDEN,
      "You are not authorized to view this appointment!"
    );
  }

  return appointment;
};

const getAllFromDB = async (
  filters: Record<string, any>,
  options: IPaginationOptions
) => {
  const { limit, page, skip } = paginationHelper.calculatePagination(options);
  const { patientEmail, doctorEmail, ...filterData } = filters;
  const andConditions: Prisma.AppointmentWhereInput[] = [];

  if (patientEmail) {
    andConditions.push({
      patient: {
        email: patientEmail,
      },
    });
  }
  if (doctorEmail) {
    andConditions.push({
      doctor: {
        email: doctorEmail,
      },
    });
  }

  if (Object.keys(filterData).length > 0) {
    andConditions.push({
      AND: Object.keys(filterData).map((key) => ({
        [key]: {
          equals: filterData[key],
        },
      })),
    });
  }

  const whereConditions: Prisma.AppointmentWhereInput =
    andConditions.length > 0 ? { AND: andConditions } : {};

  const [result, total] = await Promise.all([
    prisma.appointment.findMany({
      where: whereConditions,
      skip,
      take: limit,
      orderBy:
        options.sortBy && options.sortOrder
          ? { [options.sortBy]: options.sortOrder }
          : { createdAt: "desc" },
      include: {
        doctor: {
          include: {
            doctorSpecialties: { include: { specialties: true } },
          },
        },
        patient: true,
        schedule: true,
        payment: true,
        prescription: true,
        review: true,
      },
    }),
    prisma.appointment.count({
      where: whereConditions,
    }),
  ]);

  return {
    meta: {
      total,
      page,
      limit,
    },
    data: result,
  };
};

/**
 * Enforces role-based appointment status state machine:
 * - PATIENT: may only cancel (CANCELED) their own SCHEDULED appointment.
 * - DOCTOR: may only update their own appointments; INPROGRESS/COMPLETED require paymentStatus === PAID.
 * - ADMIN: may manage any appointment; INPROGRESS/COMPLETED require paymentStatus === PAID.
 * - COMPLETED and CANCELED are terminal states.
 * - Transitioning to CANCELED atomically releases the DoctorSchedules slot.
 */
const changeAppointmentStatus = async (
  appointmentId: string,
  status: AppointmentStatus,
  user: IAuthUser
) => {
  const appointmentData = await prisma.appointment.findUnique({
    where: {
      id: appointmentId,
    },
    include: {
      doctor: true,
      patient: true,
      schedule: true,
      payment: true,
    },
  });

  if (!appointmentData) {
    throw new ApiError(httpStatus.NOT_FOUND, "Appointment not found!");
  }

  // Terminal state check
  if (
    appointmentData.status === AppointmentStatus.COMPLETED ||
    appointmentData.status === AppointmentStatus.CANCELED
  ) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      `Cannot change status of an already ${appointmentData.status.toLowerCase()} appointment!`
    );
  }

  // Role-specific ownership & transition permissions
  if (user?.role === UserRole.PATIENT) {
    if (appointmentData.patient.email !== user.email) {
      throw new ApiError(
        httpStatus.FORBIDDEN,
        "You can only manage your own appointments!"
      );
    }
    if (status !== AppointmentStatus.CANCELED) {
      throw new ApiError(
        httpStatus.FORBIDDEN,
        "Patients are only allowed to cancel their scheduled appointments!"
      );
    }
    if (appointmentData.status !== AppointmentStatus.SCHEDULED) {
      throw new ApiError(
        httpStatus.BAD_REQUEST,
        "Only scheduled appointments can be canceled by the patient!"
      );
    }
  } else if (user?.role === UserRole.DOCTOR) {
    if (appointmentData.doctor.email !== user.email) {
      throw new ApiError(
        httpStatus.FORBIDDEN,
        "This is not your appointment!"
      );
    }
  }

  // Server business rule: consultation cannot start or complete until payment is verified PAID/APPROVED
  if (
    (status === AppointmentStatus.INPROGRESS ||
      status === AppointmentStatus.COMPLETED) &&
    !SETTLED_PAYMENT_STATUSES.includes(appointmentData.paymentStatus)
  ) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "Appointment cannot be started or completed until full payment is verified!"
    );
  }

  if (
    appointmentData.status === AppointmentStatus.INPROGRESS &&
    status === AppointmentStatus.SCHEDULED
  ) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "An in-progress appointment cannot be reverted back to scheduled!"
    );
  }

  const result = await prisma.$transaction(async (tx) => {
    let nextPaymentStatus = appointmentData.paymentStatus;
    if (
      status === AppointmentStatus.INPROGRESS &&
      appointmentData.paymentStatus === PaymentStatus.PAID
    ) {
      nextPaymentStatus = PaymentStatus.APPROVED;
    } else if (status === AppointmentStatus.COMPLETED) {
      nextPaymentStatus = PaymentStatus.COMPLETED;
    } else if (
      status === AppointmentStatus.CANCELED &&
      appointmentData.paymentStatus === PaymentStatus.PENDING
    ) {
      nextPaymentStatus = PaymentStatus.CANCELLED;
    }

    const updated = await tx.appointment.update({
      where: {
        id: appointmentId,
      },
      data: {
        status,
        paymentStatus: nextPaymentStatus,
      },
      include: {
        doctor: true,
        patient: true,
        schedule: true,
        payment: true,
      },
    });

    if (
      appointmentData.payment &&
      nextPaymentStatus !== appointmentData.payment.status
    ) {
      await tx.payment.update({
        where: { id: appointmentData.payment.id },
        data: { status: nextPaymentStatus },
      });
    }

    if (status === AppointmentStatus.CANCELED) {
      await tx.doctorSchedules.updateMany({
        where: {
          doctorId: appointmentData.doctorId,
          scheduleId: appointmentData.scheduleId,
          appointmentId: appointmentData.id,
        },
        data: {
          isBooked: false,
          appointmentId: null,
        },
      });
    }

    return updated;
  });

  return result;
};

/**
 * Automatically cancels unpaid appointments older than 30 minutes and frees
 * their held doctor schedule slots while preserving booking history.
 */
const cancelUnpaidAppointments = async () => {
  const thirtyMinAgo = new Date(Date.now() - 30 * 60 * 1000);

  const expiredUnpaid = await prisma.appointment.findMany({
    where: {
      createdAt: {
        lte: thirtyMinAgo,
      },
      paymentStatus: PaymentStatus.PENDING,
      status: AppointmentStatus.SCHEDULED,
    },
  });

  if (expiredUnpaid.length === 0) {
    return { canceledCount: 0 };
  }

  const idsToCancel = expiredUnpaid.map((a) => a.id);

  await prisma.$transaction(async (tx) => {
    await tx.appointment.updateMany({
      where: {
        id: { in: idsToCancel },
      },
      data: {
        status: AppointmentStatus.CANCELED,
        paymentStatus: PaymentStatus.CANCELLED,
      },
    });

    await tx.payment.updateMany({
      where: {
        appointmentId: { in: idsToCancel },
        status: PaymentStatus.PENDING,
      },
      data: {
        status: PaymentStatus.CANCELLED,
      },
    });

    for (const appt of expiredUnpaid) {
      await tx.doctorSchedules.updateMany({
        where: {
          doctorId: appt.doctorId,
          scheduleId: appt.scheduleId,
          appointmentId: appt.id,
        },
        data: {
          isBooked: false,
          appointmentId: null,
        },
      });
    }
  });

  return { canceledCount: expiredUnpaid.length };
};

export const AppointmentService = {
  createAppointment,
  getMyAppointment,
  getByIdFromDB,
  getAllFromDB,
  changeAppointmentStatus,
  cancelUnpaidAppointments,
};
