import { ContactStatus } from "@prisma/client";
import prisma from "../../../src/shared/prisma";
import { CONTACTS_DATA } from "../data/contacts.data";

export async function seedContacts(): Promise<number> {
    console.log("7. Seeding Contact Us inquiries...");
    let createdCount = 0;

    for (const item of CONTACTS_DATA) {
        const existing = await prisma.contact.findFirst({
            where: {
                email: item.email,
                subject: item.subject,
            },
        });

        if (!existing) {
            await prisma.contact.create({
                data: {
                    name: item.name,
                    email: item.email,
                    contactNumber: item.contactNumber ?? null,
                    subject: item.subject,
                    message: item.message,
                    status: item.status,
                    adminReply: item.adminReply ?? null,
                    repliedAt:
                        item.adminReply || item.status === ContactStatus.RESOLVED
                            ? new Date()
                            : null,
                },
            });
            createdCount++;
        }
    }

    console.log(`   -> ${createdCount} new contact inquiries created (${CONTACTS_DATA.length} seeded templates).`);
    return createdCount;
}
