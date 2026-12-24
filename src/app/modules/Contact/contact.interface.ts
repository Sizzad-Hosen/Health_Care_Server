import { Contact, ContactStatus, Prisma } from "@prisma/client";

export interface ICreateContactPayload {
  name?: string;
  fullName?: string;
  email: string;
  contactNumber?: string;
  phone?: string;
  phoneNumber?: string;
  subject?: string;
  message: string;
}

export interface IUpdateContactPayload {
  status?: ContactStatus;
  adminReply?: string;
  subject?: string;
}

export interface IContactFilterRequest {
  searchTerm?: string;
  email?: string;
  status?: ContactStatus;
}

export interface IContactRepository {
  create(data: Prisma.ContactCreateInput): Promise<Contact>;
  findMany(
    where: Prisma.ContactWhereInput,
    skip: number,
    take: number,
    orderBy: Prisma.ContactOrderByWithRelationInput
  ): Promise<Contact[]>;
  count(where: Prisma.ContactWhereInput): Promise<number>;
  findById(id: string): Promise<Contact | null>;
  updateById(id: string, data: Prisma.ContactUpdateInput): Promise<Contact>;
  deleteById(id: string): Promise<Contact>;
}
