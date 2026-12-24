import { Contact, Prisma } from "@prisma/client";
import prisma from "../../../shared/prisma";
import { IContactRepository } from "./contact.interface";

const create = async (data: Prisma.ContactCreateInput): Promise<Contact> => {
  return prisma.contact.create({ data });
};

const findMany = async (
  where: Prisma.ContactWhereInput,
  skip: number,
  take: number,
  orderBy: Prisma.ContactOrderByWithRelationInput
): Promise<Contact[]> => {
  return prisma.contact.findMany({
    where,
    skip,
    take,
    orderBy,
  });
};

const count = async (where: Prisma.ContactWhereInput): Promise<number> => {
  return prisma.contact.count({ where });
};

const findById = async (id: string): Promise<Contact | null> => {
  return prisma.contact.findUnique({
    where: { id },
  });
};

const updateById = async (
  id: string,
  data: Prisma.ContactUpdateInput
): Promise<Contact> => {
  return prisma.contact.update({
    where: { id },
    data,
  });
};

const deleteById = async (id: string): Promise<Contact> => {
  return prisma.contact.delete({
    where: { id },
  });
};

export const ContactRepository: IContactRepository = {
  create,
  findMany,
  count,
  findById,
  updateById,
  deleteById,
};
