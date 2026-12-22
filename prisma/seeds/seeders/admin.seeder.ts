import { Admin, UserRole, UserStatus } from "@prisma/client";
import prisma from "../../../src/shared/prisma";
import { ADMINS_DATA } from "../data/admins.data";

export async function seedAdmins(
    defaultAdminPasswordHash: string,
    superAdminPasswordHash: string
): Promise<Admin[]> {
    console.log("2. Seeding Super Admin & Admin accounts...");
    const admins: Admin[] = [];

    for (const item of ADMINS_DATA) {
        const role = item.role ?? UserRole.ADMIN;
        const passwordHash =
            item.password === "superadmin" ? superAdminPasswordHash : defaultAdminPasswordHash;

        let admin = await prisma.admin.findUnique({ where: { email: item.email } });
        if (!admin) {
            admin = await prisma.admin.create({
                data: {
                    name: item.name,
                    email: item.email,
                    contactNumber: item.contactNumber,
                    profilePhoto: item.profilePhoto,
                },
            });
        }

        const existingUser = await prisma.user.findUnique({ where: { email: item.email } });
        if (!existingUser) {
            await prisma.user.create({
                data: {
                    email: item.email,
                    password: passwordHash,
                    role,
                    needPasswordChange: false,
                    status: UserStatus.ACTIVE,
                    adminId: admin.id,
                },
            });
        } else if (!existingUser.adminId) {
            await prisma.user.update({
                where: { id: existingUser.id },
                data: { adminId: admin.id },
            });
        }

        admins.push(admin);
    }

    console.log(`   -> ${admins.length} super-admin/admin accounts ready.`);
    return admins;
}
