import { AppointmentStatus, PaymentStatus, Prescription, Prisma, UserRole } from "@prisma/client"
import prisma from "../../../shared/prisma"

import ApiError from "../../errors/ApiError";
import httpStatus from "http-status";
import { IAuthUser } from "../../interface/common";
import { paginationHelper } from "../../../helpars/paginationHelpers";
import { IPaginationOptions } from "../../interface/pagination";


const insertIntoDB = async (user: IAuthUser, payload: Partial<Prescription>) => {
    const appointmentData = await prisma.appointment.findFirst({
        where: {
            id: payload.appointmentId,
            status: AppointmentStatus.COMPLETED,
            paymentStatus: {
                in: [PaymentStatus.PAID, PaymentStatus.APPROVED, PaymentStatus.COMPLETED],
            }
        },
        include: {
            doctor: true
        }
    });

    console.log(appointmentData);

    if (!appointmentData) {
        throw new ApiError(httpStatus.NOT_FOUND, "Completed and paid appointment not found!");
    }

    if (user?.role === UserRole.DOCTOR && user?.email !== appointmentData.doctor.email) {
        throw new ApiError(httpStatus.BAD_REQUEST, "This is not your appointment!")
    };

    const result = await prisma.prescription.create({
        data: {
            appointmentId: appointmentData.id,
            doctorId: appointmentData.doctorId,
            patientId: appointmentData.patientId,
            instructions: payload.instructions as string,
            followUpDate: payload.followUpDate || null || undefined
        },
        include: {
            patient: true
        }
    });


    return result;
};

const patientPrescription = async (user: IAuthUser, options: IPaginationOptions) => {
    const { limit, page, skip } = paginationHelper.calculatePagination(options);

    const whereCondition: Prisma.PrescriptionWhereInput =
        user?.role === UserRole.DOCTOR
            ? { doctor: { email: user?.email } }
            : { patient: { email: user?.email } };

    const result = await prisma.prescription.findMany({
        where: whereCondition,
        skip,
        take: limit,
        orderBy: options.sortBy && options.sortOrder
            ? { [options.sortBy]: options.sortOrder }
            : { createdAt: 'desc' },
        include: {
            doctor: true,
            patient: true,
            appointment: true
        }
    });

    const total = await prisma.prescription.count({
        where: whereCondition
    })

    return {
        meta: {
            total,
            page,
            limit
        },
        data: result
    };
};

const getAllFromDB = async (
    filters: any,
    options: IPaginationOptions,
) => {
    const { limit, page, skip } = paginationHelper.calculatePagination(options);
    const { patientEmail, doctorEmail } = filters;
    const andConditions = [];

    if (patientEmail) {
        andConditions.push({
            patient: {
                email: patientEmail
            }
        })
    }

    if (doctorEmail) {
        andConditions.push({
            doctor: {
                email: doctorEmail
            }
        })
    }

    const whereConditions: Prisma.PrescriptionWhereInput =
        andConditions.length > 0 ? { AND: andConditions } : {};

    const result = await prisma.prescription.findMany({
        where: whereConditions,
        skip,
        take: limit,
        orderBy:
            options.sortBy && options.sortOrder
                ? { [options.sortBy]: options.sortOrder }
                : {
                    createdAt: 'desc',
                },
        include: {
            doctor: true,
            patient: true,
            appointment: true,
        },
    });
    const total = await prisma.prescription.count({
        where: whereConditions,
    });

    return {
        meta: {
            total,
            page,
            limit,
        },
        data: result,
    };
};


export const PrescriptionService = {
    insertIntoDB,
    patientPrescription,
    getAllFromDB
}