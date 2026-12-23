import bcrypt from "bcryptjs";
import prisma from "../src/shared/prisma";
import { SALT_ROUNDS } from "./seeds/seed.types";
import { linkExistingUnlinkedUsers } from "./seeds/seed.utils";
import {
    seedAdmins,
    seedAppointmentsPrescriptionsAndReviews,
    seedContacts,
    seedDoctors,
    seedPatients,
    seedSchedulesAndDoctorSchedules,
    seedSpecialties,
} from "./seeds/seeders";

const seedDatabase = async () => {
    console.log("==========================================================");
    console.log(" Starting Health Care Server Comprehensive Database Seeder ");
    console.log("==========================================================");

    try {
        await linkExistingUnlinkedUsers();

        const [superAdminHash, adminHash, doctorHash, patientHash] = await Promise.all([
            bcrypt.hash("superadmin", SALT_ROUNDS),
            bcrypt.hash("Admin@1234", SALT_ROUNDS),
            bcrypt.hash("Doctor@1234", SALT_ROUNDS),
            bcrypt.hash("Patient@1234", SALT_ROUNDS),
        ]);

        const specialtyMap = await seedSpecialties();
        await seedAdmins(adminHash, superAdminHash);
        const doctorByEmail = await seedDoctors(doctorHash, specialtyMap);
        const patientByEmail = await seedPatients(patientHash);
        const { pastSlots, upcomingSlots } = await seedSchedulesAndDoctorSchedules(doctorByEmail);
        await seedAppointmentsPrescriptionsAndReviews(
            doctorByEmail,
            patientByEmail,
            pastSlots,
            upcomingSlots
        );
        await seedContacts();

        const perSpecialtyCounts = await prisma.specialties.findMany({
            include: {
                _count: {
                    select: { doctorSpecialties: true },
                },
            },
            orderBy: { title: "asc" },
        });

        console.log("\n==========================================================");
        console.log(" Doctors Per Specialty (Max 3 Enforced):                  ");
        console.log("==========================================================");
        console.table(
            perSpecialtyCounts.map((s) => ({
                specialty: s.title,
                doctorsAvailable: s._count.doctorSpecialties,
            }))
        );

        const summary = {
            users: await prisma.user.count(),
            admins: await prisma.admin.count(),
            doctors: await prisma.doctor.count(),
            patients: await prisma.patient.count(),
            specialties: await prisma.specialties.count(),
            doctorSpecialties: await prisma.doctorSpecialties.count(),
            schedules: await prisma.schedule.count(),
            doctorSchedules: await prisma.doctorSchedules.count(),
            appointments: await prisma.appointment.count(),
            payments: await prisma.payment.count(),
            prescriptions: await prisma.prescription.count(),
            reviews: await prisma.review.count(),
            patientHealthData: await prisma.patientHealthData.count(),
            medicalReports: await prisma.medicalReport.count(),
            contacts: await prisma.contact.count(),
        };

        console.log("\n==========================================================");
        console.log(" Database Seeding Completed Successfully! Summary Counts: ");
        console.log("==========================================================");
        console.table(summary);
    } catch (err) {
        console.error("Database seeding failed:", err);
        process.exitCode = 1;
    } finally {
        await prisma.$disconnect();
    }
};

void seedDatabase();
