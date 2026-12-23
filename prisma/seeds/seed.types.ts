import {
    AppointmentStatus,
    BloodGroup,
    ContactStatus,
    Gender,
    MaritalStatus,
    UserRole,
} from "@prisma/client";

export const SALT_ROUNDS = 12;
export const MAX_DOCTORS_PER_SPECIALTY = 3;

export interface SpecialtySeed {
    title: string;
    icon: string;
    legacyTitles?: string[];
}

export interface AdminSeed {
    name: string;
    email: string;
    contactNumber: string;
    profilePhoto: string;
    role?: UserRole;
    password?: string;
}

export interface DoctorSeed {
    name: string;
    email: string;
    contactNumber: string;
    address: string;
    registrationNumber: string;
    experience: number;
    gender: Gender;
    appointmentFee: number;
    qualification: string;
    currentWorkingPlace: string;
    designation: string;
    specialties: string[];
    fallbackSpecialties?: string[];
}

export interface PatientSeed {
    name: string;
    email: string;
    contactNumber: string;
    address: string;
    gender: Gender;
    dateOfBirth: string;
    bloodGroup: BloodGroup;
    height: string;
    weight: string;
    hasAllergies: boolean;
    hasDiabetes: boolean;
    smokingStatus: boolean;
    maritalStatus: MaritalStatus;
    dietaryPreferences: string;
    immunizationStatus: string;
    mentalHealthHistory: string;
    hasPastSurgeries: boolean;
    reports: Array<{ reportName: string; reportLink: string }>;
}

export interface AppointmentSeedPlan {
    txnCode: string;
    doctorEmail: string;
    patientEmail: string;
    status: AppointmentStatus;
    followUpInDays?: number;
    prescriptionInstructions?: string;
    review?: {
        rating: number;
        comment: string;
    };
}

export interface ContactSeed {
    name: string;
    email: string;
    contactNumber?: string;
    subject: string;
    message: string;
    status: ContactStatus;
    adminReply?: string;
}
