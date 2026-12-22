import { Specialties } from "@prisma/client";
import prisma from "../../../src/shared/prisma";
import { SPECIALTIES_DATA } from "../data/specialties.data";

export async function seedSpecialties(): Promise<Map<string, Specialties>> {
    console.log("1. Seeding & normalizing all 22 medical specialties...");

    // Reset doctor_specialties join rows before consolidating duplicate/legacy specialty titles
    // so we rebuild clean mappings with a strict <= 3 doctors-per-specialty cap.
    await prisma.doctorSpecialties.deleteMany({});

    const existing = await prisma.specialties.findMany();
    const byLowerTitle = new Map<string, Specialties>();
    for (const sp of existing) {
        const key = sp.title.trim().toLowerCase();
        if (byLowerTitle.has(key)) {
            await prisma.specialties.delete({ where: { id: sp.id } });
        } else {
            byLowerTitle.set(key, sp);
        }
    }

    const resultMap = new Map<string, Specialties>();

    for (const item of SPECIALTIES_DATA) {
        const canonicalKey = item.title.trim().toLowerCase();
        let target = byLowerTitle.get(canonicalKey);

        if (item.legacyTitles && item.legacyTitles.length > 0) {
            for (const legacy of item.legacyTitles) {
                const legacyKey = legacy.trim().toLowerCase();
                if (legacyKey === canonicalKey) continue;
                const legacyRow = byLowerTitle.get(legacyKey);
                if (legacyRow) {
                    if (!target) {
                        target = await prisma.specialties.update({
                            where: { id: legacyRow.id },
                            data: { title: item.title, icon: item.icon },
                        });
                        byLowerTitle.delete(legacyKey);
                        byLowerTitle.set(canonicalKey, target);
                    } else {
                        await prisma.specialties.delete({ where: { id: legacyRow.id } });
                        byLowerTitle.delete(legacyKey);
                    }
                }
            }
        }

        if (target) {
            const updated = await prisma.specialties.update({
                where: { id: target.id },
                data: { title: item.title, icon: item.icon },
            });
            byLowerTitle.set(canonicalKey, updated);
            resultMap.set(item.title, updated);
        } else {
            const created = await prisma.specialties.create({
                data: {
                    title: item.title,
                    icon: item.icon,
                },
            });
            byLowerTitle.set(canonicalKey, created);
            resultMap.set(item.title, created);
        }
    }

    for (const [key, sp] of byLowerTitle.entries()) {
        if (!sp.icon) {
            const updated = await prisma.specialties.update({
                where: { id: sp.id },
                data: { icon: "https://api.iconify.design/mdi/medical-bag.svg?color=%230ea5e9" },
            });
            byLowerTitle.set(key, updated);
        }
    }

    console.log(`   -> ${resultMap.size} canonical specialties ready.`);
    return resultMap;
}
