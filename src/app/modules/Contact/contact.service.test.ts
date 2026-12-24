import assert from "node:assert/strict";
import test from "node:test";
import { Contact, ContactStatus, Prisma } from "@prisma/client";
import { IContactRepository } from "./contact.interface";
import { createContactService } from "./contact.service";

const buildContact = (overrides: Partial<Contact> = {}): Contact => ({
  id: "contact-1",
  name: "Ayesha Siddiqua",
  email: "ayesha@example.com",
  contactNumber: "+8801712345678",
  subject: "Appointment Reschedule Request",
  message: "I need assistance rescheduling my cardiology consultation.",
  status: ContactStatus.PENDING,
  adminReply: null,
  repliedAt: null,
  createdAt: new Date("2026-12-22T10:00:00.000Z"),
  updatedAt: new Date("2026-12-22T10:00:00.000Z"),
  ...overrides,
});

const createMockRepository = () => {
  const calls: {
    create: Prisma.ContactCreateInput[];
    findMany: Array<{
      where: Prisma.ContactWhereInput;
      skip: number;
      take: number;
      orderBy: Prisma.ContactOrderByWithRelationInput;
    }>;
    updateById: Array<{ id: string; data: Prisma.ContactUpdateInput }>;
    deleteById: string[];
  } = {
    create: [],
    findMany: [],
    updateById: [],
    deleteById: [],
  };

  const rows = [buildContact()];

  const repository: IContactRepository = {
    async create(data) {
      calls.create.push(data);
      return buildContact({
        name: data.name,
        email: data.email,
        contactNumber: (data.contactNumber as string | null) ?? null,
        subject: data.subject ?? "General Inquiry",
        message: data.message,
        status: data.status ?? ContactStatus.PENDING,
      });
    },
    async findMany(where, skip, take, orderBy) {
      calls.findMany.push({ where, skip, take, orderBy });
      return rows;
    },
    async count() {
      return rows.length;
    },
    async findById(id) {
      return id === "missing-id" ? null : buildContact({ id });
    },
    async updateById(id, data) {
      calls.updateById.push({ id, data });
      return buildContact({
        id,
        status: (data.status as ContactStatus) ?? ContactStatus.RESOLVED,
        adminReply: (data.adminReply as string | null) ?? null,
        repliedAt: (data.repliedAt as Date | null) ?? null,
      });
    },
    async deleteById(id) {
      calls.deleteById.push(id);
      return buildContact({ id });
    },
  };

  return { calls, repository, rows };
};

test("ContactService normalizes fullName, phone, and default subject when creating an inquiry", async () => {
  const { calls, repository } = createMockRepository();
  const service = createContactService(repository);

  const result = await service.createContact({
    fullName: "  Rakibul Hasan  ",
    email: "  rakibul@example.com ",
    phone: " +8801813200001 ",
    message: "  How can I download my lab prescription? ",
  });

  assert.equal(calls.create.length, 1);
  assert.equal(calls.create[0].name, "Rakibul Hasan");
  assert.equal(calls.create[0].email, "rakibul@example.com");
  assert.equal(calls.create[0].contactNumber, "+8801813200001");
  assert.equal(calls.create[0].subject, "General Inquiry");
  assert.equal(result.status, ContactStatus.PENDING);
});

test("ContactService retrieves paginated contacts with search and status filter", async () => {
  const { calls, repository, rows } = createMockRepository();
  const service = createContactService(repository);

  const result = await service.getAllFromDB(
    { searchTerm: "cardiology", status: ContactStatus.PENDING },
    { page: 2, limit: 5 }
  );

  assert.equal(result.data, rows);
  assert.deepEqual(result.meta, { page: 2, limit: 5, total: 1 });
  assert.equal(calls.findMany[0].skip, 5);
  assert.equal(calls.findMany[0].take, 5);
});

test("ContactService auto-resolves pending inquiry and sets repliedAt when adminReply is added", async () => {
  const { calls, repository } = createMockRepository();
  const service = createContactService(repository);

  const updated = await service.updateIntoDB("contact-1", {
    adminReply: "Your appointment has been moved to tomorrow at 10:00 AM.",
  });

  assert.equal(calls.updateById.length, 1);
  assert.equal(calls.updateById[0].data.status, ContactStatus.RESOLVED);
  assert.ok(calls.updateById[0].data.repliedAt instanceof Date);
  assert.equal(updated.status, ContactStatus.RESOLVED);
});

test("ContactService throws 404 when contact id does not exist", async () => {
  const { repository } = createMockRepository();
  const service = createContactService(repository);

  await assert.rejects(
    () => service.getByIdFromDB("missing-id"),
    /Contact message not found!/
  );
});
