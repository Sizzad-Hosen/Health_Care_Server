import { Contact, ContactStatus, Prisma } from "@prisma/client";
import httpStatus from "http-status";
import { paginationHelper } from "../../../helpars/paginationHelpers";
import ApiError from "../../errors/ApiError";
import { IPaginationOptions } from "../../interface/pagination";
import { contactSearchableFields } from "./contact.constant";
import {
  IContactFilterRequest,
  IContactRepository,
  ICreateContactPayload,
  IUpdateContactPayload,
} from "./contact.interface";
import { ContactRepository as defaultRepository } from "./contact.repository";

export const createContactService = (
  repository: IContactRepository = defaultRepository
) => {
  const createContact = async (
    payload: ICreateContactPayload
  ): Promise<Contact> => {
    const resolvedName = (payload.name || payload.fullName || "").trim();
    if (!resolvedName) {
      throw new ApiError(httpStatus.BAD_REQUEST, "Name is required");
    }

    const resolvedPhone =
      payload.contactNumber?.trim() ||
      payload.phone?.trim() ||
      payload.phoneNumber?.trim() ||
      null;

    const resolvedSubject = payload.subject?.trim() || "General Inquiry";

    return repository.create({
      name: resolvedName,
      email: payload.email.trim(),
      contactNumber: resolvedPhone,
      subject: resolvedSubject,
      message: payload.message.trim(),
      status: ContactStatus.PENDING,
    });
  };

  const getAllFromDB = async (
    filters: IContactFilterRequest,
    options: IPaginationOptions
  ) => {
    const { limit, page, skip } = paginationHelper.calculatePagination(options);
    const { searchTerm, ...filterData } = filters;

    const andConditions: Prisma.ContactWhereInput[] = [];

    if (searchTerm) {
      andConditions.push({
        OR: contactSearchableFields.map((field) => ({
          [field]: {
            contains: searchTerm,
            mode: "insensitive",
          },
        })),
      });
    }

    if (Object.keys(filterData).length > 0) {
      andConditions.push({
        AND: Object.keys(filterData).map((key) => ({
          [key]: {
            equals: (filterData as any)[key],
          },
        })),
      });
    }

    const whereConditions: Prisma.ContactWhereInput =
      andConditions.length > 0 ? { AND: andConditions } : {};

    const orderBy: Prisma.ContactOrderByWithRelationInput =
      options.sortBy && options.sortOrder
        ? { [options.sortBy]: options.sortOrder as Prisma.SortOrder }
        : { createdAt: "desc" };

    const [data, total] = await Promise.all([
      repository.findMany(whereConditions, skip, limit, orderBy),
      repository.count(whereConditions),
    ]);

    return {
      meta: {
        page,
        limit,
        total,
      },
      data,
    };
  };

  const getByIdFromDB = async (id: string): Promise<Contact> => {
    const result = await repository.findById(id);
    if (!result) {
      throw new ApiError(httpStatus.NOT_FOUND, "Contact message not found!");
    }
    return result;
  };

  const updateIntoDB = async (
    id: string,
    payload: IUpdateContactPayload
  ): Promise<Contact> => {
    const existing = await getByIdFromDB(id);

    const updateData: Prisma.ContactUpdateInput = {};

    if (payload.subject !== undefined) {
      updateData.subject = payload.subject.trim();
    }

    if (payload.adminReply !== undefined) {
      updateData.adminReply = payload.adminReply.trim();
      updateData.repliedAt = new Date();
      if (!payload.status && existing.status === ContactStatus.PENDING) {
        updateData.status = ContactStatus.RESOLVED;
      }
    }

    if (payload.status !== undefined) {
      updateData.status = payload.status;
    }

    return repository.updateById(id, updateData);
  };

  const deleteFromDB = async (id: string): Promise<Contact> => {
    await getByIdFromDB(id);
    return repository.deleteById(id);
  };

  return {
    createContact,
    getAllFromDB,
    getByIdFromDB,
    updateIntoDB,
    deleteFromDB,
  };
};

export const ContactService = createContactService();
