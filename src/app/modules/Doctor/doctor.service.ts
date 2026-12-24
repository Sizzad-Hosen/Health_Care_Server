import { Doctor, Prisma, UserStatus } from "@prisma/client";
import prisma from "../../../shared/prisma";
import { doctorSearchableFields } from "./doctor.constant";
import { IDoctorFilterRequest, IDoctorUpdate } from "./doctor.interface";
import { IPaginationOptions } from "../../interface/pagination";
import { paginationHelper } from "../../../helpars/paginationHelpers";


const SPECIALTY_ALIASES: Record<string, string> = {
    'gastroenterology': 'Gastrology',
    'gastro': 'Gastrology',
    'nuerology': 'Neurology',
    'neuro': 'Neurology',
    'internal medicine': 'Medicine',
    'general medicine': 'Medicine',
    'physio': 'Physiotherapy',
    'phioastis': 'Physiotherapy',
    'physiotherapy & rehabilitation': 'Physiotherapy',
    'obstetrics': 'Gynecology & Obstetrics',
    'gynae': 'Gynecology & Obstetrics',
    'gynecology': 'Gynecology & Obstetrics',
    'otolaryngology': 'ENT (Otolaryngology)',
    'dental': 'Dentistry',
    'dentistry & maxillofacial': 'Dentistry',
    'surgery': 'General Surgery',
    'psychiatry & mental health': 'Psychiatry',
};

const normalizeSpecialtyTerms = (raw: string | string[]): string[] => {
    const items = Array.isArray(raw) ? raw : raw.split(',');
    const terms = new Set<string>();

    for (const item of items) {
        const trimmed = item.trim();
        if (!trimmed) continue;
        const alias = SPECIALTY_ALIASES[trimmed.toLowerCase()];
        terms.add(alias || trimmed);
    }

    return Array.from(terms);
};

const getAllFromDB = async (
    filters: IDoctorFilterRequest,
    options: IPaginationOptions,
) => {
    const { limit, page, skip } = paginationHelper.calculatePagination(options);

    const { searchTerm, specialties, ...filterData } = filters;

    const andConditions: Prisma.DoctorWhereInput[] = [];

    if (searchTerm) {
        const mappedAlias = SPECIALTY_ALIASES[searchTerm.trim().toLowerCase()];
        andConditions.push({
            OR: [
                ...doctorSearchableFields.map(field => ({
                    [field]: {
                        contains: searchTerm,
                        mode: 'insensitive' as const,
                    },
                })),
                {
                    doctorSpecialties: {
                        some: {
                            specialties: {
                                title: {
                                    startsWith: mappedAlias || searchTerm,
                                    mode: 'insensitive' as const,
                                },
                            },
                        },
                    },
                },
            ],
        });
    };

    // doctor > doctorSpecialties > specialties -> title (supports single, comma-separated, or array of specialties)
    if (specialties && (Array.isArray(specialties) ? specialties.length > 0 : specialties.trim().length > 0)) {
        const specialtyTerms = normalizeSpecialtyTerms(specialties as string | string[]);
        if (specialtyTerms.length > 0) {
            andConditions.push({
                doctorSpecialties: {
                    some: {
                        OR: specialtyTerms.map(term => ({
                            specialties: {
                                title: {
                                    startsWith: term,
                                    mode: 'insensitive',
                                },
                            },
                        })),
                    },
                },
            });
        }
    };


    if (Object.keys(filterData).length > 0) {
        const filterConditions = Object.keys(filterData).map(key => {
            const targetKey = key === 'apointmentFee' ? 'appointmentFee' : key;
            const rawVal = (filterData as any)[key];
            const parsedVal = targetKey === 'appointmentFee' && typeof rawVal === 'string'
                ? Number(rawVal)
                : rawVal;
            return {
                [targetKey]: {
                    equals: parsedVal,
                },
            };
        });
        andConditions.push(...filterConditions);
    }

    andConditions.push({
        isDeleted: false,
    });

    const whereConditions: Prisma.DoctorWhereInput =
        andConditions.length > 0 ? { AND: andConditions } : {};

    const result = await prisma.doctor.findMany({
        where: whereConditions,
        skip,
        take: limit,
        orderBy: options.sortBy && options.sortOrder
            ? { [options.sortBy]: options.sortOrder }
            : { createdAt: 'desc' },
        include: {
            doctorSpecialties: {
                include: {
                    specialties: true
                }
            },
            doctorSchedules: {
                orderBy: {
                    schedule: {
                        startDate: 'asc'
                    }
                },
                include: {
                    schedule: true
                }
            },
            reviews: true
        },
    });

    const total = await prisma.doctor.count({
        where: whereConditions,
    });

    return {
        meta: {
            total,
            page,
            limit,
        },
        data: result,
    };
};

const getByIdFromDB = async (id: string): Promise<Doctor | null> => {
    const result = await prisma.doctor.findUnique({
        where: {
            id,
            isDeleted: false,
        },
        include: {
            doctorSpecialties: {
                include: {
                    specialties: true
                }
            },
            doctorSchedules: {
                orderBy: {
                    schedule: {
                        startDate: 'asc'
                    }
                },
                include: {
                    schedule: true
                }
            },
            reviews: true
        }
    });
    return result;
};

const updateIntoDB = async (id: string, payload: IDoctorUpdate) => {
    const { specialties, ...doctorData } = payload;

    const doctorInfo = await prisma.doctor.findUniqueOrThrow({
        where: {
            id
        }
    });

    await prisma.$transaction(async (transactionClient) => {
        await transactionClient.doctor.update({
            where: {
                id
            },
            data: doctorData
        });

        if (specialties && specialties.length > 0) {
            // delete specialties
            const deleteSpecialtiesIds = specialties.filter(specialty => specialty.isDeleted);
            //console.log(deleteSpecialtiesIds)
            for (const specialty of deleteSpecialtiesIds) {
                await transactionClient.doctorSpecialties.deleteMany({
                    where: {
                        doctorId: doctorInfo.id,
                        specialtiesId: specialty.specialtiesId
                    }
                });
            }

            // create specialties
            const createSpecialtiesIds = specialties.filter(specialty => !specialty.isDeleted);
            for (const specialty of createSpecialtiesIds) {
                await transactionClient.doctorSpecialties.upsert({
                    where: {
                        specialtiesId_doctorId: {
                            specialtiesId: specialty.specialtiesId,
                            doctorId: doctorInfo.id
                        }
                    },
                    update: {},
                    create: {
                        doctorId: doctorInfo.id,
                        specialtiesId: specialty.specialtiesId
                    }
                });
            }
        }
    })

    const result = await prisma.doctor.findUnique({
        where: {
            id: doctorInfo.id
        },
        include: {
            doctorSpecialties: {
                include: {
                    specialties: true
                }
            },
            doctorSchedules: {
                orderBy: {
                    schedule: {
                        startDate: 'asc'
                    }
                },
                include: {
                    schedule: true
                }
            },
            reviews: true
        }
    })
    return result;
};

const deleteFromDB = async (id: string): Promise<Doctor> => {
    return await prisma.$transaction(async transactionClient => {
        const deleteDoctor = await transactionClient.doctor.delete({
            where: {
                id,
            },
        });

        await transactionClient.user.delete({
            where: {
                email: deleteDoctor.email,
            },
        });

        return deleteDoctor;
    });
};

const softDelete = async (id: string): Promise<Doctor> => {
    return await prisma.$transaction(async transactionClient => {
        const deleteDoctor = await transactionClient.doctor.update({
            where: { id },
            data: {
                isDeleted: true,
            },
        });

        await transactionClient.user.update({
            where: {
                email: deleteDoctor.email,
            },
            data: {
                status: UserStatus.DELETED,
            },
        });

        return deleteDoctor;
    });
};



export const DoctorService = {
    updateIntoDB,
    getAllFromDB,
    getByIdFromDB,
    deleteFromDB,
    softDelete
}