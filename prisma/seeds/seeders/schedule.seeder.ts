import { Doctor, Schedule } from "@prisma/client";
import prisma from "../../../src/shared/prisma";
import { buildSlotDate, slotKey } from "../seed.utils";

export async function seedSchedulesAndDoctorSchedules(
    doctorByEmail: Map<string, Doctor>
): Promise<{ pastSlots: Schedule[]; upcomingSlots: Schedule[] }> {
    console.log("5. Seeding 30-minute Schedules and assigning schedules to ALL doctors...");

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Past slots (-6 days to -1 day): 6 slots per day (09:00..11:30) = 36 historical slots
    const pastHours: Array<[number, number]> = [
        [9, 0],
        [9, 30],
        [10, 0],
        [10, 30],
        [11, 0],
        [11, 30],
    ];

    // Upcoming slots (+1 day to +10 days): 14 slots per day = 140 upcoming slots
    const upcomingHours: Array<[number, number]> = [
        [9, 0],
        [9, 30],
        [10, 0],
        [10, 30],
        [11, 0],
        [11, 30],
        [14, 0],
        [14, 30],
        [15, 0],
        [15, 30],
        [16, 0],
        [19, 0],
        [19, 30],
        [20, 0],
    ];

    const desiredPast: Array<{ startDate: Date; endDate: Date }> = [];
    for (let dayOffset = -6; dayOffset <= -1; dayOffset++) {
        for (const [h, m] of pastHours) {
            const startDate = buildSlotDate(today, dayOffset, h, m);
            const endDate = new Date(startDate.getTime() + 30 * 60 * 1000);
            desiredPast.push({ startDate, endDate });
        }
    }

    const desiredUpcoming: Array<{ startDate: Date; endDate: Date }> = [];
    for (let dayOffset = 1; dayOffset <= 10; dayOffset++) {
        for (const [h, m] of upcomingHours) {
            const startDate = buildSlotDate(today, dayOffset, h, m);
            const endDate = new Date(startDate.getTime() + 30 * 60 * 1000);
            desiredUpcoming.push({ startDate, endDate });
        }
    }

    const allDesired = [...desiredPast, ...desiredUpcoming];
    const minDate = allDesired[0].startDate;
    const maxDate = allDesired[allDesired.length - 1].endDate;

    const existingInWindow = await prisma.schedule.findMany({
        where: {
            startDate: { gte: minDate },
            endDate: { lte: maxDate },
        },
    });

    const existingMap = new Map<string, Schedule>();
    for (const s of existingInWindow) {
        existingMap.set(slotKey(s.startDate, s.endDate), s);
    }

    const toInsert = allDesired.filter((s) => !existingMap.has(slotKey(s.startDate, s.endDate)));
    if (toInsert.length > 0) {
        await prisma.schedule.createMany({ data: toInsert });
    }

    const finalInWindow = await prisma.schedule.findMany({
        where: {
            startDate: { gte: minDate },
            endDate: { lte: maxDate },
        },
        orderBy: { startDate: "asc" },
    });

    const finalMap = new Map<string, Schedule>();
    for (const s of finalInWindow) {
        finalMap.set(slotKey(s.startDate, s.endDate), s);
    }

    const pastSlots = desiredPast
        .map((s) => finalMap.get(slotKey(s.startDate, s.endDate))!)
        .filter(Boolean);
    const upcomingSlots = desiredUpcoming
        .map((s) => finalMap.get(slotKey(s.startDate, s.endDate))!)
        .filter(Boolean);

    // Assign 18 upcoming schedule slots to EVERY doctor in the database
    const doctors = Array.from(doctorByEmail.values());
    const doctorScheduleRows: Array<{ doctorId: string; scheduleId: string }> = [];

    doctors.forEach((doc, docIndex) => {
        const slotsPerDoctor = 18;
        for (let i = 0; i < slotsPerDoctor; i++) {
            const slotIndex = (10 + docIndex * 5 + i * 3) % upcomingSlots.length;
            const slot = upcomingSlots[slotIndex];
            if (slot) {
                doctorScheduleRows.push({
                    doctorId: doc.id,
                    scheduleId: slot.id,
                });
            }
        }
    });

    if (doctorScheduleRows.length > 0) {
        await prisma.doctorSchedules.createMany({
            data: doctorScheduleRows,
            skipDuplicates: true,
        });
    }

    console.log(
        `   -> ${pastSlots.length} past slots + ${upcomingSlots.length} upcoming slots ready; assigned schedules to all ${doctors.length} doctors.`
    );
    return { pastSlots, upcomingSlots };
}
