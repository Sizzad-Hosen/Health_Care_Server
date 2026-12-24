import {
    AppointmentStatus,
    Doctor,
    Patient,
    PaymentStatus,
    Schedule,
} from "@prisma/client";
import { randomUUID } from "crypto";
import prisma from "../../../src/shared/prisma";
import { APPOINTMENT_PLANS } from "../data/appointments.data";

export async function seedAppointmentsPrescriptionsAndReviews(
    doctorByEmail: Map<string, Doctor>,
    patientByEmail: Map<string, Patient>,
    pastSlots: Schedule[],
    upcomingSlots: Schedule[]
) {
    console.log("6. Seeding Appointments, Payments, Prescriptions, and Reviews...");

    const existingAppointments = await prisma.appointment.findMany({
        select: { id: true, scheduleId: true },
    });
    const usedScheduleIds = new Set(existingAppointments.map((a) => a.scheduleId));

    let pastCursor = 0;
    let upcomingCursor = 0;
    let createdAppointments = 0;
    let createdPrescriptions = 0;
    let createdReviews = 0;

    const pickUnusedSlot = (
        pool: Schedule[],
        startIndex: number
    ): { slot: Schedule; nextIndex: number } => {
        let idx = startIndex;
        while (idx < pool.length) {
            const candidate = pool[idx];
            idx++;
            if (!usedScheduleIds.has(candidate.id)) {
                usedScheduleIds.add(candidate.id);
                return { slot: candidate, nextIndex: idx };
            }
        }
        throw new Error("Ran out of unique schedule slots for seeded appointments!");
    };

    for (const plan of APPOINTMENT_PLANS) {
        const existingPayment = await prisma.payment.findUnique({
            where: { transactionId: plan.txnCode },
            include: {
                appointment: {
                    include: {
                        prescription: true,
                        review: true,
                    },
                },
            },
        });

        const doctor = doctorByEmail.get(plan.doctorEmail);
        const patient = patientByEmail.get(plan.patientEmail);
        if (!doctor || !patient) {
            continue;
        }

        if (existingPayment) {
            const appt = existingPayment.appointment;
            if (plan.prescriptionInstructions && !appt.prescription) {
                const followUpDate = plan.followUpInDays
                    ? new Date(Date.now() + plan.followUpInDays * 24 * 60 * 60 * 1000)
                    : null;
                await prisma.prescription.create({
                    data: {
                        appointmentId: appt.id,
                        doctorId: doctor.id,
                        patientId: patient.id,
                        instructions: plan.prescriptionInstructions,
                        followUpDate,
                    },
                });
                createdPrescriptions++;
            }
            if (plan.review && !appt.review) {
                await prisma.review.create({
                    data: {
                        appointmentId: appt.id,
                        doctorId: doctor.id,
                        patientId: patient.id,
                        rating: plan.review.rating,
                        comment: plan.review.comment,
                    },
                });
                createdReviews++;
            }
            continue;
        }

        const isCompleted = plan.status === AppointmentStatus.COMPLETED;
        let chosenSlot: Schedule;
        if (isCompleted) {
            const picked = pickUnusedSlot(pastSlots, pastCursor);
            chosenSlot = picked.slot;
            pastCursor = picked.nextIndex;
        } else {
            const picked = pickUnusedSlot(upcomingSlots, upcomingCursor);
            chosenSlot = picked.slot;
            upcomingCursor = picked.nextIndex;
        }

        await prisma.$transaction(async (tx) => {
            await tx.doctorSchedules.upsert({
                where: {
                    doctorId_scheduleId: {
                        doctorId: doctor.id,
                        scheduleId: chosenSlot.id,
                    },
                },
                update: {},
                create: {
                    doctorId: doctor.id,
                    scheduleId: chosenSlot.id,
                    isBooked: false,
                },
            });

            const appointment = await tx.appointment.create({
                data: {
                    patientId: patient.id,
                    doctorId: doctor.id,
                    scheduleId: chosenSlot.id,
                    videoCallingId: randomUUID(),
                    status: plan.status,
                    paymentStatus: PaymentStatus.PAID,
                },
            });

            await tx.doctorSchedules.update({
                where: {
                    doctorId_scheduleId: {
                        doctorId: doctor.id,
                        scheduleId: chosenSlot.id,
                    },
                },
                data: {
                    isBooked: true,
                    appointmentId: appointment.id,
                },
            });

            await tx.payment.create({
                data: {
                    appointmentId: appointment.id,
                    amount: doctor.appointmentFee,
                    transactionId: plan.txnCode,
                    status: PaymentStatus.PAID,
                    paymentGatewayData: {
                        provider: "SSLCommerz-Seed",
                        val_id: `VAL-${plan.txnCode}`,
                        card_type: "VISA-Dutch Bangla",
                        currency: "BDT",
                        status: "VALID",
                        tran_date: new Date().toISOString(),
                    },
                },
            });

            if (isCompleted && plan.prescriptionInstructions) {
                const followUpDate = plan.followUpInDays
                    ? new Date(Date.now() + plan.followUpInDays * 24 * 60 * 60 * 1000)
                    : null;

                await tx.prescription.create({
                    data: {
                        appointmentId: appointment.id,
                        doctorId: doctor.id,
                        patientId: patient.id,
                        instructions: plan.prescriptionInstructions,
                        followUpDate,
                    },
                });
                createdPrescriptions++;
            }

            if (isCompleted && plan.review) {
                await tx.review.create({
                    data: {
                        appointmentId: appointment.id,
                        doctorId: doctor.id,
                        patientId: patient.id,
                        rating: plan.review.rating,
                        comment: plan.review.comment,
                    },
                });
                createdReviews++;
            }

            createdAppointments++;
        });
    }

    console.log(
        `   -> Created ${createdAppointments} new appointments/payments, ${createdPrescriptions} prescriptions, and ${createdReviews} reviews.`
    );
}
