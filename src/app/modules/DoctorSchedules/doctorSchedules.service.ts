import { Prisma, UserRole } from "@prisma/client";

import ApiError from "../../errors/ApiError";
import httpStatus from "http-status";
import prisma from "../../../shared/prisma";
import { IPaginationOptions } from "../../interface/pagination";
import { IAuthUser } from "../../interface/common";
import { paginationHelper } from "../../../helpars/paginationHelpers";
import { IDoctorScheduleFilterRequest } from "./doctorSchedules.interface";

const insertIntoDB = async (
    user: any,
    payload: {
        doctorId?: string;
        scheduleIds: string[];
    }
) => {
    const isAdmin = user?.role === UserRole.ADMIN || user?.role === UserRole.SUPER_ADMIN;

    if (isAdmin && !payload.doctorId) {
        throw new ApiError(
            httpStatus.BAD_REQUEST,
            "doctorId is required when assigning schedules as an admin!"
        );
    }

    const doctorData =
        isAdmin && payload.doctorId
            ? await prisma.doctor.findUniqueOrThrow({
                  where: {
                      id: payload.doctorId,
                  },
              })
            : await prisma.doctor.findUniqueOrThrow({
                  where: {
                      email: user.email,
                  },
              });

    const doctorScheduleData = payload.scheduleIds.map((scheduleId) => ({
        doctorId: doctorData.id,
        scheduleId,
    }));

    const result = await prisma.doctorSchedules.createMany({
        data: doctorScheduleData,
        skipDuplicates: true,
    });

    return result;
};

const getMySchedule = async (
    filters: any,
    options: IPaginationOptions,
    user: IAuthUser
) => {
    const { limit, page, skip } = paginationHelper.calculatePagination(options);
    const { startDate, endDate, ...filterData } = filters;
    const doctorData = await prisma.doctor.findUniqueOrThrow({
        where: {
            email: user?.email,
        },
    });

    const andConditions: Prisma.DoctorSchedulesWhereInput[] = [
        {
            doctorId: doctorData.id,
        },
    ];

    if (startDate && endDate) {
        andConditions.push({
            AND: [
                {
                    schedule: {
                        startDate: {
                            gte: new Date(startDate),
                        },
                    },
                },
                {
                    schedule: {
                        endDate: {
                            lte: new Date(endDate),
                        },
                    },
                },
            ],
        });
    }

    if (Object.keys(filterData).length > 0) {
        if (typeof filterData.isBooked === "string" && filterData.isBooked === "true") {
            filterData.isBooked = true;
        } else if (typeof filterData.isBooked === "string" && filterData.isBooked === "false") {
            filterData.isBooked = false;
        }

        andConditions.push({
            AND: Object.keys(filterData).map((key) => {
                return {
                    [key]: {
                        equals: (filterData as any)[key],
                    },
                };
            }),
        });
    }

    const whereConditions: Prisma.DoctorSchedulesWhereInput =
        andConditions.length > 0 ? { AND: andConditions } : {};

    const result = await prisma.doctorSchedules.findMany({
        where: whereConditions,
        skip,
        take: limit,
        include: {
            doctor: true,
            schedule: true,
        },
        orderBy:
            options.sortBy && options.sortOrder
                ? { [options.sortBy]: options.sortOrder }
                : {
                      schedule: {
                          startDate: "asc",
                      },
                  },
    });
    const total = await prisma.doctorSchedules.count({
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

const deleteFromDB = async (user: IAuthUser, scheduleId: string, doctorId?: string) => {
    const isAdmin = user?.role === UserRole.ADMIN || user?.role === UserRole.SUPER_ADMIN;

    if (isAdmin && !doctorId) {
        throw new ApiError(
            httpStatus.BAD_REQUEST,
            "doctorId is required when deleting a doctor schedule as an admin!"
        );
    }

    const doctorData =
        isAdmin && doctorId
            ? await prisma.doctor.findUniqueOrThrow({
                  where: {
                      id: doctorId,
                  },
              })
            : await prisma.doctor.findUniqueOrThrow({
                  where: {
                      email: user?.email,
                  },
              });

    const isBookedSchedule = await prisma.doctorSchedules.findFirst({
        where: {
            doctorId: doctorData.id,
            scheduleId: scheduleId,
            isBooked: true,
        },
    });

    if (isBookedSchedule) {
        throw new ApiError(
            httpStatus.BAD_REQUEST,
            "You can not delete the schedule because of the schedule is already booked!"
        );
    }

    const result = await prisma.doctorSchedules.delete({
        where: {
            doctorId_scheduleId: {
                doctorId: doctorData.id,
                scheduleId: scheduleId,
            },
        },
    });
    return result;
};

const getAllFromDB = async (
    filters: IDoctorScheduleFilterRequest,
    options: IPaginationOptions
) => {
    const { limit, page, skip } = paginationHelper.calculatePagination(options);
    const { searchTerm, ...filterData } = filters;
    const andConditions = [];

    if (searchTerm) {
        andConditions.push({
            doctor: {
                name: {
                    contains: searchTerm,
                    mode: "insensitive",
                },
            },
        });
    }

    if (Object.keys(filterData).length > 0) {
        if (typeof filterData.isBooked === "string" && filterData.isBooked === "true") {
            filterData.isBooked = true;
        } else if (typeof filterData.isBooked === "string" && filterData.isBooked === "false") {
            filterData.isBooked = false;
        }
        andConditions.push({
            AND: Object.keys(filterData).map((key) => ({
                [key]: {
                    equals: (filterData as any)[key],
                },
            })),
        });
    }

    const whereConditions: any =
        andConditions.length > 0 ? { AND: andConditions } : {};
    const result = await prisma.doctorSchedules.findMany({
        include: {
            doctor: true,
            schedule: true,
        },
        where: whereConditions,
        skip,
        take: limit,
        orderBy:
            options.sortBy && options.sortOrder
                ? { [options.sortBy]: options.sortOrder }
                : {},
    });
    const total = await prisma.doctorSchedules.count({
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

export const DoctorScheduleService = {
    insertIntoDB,
    getMySchedule,
    deleteFromDB,
    getAllFromDB,
};
