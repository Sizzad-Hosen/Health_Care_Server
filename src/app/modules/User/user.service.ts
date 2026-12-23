import { Admin, Doctor, Patient, Prisma, UserRole, UserStatus } from "@prisma/client";
import bcrypt from "bcryptjs";
import prisma from "../../../shared/prisma";
import { fileUploader } from "../../../helpars/fileUploder";
import { Request } from "express";
import { IFile } from "../../interface/file";
import config from "../../config";
import { IAuthUser } from "../../interface/common";
import { IPaginationOptions } from "../../interface/pagination";
import { paginationHelper } from "../../../helpars/paginationHelpers";
import { userSearchAbleFields } from "./user.constant";


const createAdmin = async (req: Request): Promise<Admin> => {

    const file = req.file;

    if (file) {
        const uploadToCloudinary = await fileUploader.uploadToCloudinary(file);
        req.body.admin.profilePhoto = uploadToCloudinary?.secure_url
    }

    const hashedPassword: string = await bcrypt.hash(req.body.password, Number(config.salt_round))

    const userData = {
        email: req.body.admin.email,
        password: hashedPassword,
        role: UserRole.ADMIN
    }

    const result = await prisma.$transaction(async (transactionClient) => {
        const createdAdminData = await transactionClient.admin.create({
            data: req.body.admin
        });

        await transactionClient.user.create({
            data: {
                ...userData,
                adminId: createdAdminData.id
            }
        });

        return createdAdminData;
    });

    return result;
};




const createDoctor = async (req: Request): Promise<Doctor> => {

    const file = req.file;

    if (file) {
        const uploadToCloudinary = await fileUploader.uploadToCloudinary(file);
        req.body.doctor.profilePhoto = uploadToCloudinary?.secure_url
    }
    const hashedPassword: string = await bcrypt.hash(req.body.password, Number(config.salt_round))

    const userData = {
        email: req.body.doctor.email,
        password: hashedPassword,
        role: UserRole.DOCTOR
    }

    const result = await prisma.$transaction(async (transactionClient) => {
        const createdDoctorData = await transactionClient.doctor.create({
            data: req.body.doctor
        });

        await transactionClient.user.create({
            data: {
                ...userData,
                doctorId: createdDoctorData.id
            }
        });

        return createdDoctorData;
    });

    return result;
};




const createPatient = async (req: Request): Promise<Patient> => {
    const file = req.file;

    if (file) {
        const uploadedProfileImage = await fileUploader.uploadToCloudinary(file);
        req.body.patient.profilePhoto = uploadedProfileImage?.secure_url;
    }

    const hashedPassword: string = await bcrypt.hash(req.body.password, Number(config.salt_round))

    const userData = {
        email: req.body.patient.email,
        password: hashedPassword,
        role: UserRole.PATIENT
    }

    const result = await prisma.$transaction(async (transactionClient) => {
        const createdPatientData = await transactionClient.patient.create({
            data: req.body.patient
        });

        await transactionClient.user.create({
            data: {
                ...userData,
                patientId: createdPatientData.id
            }
        });

        return createdPatientData;
    });

    return result;
};


const sanitizeAdminProfileUpdate = (raw: Record<string, any>): Prisma.AdminUpdateInput => {
    const data: Prisma.AdminUpdateInput = {};
    if (typeof raw?.name === "string" && raw.name.trim()) data.name = raw.name.trim();
    if (typeof raw?.contactNumber === "string" && raw.contactNumber.trim()) {
        data.contactNumber = raw.contactNumber.trim();
    }
    if (typeof raw?.profilePhoto === "string" && raw.profilePhoto.trim()) {
        data.profilePhoto = raw.profilePhoto.trim();
    }
    return data;
};

const sanitizeDoctorProfileUpdate = (raw: Record<string, any>): Prisma.DoctorUpdateInput => {
    const data: Prisma.DoctorUpdateInput = {};
    if (typeof raw?.name === "string" && raw.name.trim()) data.name = raw.name.trim();
    if (typeof raw?.contactNumber === "string" && raw.contactNumber.trim()) {
        data.contactNumber = raw.contactNumber.trim();
    }
    if (typeof raw?.address === "string") data.address = raw.address.trim();
    if (typeof raw?.registrationNumber === "string" && raw.registrationNumber.trim()) {
        data.registrationNumber = raw.registrationNumber.trim();
    }
    if (raw?.experience !== undefined && raw?.experience !== "") {
        const exp = Number(raw.experience);
        if (!Number.isNaN(exp)) data.experience = exp;
    }
    if (raw?.gender === "MALE" || raw?.gender === "FEMALE") {
        data.gender = raw.gender;
    }
    const feeRaw = raw?.appointmentFee ?? raw?.apointmentFee;
    if (feeRaw !== undefined && feeRaw !== "") {
        const fee = Number(feeRaw);
        if (!Number.isNaN(fee)) data.appointmentFee = fee;
    }
    if (typeof raw?.qualification === "string" && raw.qualification.trim()) {
        data.qualification = raw.qualification.trim();
    }
    if (typeof raw?.currentWorkingPlace === "string" && raw.currentWorkingPlace.trim()) {
        data.currentWorkingPlace = raw.currentWorkingPlace.trim();
    }
    if (typeof raw?.designation === "string" && raw.designation.trim()) {
        data.designation = raw.designation.trim();
    }
    if (typeof raw?.profilePhoto === "string" && raw.profilePhoto.trim()) {
        data.profilePhoto = raw.profilePhoto.trim();
    }
    return data;
};

const sanitizePatientProfileUpdate = (raw: Record<string, any>): Prisma.PatientUpdateInput => {
    const data: Prisma.PatientUpdateInput = {};
    if (typeof raw?.name === "string" && raw.name.trim()) data.name = raw.name.trim();
    if (typeof raw?.contactNumber === "string" && raw.contactNumber.trim()) {
        data.contactNumber = raw.contactNumber.trim();
    }
    if (typeof raw?.address === "string") data.address = raw.address.trim();
    if (raw?.gender === "MALE" || raw?.gender === "FEMALE") {
        data.gender = raw.gender;
    }
    if (typeof raw?.profilePhoto === "string" && raw.profilePhoto.trim()) {
        data.profilePhoto = raw.profilePhoto.trim();
    }
    return data;
};

const updateMyProfie = async (user: IAuthUser, req: Request) => {
    const userInfo = await prisma.user.findUniqueOrThrow({
        where: {
            email: user?.email,
            status: UserStatus.ACTIVE
        }
    });

    const payload: Record<string, any> =
        req.body && typeof req.body === "object" ? { ...req.body } : {};

    const file = req.file as IFile | undefined;
    if (file) {
        const uploaded = await fileUploader.uploadToCloudinary(file);
        if (uploaded?.secure_url) {
            payload.profilePhoto = uploaded.secure_url;
        }
    }

    let profileInfo;

    if (userInfo.role === UserRole.SUPER_ADMIN || userInfo.role === UserRole.ADMIN) {
        profileInfo = await prisma.admin.update({
            where: {
                email: userInfo.email
            },
            data: sanitizeAdminProfileUpdate(payload)
        });
    }
    else if (userInfo.role === UserRole.DOCTOR) {
        profileInfo = await prisma.doctor.update({
            where: {
                email: userInfo.email
            },
            data: sanitizeDoctorProfileUpdate(payload)
        });
    }
    else if (userInfo.role === UserRole.PATIENT) {
        profileInfo = await prisma.patient.update({
            where: {
                email: userInfo.email
            },
            data: sanitizePatientProfileUpdate(payload)
        });
    }

    return { ...profileInfo };
}



const getMyProfile = async (user: IAuthUser) => {

    const userInfo = await prisma.user.findUniqueOrThrow({
        where: {
            email: user?.email,
            status: UserStatus.ACTIVE
        },
        select: {
            id: true,
            email: true,
            needPasswordChange: true,
            role: true,
            status: true
        }
    });

    let profileInfo;

    if (userInfo.role === UserRole.SUPER_ADMIN) {
        profileInfo = await prisma.admin.findUnique({
            where: {
                email: userInfo.email
            }
        })
    }
    else if (userInfo.role === UserRole.ADMIN) {
        profileInfo = await prisma.admin.findUnique({
            where: {
                email: userInfo.email
            }
        })
    }
    else if (userInfo.role === UserRole.DOCTOR) {
        profileInfo = await prisma.doctor.findUnique({
            where: {
                email: userInfo.email
            }
        })
    }
    else if (userInfo.role === UserRole.PATIENT) {
        profileInfo = await prisma.patient.findUnique({
            where: {
                email: userInfo.email
            }
        })
    }

    return { ...userInfo, ...profileInfo };
};

const getAllFromDB = async (params: any, options: IPaginationOptions) => {
    const { page, limit, skip } = paginationHelper.calculatePagination(options);
    const { searchTerm, ...filterData } = params;

    const andConditions: Prisma.UserWhereInput[] = [];

    if (searchTerm) {
        andConditions.push({
            OR: userSearchAbleFields.map(field => ({
                [field]: {
                    contains: searchTerm,
                    mode: 'insensitive'
                }
            }))
        });
    }

    if (Object.keys(filterData).length > 0) {
        andConditions.push({
            AND: Object.keys(filterData).map(key => ({
                [key]: {
                    equals: (filterData as any)[key]
                }
            }))
        });
    }

    const whereConditions: Prisma.UserWhereInput =
        andConditions.length > 0 ? { AND: andConditions } : {};

    const result = await prisma.user.findMany({
        where: whereConditions,
        skip,
        take: limit,
        orderBy: options.sortBy && options.sortOrder
            ? { [options.sortBy]: options.sortOrder }
            : { createdAt: 'desc' },
        select: {
            id: true,
            email: true,
            role: true,
            needPasswordChange: true,
            status: true,
            createdAt: true,
            updatedAt: true,
            admin: true,
            doctor: true,
            patient: true
        }
    });

    const total = await prisma.user.count({
        where: whereConditions
    });

    return {
        meta: {
            page,
            limit,
            total
        },
        data: result
    };
};

const changeProfileStatus = async (id: string, data: { status: UserStatus }) => {
    await prisma.user.findUniqueOrThrow({
        where: { id }
    });

    const updateUserStatus = await prisma.user.update({
        where: { id },
        data: { status: data.status },
        select: {
            id: true,
            email: true,
            role: true,
            needPasswordChange: true,
            status: true,
            createdAt: true,
            updatedAt: true
        }
    });

    return updateUserStatus;
};

export const UserServices = {
    createAdmin,
    createDoctor,
    createPatient,
    getAllFromDB,
    changeProfileStatus,
    getMyProfile,
    updateMyProfie
};
