import { Doctor, Specialties, UserRole, UserStatus } from "@prisma/client";
import prisma from "../../../src/shared/prisma";
import { DOCTORS_DATA } from "../data/doctors.data";
import { MAX_DOCTORS_PER_SPECIALTY } from "../seed.types";
import { avatarUrl } from "../seed.utils";

export async function seedDoctors(
    doctorPasswordHash: string,
    specialtyMap: Map<string, Specialties>
): Promise<Map<string, Doctor>> {
    console.log(
        `3. Seeding ${DOCTORS_DATA.length} Multi-Specialty Doctors (strict max ${MAX_DOCTORS_PER_SPECIALTY} doctors per specialty)...`
    );

    const doctorByEmail = new Map<string, Doctor>();
    const specialtyLinks: Array<{ doctorId: string; specialtiesId: string }> = [];
    const linkedPairs = new Set<string>();
    const countBySpecialtyId = new Map<string, number>();

    for (const sp of specialtyMap.values()) {
        countBySpecialtyId.set(sp.id, 0);
    }

    const tryAssignSpecialty = (doctorId: string, sp: Specialties): boolean => {
        const pairKey = `${doctorId}_${sp.id}`;
        if (linkedPairs.has(pairKey)) return false;
        const currentCount = countBySpecialtyId.get(sp.id) ?? 0;
        if (currentCount >= MAX_DOCTORS_PER_SPECIALTY) {
            return false;
        }
        linkedPairs.add(pairKey);
        countBySpecialtyId.set(sp.id, currentCount + 1);
        specialtyLinks.push({
            doctorId,
            specialtiesId: sp.id,
        });
        return true;
    };

    for (const item of DOCTORS_DATA) {
        const cleanName = item.name.replace(/^Dr\.(\S)/, "Dr. $1");
        let doctor = await prisma.doctor.findUnique({ where: { email: item.email } });
        if (!doctor) {
            doctor = await prisma.doctor.create({
                data: {
                    name: cleanName,
                    email: item.email,
                    profilePhoto: avatarUrl(cleanName, "0284c7"),
                    contactNumber: item.contactNumber,
                    address: item.address,
                    registrationNumber: item.registrationNumber,
                    experience: item.experience,
                    gender: item.gender,
                    appointmentFee: item.appointmentFee,
                    qualification: item.qualification,
                    currentWorkingPlace: item.currentWorkingPlace,
                    designation: item.designation,
                },
            });
        } else {
            doctor = await prisma.doctor.update({
                where: { id: doctor.id },
                data: {
                    name: cleanName,
                    designation: item.designation,
                    qualification: item.qualification,
                },
            });
        }

        const existingUser = await prisma.user.findUnique({ where: { email: item.email } });
        if (!existingUser) {
            await prisma.user.create({
                data: {
                    email: item.email,
                    password: doctorPasswordHash,
                    role: UserRole.DOCTOR,
                    needPasswordChange: false,
                    status: UserStatus.ACTIVE,
                    doctorId: doctor.id,
                },
            });
        } else if (!existingUser.doctorId) {
            await prisma.user.update({
                where: { id: existingUser.id },
                data: { doctorId: doctor.id },
            });
        }

        doctorByEmail.set(doctor.email, doctor);

        for (const spTitle of item.specialties) {
            const sp = specialtyMap.get(spTitle);
            if (sp) {
                tryAssignSpecialty(doctor.id, sp);
            }
        }
    }

    // Assign any pre-existing non-seeded doctors in the DB to specialties that still have < 3 doctors
    const allDoctorsInDb = await prisma.doctor.findMany({
        where: { isDeleted: false },
    });

    for (const doc of allDoctorsInDb) {
        if (!doctorByEmail.has(doc.email)) {
            doctorByEmail.set(doc.email, doc);
            const openSpecialty = Array.from(specialtyMap.values()).find(
                (sp) => (countBySpecialtyId.get(sp.id) ?? 0) < MAX_DOCTORS_PER_SPECIALTY
            );
            if (openSpecialty) {
                tryAssignSpecialty(doc.id, openSpecialty);
            }
        }
    }

    // Fill any remaining < 3 specialty slots using fallbackSpecialties (e.g. on a fresh empty DB)
    for (const item of DOCTORS_DATA) {
        if (!item.fallbackSpecialties) continue;
        const doc = doctorByEmail.get(item.email);
        if (!doc) continue;
        for (const fbTitle of item.fallbackSpecialties) {
            const sp = specialtyMap.get(fbTitle);
            if (sp && (countBySpecialtyId.get(sp.id) ?? 0) < MAX_DOCTORS_PER_SPECIALTY) {
                tryAssignSpecialty(doc.id, sp);
            }
        }
    }

    if (specialtyLinks.length > 0) {
        await prisma.doctorSpecialties.createMany({
            data: specialtyLinks,
            skipDuplicates: true,
        });
    }

    console.log(
        `   -> ${doctorByEmail.size} active doctors linked across ${specialtyMap.size} specialties (${specialtyLinks.length} total specialty links, max ${MAX_DOCTORS_PER_SPECIALTY}/specialty).`
    );
    return doctorByEmail;
}
