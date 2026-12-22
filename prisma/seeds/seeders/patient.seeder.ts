import { Patient, UserRole, UserStatus } from "@prisma/client";
import prisma from "../../../src/shared/prisma";
import { PATIENTS_DATA } from "../data/patients.data";
import { avatarUrl } from "../seed.utils";

export async function seedPatients(patientPasswordHash: string): Promise<Map<string, Patient>> {
    console.log("4. Seeding Patients, Health Data, and Medical Reports...");
    const patientByEmail = new Map<string, Patient>();

    for (const item of PATIENTS_DATA) {
        let patient = await prisma.patient.findUnique({ where: { email: item.email } });
        if (!patient) {
            patient = await prisma.patient.create({
                data: {
                    name: item.name,
                    email: item.email,
                    profilePhoto: avatarUrl(item.name, "059669"),
                    contactNumber: item.contactNumber,
                    address: item.address,
                    gender: item.gender,
                },
            });
        }

        const existingUser = await prisma.user.findUnique({ where: { email: item.email } });
        if (!existingUser) {
            await prisma.user.create({
                data: {
                    email: item.email,
                    password: patientPasswordHash,
                    role: UserRole.PATIENT,
                    needPasswordChange: false,
                    status: UserStatus.ACTIVE,
                    patientId: patient.id,
                },
            });
        } else if (!existingUser.patientId) {
            await prisma.user.update({
                where: { id: existingUser.id },
                data: { patientId: patient.id },
            });
        }

        await prisma.patientHealthData.upsert({
            where: { patientId: patient.id },
            update: {},
            create: {
                patientId: patient.id,
                gender: item.gender,
                dateOfBirth: new Date(item.dateOfBirth),
                bloodGroup: item.bloodGroup,
                height: item.height,
                weight: item.weight,
                hasAllergies: item.hasAllergies,
                hasDiabetes: item.hasDiabetes,
                smokingStatus: item.smokingStatus,
                maritalStatus: item.maritalStatus,
                dietaryPreferences: item.dietaryPreferences,
                immunizationStatus: item.immunizationStatus,
                mentalHealthHistory: item.mentalHealthHistory,
                hasPastSurgeries: item.hasPastSurgeries,
            },
        });

        const existingReports = await prisma.medicalReport.findMany({
            where: { patientId: patient.id },
        });
        const existingNames = new Set(existingReports.map((r) => r.reportName));

        const missingReports = item.reports
            .filter((r) => !existingNames.has(r.reportName))
            .map((r) => ({
                patientId: patient.id,
                reportName: r.reportName,
                reportLink: r.reportLink,
            }));

        if (missingReports.length > 0) {
            await prisma.medicalReport.createMany({ data: missingReports });
        }

        patientByEmail.set(patient.email, patient);
    }

    console.log(`   -> ${patientByEmail.size} seeded patients with health profiles & medical reports.`);
    return patientByEmail;
}
