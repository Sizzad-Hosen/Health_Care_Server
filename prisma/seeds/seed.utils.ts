import { UserRole } from "@prisma/client";
import prisma from "../../src/shared/prisma";

export const avatarUrl = (name: string, bg = "0284c7") =>
    `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=${bg}&color=fff&size=256`;

export const slotKey = (startDate: Date, endDate: Date) =>
    `${startDate.toISOString()}_${endDate.toISOString()}`;

export const buildSlotDate = (
    baseDay: Date,
    dayOffset: number,
    hour: number,
    minute: number
): Date => {
    const d = new Date(baseDay);
    d.setDate(d.getDate() + dayOffset);
    d.setHours(hour, minute, 0, 0);
    return d;
};

export async function linkExistingUnlinkedUsers() {
    const unlinkedUsers = await prisma.user.findMany({
        where: {
            adminId: null,
            doctorId: null,
            patientId: null,
        },
    });

    for (const u of unlinkedUsers) {
        if (u.role === UserRole.ADMIN || u.role === UserRole.SUPER_ADMIN) {
            const admin = await prisma.admin.findUnique({ where: { email: u.email } });
            if (admin) {
                await prisma.user.update({ where: { id: u.id }, data: { adminId: admin.id } });
            }
        } else if (u.role === UserRole.DOCTOR) {
            const doctor = await prisma.doctor.findUnique({ where: { email: u.email } });
            if (doctor) {
                await prisma.user.update({ where: { id: u.id }, data: { doctorId: doctor.id } });
            }
        } else if (u.role === UserRole.PATIENT) {
            const patient = await prisma.patient.findUnique({ where: { email: u.email } });
            if (patient) {
                await prisma.user.update({ where: { id: u.id }, data: { patientId: patient.id } });
            }
        }
    }
}
