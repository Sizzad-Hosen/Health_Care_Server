import { PaymentStatus, UserRole } from "@prisma/client";

import ApiError from "../../errors/ApiError";
import prisma from "../../../shared/prisma";
import { IAuthUser } from "../../interface/common";

const fetchDashboardMetaData = async (user: IAuthUser) => {
    let metaData;
    switch (user?.role) {
        case UserRole.ADMIN:
            metaData = getAdminMetaData();
            break;
        case UserRole.DOCTOR:
            metaData = getDoctorMetaData(user as IAuthUser);
            break;
        case UserRole.PATIENT:
            metaData = getPatientMetaData(user)
            break;
        default:
            throw new Error('Invalid user role!')
    }

    return metaData;
};

const getAdminMetaData = async () => {
    const [
        appointmentCount,
        patientCount,
        doctorCount,
        adminCount,
        paymentCount,
        totalRevenue,
        paymentStatusGroups,
        recentPayments,
        barChartData,
        pieCharData,
    ] = await Promise.all([
        prisma.appointment.count(),
        prisma.patient.count(),
        prisma.doctor.count(),
        prisma.admin.count(),
        prisma.payment.count(),
        prisma.payment.aggregate({
            _sum: { amount: true },
            where: {
                status: {
                    in: [PaymentStatus.PAID, PaymentStatus.APPROVED, PaymentStatus.COMPLETED],
                },
            },
        }),
        prisma.payment.groupBy({
            by: ['status'],
            _count: { id: true },
            _sum: { amount: true },
        }),
        prisma.payment.findMany({
            take: 10,
            orderBy: { createdAt: 'desc' },
            include: {
                appointment: {
                    include: {
                        patient: { select: { id: true, name: true, email: true } },
                        doctor: { select: { id: true, name: true, email: true, designation: true } },
                        schedule: true,
                    },
                },
            },
        }),
        getBarChartData(),
        getPieChartData(),
    ]);

    const paymentStatusDistribution = paymentStatusGroups.map((g) => ({
        status: g.status,
        count: Number(g._count.id),
        amount: g._sum.amount ?? 0,
    }));

    return {
        appointmentCount,
        patientCount,
        doctorCount,
        adminCount,
        paymentCount,
        totalRevenue,
        paymentStatusDistribution,
        recentPayments,
        barChartData,
        pieCharData,
    };
}

const getDoctorMetaData = async (user: IAuthUser) => {
    const doctorData = await prisma.doctor.findUniqueOrThrow({
        where: {
            email: user?.email
        }
    });

    const appointmentCount = await prisma.appointment.count({
        where: {
            doctorId: doctorData.id
        }
    });

    const patientCount = await prisma.appointment.groupBy({
        by: ['patientId'],
        _count: {
            id: true
        }
    });

    const reviewCount = await prisma.review.count({
        where: {
            doctorId: doctorData.id
        }
    });

    const totalRevenue = await prisma.payment.aggregate({
        _sum: {
            amount: true
        },
        where: {
            appointment: {
                doctorId: doctorData.id
            },
            status: {
                in: [PaymentStatus.PAID, PaymentStatus.APPROVED, PaymentStatus.COMPLETED],
            }
        }
    });

    const appointmentStatusDistribution = await prisma.appointment.groupBy({
        by: ['status'],
        _count: { id: true },
        where: {
            doctorId: doctorData.id
        }
    });

    const formattedAppointmentStatusDistribution = appointmentStatusDistribution.map(({ status, _count }) => ({
        status,
        count: Number(_count.id)
    }))

    return {
        appointmentCount,
        reviewCount,
        patientCount: patientCount.length,
        totalRevenue,
        formattedAppointmentStatusDistribution
    }
}

const getPatientMetaData = async (user: IAuthUser) => {
    const patientData = await prisma.patient.findUniqueOrThrow({
        where: {
            email: user?.email
        }
    });

    const appointmentCount = await prisma.appointment.count({
        where: {
            patientId: patientData.id
        }
    });

    const prescriptionCount = await prisma.prescription.count({
        where: {
            patientId: patientData.id
        }
    });

    const reviewCount = await prisma.review.count({
        where: {
            patientId: patientData.id
        }
    });

    const appointmentStatusDistribution = await prisma.appointment.groupBy({
        by: ['status'],
        _count: { id: true },
        where: {
            patientId: patientData.id
        }
    });

    const formattedAppointmentStatusDistribution = appointmentStatusDistribution.map(({ status, _count }) => ({
        status,
        count: Number(_count.id)
    }))

    return {
        appointmentCount,
        prescriptionCount,
        reviewCount,
        formattedAppointmentStatusDistribution
    }
}

const getBarChartData = async () => {
    const appointmentCountByMonth: { month: Date, count: bigint }[] = await prisma.$queryRaw`
        SELECT DATE_TRUNC('month', "createdAt") AS month,
        CAST(COUNT(*) AS INTEGER) AS count
        FROM "appointments"
        GROUP BY month
        ORDER BY month ASC
    `

    return appointmentCountByMonth;
};

const getPieChartData = async () => {
    const appointmentStatusDistribution = await prisma.appointment.groupBy({
        by: ['status'],
        _count: { id: true }
    });

    const formattedAppointmentStatusDistribution = appointmentStatusDistribution.map(({ status, _count }) => ({
        status,
        count: Number(_count.id)
    }));

    return formattedAppointmentStatusDistribution;
}

export const MetaService = {
    fetchDashboardMetaData
}