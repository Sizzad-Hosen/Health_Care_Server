import { UserRole } from "@prisma/client";
import { AdminSeed } from "../seed.types";
import { avatarUrl } from "../seed.utils";

export const ADMINS_DATA: AdminSeed[] = [
    {
        name: "Super Admin",
        email: "super@admin.com",
        contactNumber: "+8801711000001",
        profilePhoto: avatarUrl("Super Admin", "1e293b"),
        role: UserRole.SUPER_ADMIN,
        password: "superadmin",
    },
    {
        name: "Sarah Jenkins",
        email: "admin@healthcare.com",
        contactNumber: "+8801711000002",
        profilePhoto: avatarUrl("Sarah Jenkins", "0f766e"),
        role: UserRole.ADMIN,
    },
    {
        name: "Md. Rafiqul Islam",
        email: "operations.admin@healthcare.com",
        contactNumber: "+8801711000003",
        profilePhoto: avatarUrl("Rafiqul Islam", "0369a1"),
        role: UserRole.ADMIN,
    },
    {
        name: "Nusrat Jahan",
        email: "clinical.admin@healthcare.com",
        contactNumber: "+8801711000004",
        profilePhoto: avatarUrl("Nusrat Jahan", "7c3aed"),
        role: UserRole.ADMIN,
    },
    {
        name: "Tanvir Ahmed",
        email: "support.admin@healthcare.com",
        contactNumber: "+8801711000005",
        profilePhoto: avatarUrl("Tanvir Ahmed", "b45309"),
        role: UserRole.ADMIN,
    },
];
