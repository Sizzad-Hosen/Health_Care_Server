import {
    Admin,
    AppointmentStatus,
    BloodGroup,
    Doctor,
    Gender,
    MaritalStatus,
    Patient,
    PaymentStatus,
    Schedule,
    Specialties,
    UserRole,
    UserStatus,
} from "@prisma/client";
import bcrypt from "bcryptjs";
import { v4 as uuidv4 } from "uuid";
import prisma from "../src/shared/prisma";

const SALT_ROUNDS = 12;
const MAX_DOCTORS_PER_SPECIALTY = 3;

interface SpecialtySeed {
    title: string;
    icon: string;
    legacyTitles?: string[];
}

interface AdminSeed {
    name: string;
    email: string;
    contactNumber: string;
    profilePhoto: string;
    role?: UserRole;
    password?: string;
}

interface DoctorSeed {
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

interface PatientSeed {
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

const avatarUrl = (name: string, bg = "0284c7") =>
    `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=${bg}&color=fff&size=256`;

/**
 * 22 comprehensive, filter-ready medical specialties.
 * Legacy/duplicate titles from previous runs are consolidated cleanly so
 * every specialty filter tab has clean naming and <= 3 doctors.
 */
const SPECIALTIES_DATA: SpecialtySeed[] = [
    {
        title: "Medicine",
        icon: "https://api.iconify.design/mdi/stethoscope.svg?color=%230ea5e9",
        legacyTitles: ["medicine", "internal medicine"],
    },
    {
        title: "Cardiology",
        icon: "https://api.iconify.design/mdi/heart-pulse.svg?color=%23ef4444",
    },
    {
        title: "Neurology",
        icon: "https://api.iconify.design/mdi/brain.svg?color=%238b5cf6",
    },
    {
        title: "Gastrology",
        icon: "https://api.iconify.design/mdi/stomach.svg?color=%2310b981",
        legacyTitles: ["gastroenterology"],
    },
    {
        title: "Urology",
        icon: "https://api.iconify.design/mdi/hospital-box-outline.svg?color=%232563eb",
    },
    {
        title: "Nephrology",
        icon: "https://api.iconify.design/mdi/medication-outline.svg?color=%230284c7",
    },
    {
        title: "Orthopedics",
        icon: "https://api.iconify.design/mdi/bone.svg?color=%23f59e0b",
    },
    {
        title: "Pediatrics",
        icon: "https://api.iconify.design/mdi/baby-face-outline.svg?color=%23ec4899",
    },
    {
        title: "Dermatology",
        icon: "https://api.iconify.design/mdi/hand-heart-outline.svg?color=%23f97316",
    },
    {
        title: "Gynecology & Obstetrics",
        icon: "https://api.iconify.design/mdi/human-pregnant.svg?color=%23d946ef",
    },
    {
        title: "Pulmonology",
        icon: "https://api.iconify.design/mdi/lungs.svg?color=%233b82f6",
    },
    {
        title: "Endocrinology",
        icon: "https://api.iconify.design/mdi/water-plus-outline.svg?color=%23eab308",
    },
    {
        title: "Psychiatry",
        icon: "https://api.iconify.design/mdi/head-heart-outline.svg?color=%236366f1",
        legacyTitles: ["psychiatry & mental health"],
    },
    {
        title: "Ophthalmology",
        icon: "https://api.iconify.design/mdi/eye-outline.svg?color=%2314b8a6",
    },
    {
        title: "ENT (Otolaryngology)",
        icon: "https://api.iconify.design/mdi/ear-hearing.svg?color=%2306b6d4",
    },
    {
        title: "Oncology",
        icon: "https://api.iconify.design/mdi/ribbon.svg?color=%23e11d48",
    },
    {
        title: "Dentistry",
        icon: "https://api.iconify.design/mdi/tooth-outline.svg?color=%2322c55e",
        legacyTitles: ["dentistry & maxillofacial"],
    },
    {
        title: "Physiotherapy",
        icon: "https://api.iconify.design/mdi/human-handsup.svg?color=%2316a34a",
        legacyTitles: ["physiotherapy & rehabilitation", "phioastis"],
    },
    {
        title: "General Surgery",
        icon: "https://api.iconify.design/mdi/medical-bag.svg?color=%23dc2626",
    },
    {
        title: "Hematology",
        icon: "https://api.iconify.design/mdi/water.svg?color=%23be123c",
    },
    {
        title: "Rheumatology",
        icon: "https://api.iconify.design/mdi/human-male-board.svg?color=%23d97706",
    },
    {
        title: "Hepatology",
        icon: "https://api.iconify.design/mdi/shield-plus-outline.svg?color=%23059669",
    },
];

const ADMINS_DATA: AdminSeed[] = [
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

/**
 * 38 Multi-Specialty & Specialist Doctors carefully balanced so EVERY ONE of the
 * 22 specialties has AT MOST 3 doctors (3 doctors per specialty across all 22 specialties).
 */
const DOCTORS_DATA: DoctorSeed[] = [
    // D01: Cardiology (1/3), Medicine (1/3)
    {
        name: "Dr. Arifur Rahman",
        email: "dr.arif.rahman@healthcare.com",
        contactNumber: "+8801712100001",
        address: "House 14, Road 7, Dhanmondi, Dhaka",
        registrationNumber: "BMDC-A-51001",
        experience: 18,
        gender: Gender.MALE,
        appointmentFee: 1500,
        qualification: "MBBS, FCPS (Medicine), MD (Cardiology), FACC",
        currentWorkingPlace: "National Institute of Cardiovascular Diseases",
        designation: "Professor & Senior Consultant, Medicine & Cardiology",
        specialties: ["Cardiology", "Medicine"],
    },
    // D02: Cardiology (2/3), Pulmonology (1/3)
    {
        name: "Dr. Tahmina Akter",
        email: "dr.tahmina.akter@healthcare.com",
        contactNumber: "+8801712100002",
        address: "Plot 22, Block C, Banani, Dhaka",
        registrationNumber: "BMDC-A-51002",
        experience: 12,
        gender: Gender.FEMALE,
        appointmentFee: 1200,
        qualification: "MBBS, MD (Cardiology), MRCP (UK)",
        currentWorkingPlace: "Evercare Hospital Dhaka",
        designation: "Associate Consultant, Cardiopulmonary Medicine",
        specialties: ["Cardiology", "Pulmonology"],
    },
    // D03: Cardiology (3/3), Endocrinology (1/3)
    {
        name: "Dr. Tanvir Hossain",
        email: "dr.tanvir.hossain@healthcare.com",
        contactNumber: "+8801712100025",
        address: "Road 27, Dhanmondi, Dhaka",
        registrationNumber: "BMDC-A-51025",
        experience: 14,
        gender: Gender.MALE,
        appointmentFee: 1300,
        qualification: "MBBS, MD (Cardiology), DEM (BIRDEM)",
        currentWorkingPlace: "Ibrahim Cardiac Hospital & Research Institute",
        designation: "Senior Consultant, Preventive Cardiology & Metabolic Care",
        specialties: ["Cardiology", "Endocrinology"],
    },
    // D04: Neurology (1/3), Medicine (2/3)
    {
        name: "Dr. Mahmudul Hasan",
        email: "dr.mahmudul.hasan@healthcare.com",
        contactNumber: "+8801712100003",
        address: "Sector 7, Uttara, Dhaka",
        registrationNumber: "BMDC-A-51003",
        experience: 16,
        gender: Gender.MALE,
        appointmentFee: 1400,
        qualification: "MBBS, FCPS (Medicine), MD (Neurology)",
        currentWorkingPlace: "National Institute of Neurosciences & Hospital",
        designation: "Professor of Clinical Neurology & Medicine",
        specialties: ["Neurology", "Medicine"],
    },
    // D05: Neurology (2/3), Psychiatry (1/3)
    {
        name: "Dr. Farzana Yasmin",
        email: "dr.farzana.yasmin@healthcare.com",
        contactNumber: "+8801712100004",
        address: "Gulshan Avenue, Gulshan-2, Dhaka",
        registrationNumber: "BMDC-A-51004",
        experience: 10,
        gender: Gender.FEMALE,
        appointmentFee: 1100,
        qualification: "MBBS, MD (Neurology), Fellowship in Neuropsychiatry",
        currentWorkingPlace: "Square Hospitals Ltd.",
        designation: "Consultant Neurologist & Neuropsychiatrist",
        specialties: ["Neurology", "Psychiatry"],
    },
    // D06: Neurology (3/3), Physiotherapy (1/3)
    {
        name: "Dr. Rashedul Alam",
        email: "dr.rashedul.alam@healthcare.com",
        contactNumber: "+8801712100026",
        address: "Agargaon Neuro Road, Dhaka",
        registrationNumber: "BMDC-A-51026",
        experience: 13,
        gender: Gender.MALE,
        appointmentFee: 1200,
        qualification: "MBBS, MD (Neurology), Fellowship in Stroke Rehabilitation",
        currentWorkingPlace: "National Institute of Neurosciences & Hospital",
        designation: "Associate Professor, Stroke & Neuro-Rehabilitation",
        specialties: ["Neurology", "Physiotherapy"],
    },
    // D07: Gastrology (1/3), Hepatology (1/3)
    {
        name: "Dr. Mizanur Khan",
        email: "dr.mizanur.khan@healthcare.com",
        contactNumber: "+8801712100017",
        address: "Dhanmondi Road 9/A, Dhaka",
        registrationNumber: "BMDC-A-51017",
        experience: 17,
        gender: Gender.MALE,
        appointmentFee: 1300,
        qualification: "MBBS, FCPS (Medicine), MD (Gastrology & Hepatology)",
        currentWorkingPlace: "Sheikh Russel National Gastroliver Institute",
        designation: "Senior Consultant, Gastrology & Hepatology",
        specialties: ["Gastrology", "Hepatology"],
    },
    // D08: Gastrology (2/3), Medicine (3/3)
    {
        name: "Dr. Nazmul Huda",
        email: "dr.nazmul.huda@healthcare.com",
        contactNumber: "+8801712100027",
        address: "Green Road, Panthapath, Dhaka",
        registrationNumber: "BMDC-A-51027",
        experience: 15,
        gender: Gender.MALE,
        appointmentFee: 1200,
        qualification: "MBBS, FCPS (Medicine), MD (Gastroenterology)",
        currentWorkingPlace: "BRB Hospitals Limited",
        designation: "Consultant Physician & Interventional Gastrologist",
        specialties: ["Gastrology", "Medicine"],
    },
    // D09: Gastrology (3/3), Hepatology (2/3)
    {
        name: "Dr. Sharmin Sultana",
        email: "dr.sharmin.sultana@healthcare.com",
        contactNumber: "+8801712100028",
        address: "Mohakhali Wireless Gate, Dhaka",
        registrationNumber: "BMDC-A-51028",
        experience: 11,
        gender: Gender.FEMALE,
        appointmentFee: 1150,
        qualification: "MBBS, MD (Hepatology), MACG (USA)",
        currentWorkingPlace: "Bangabandhu Sheikh Mujib Medical University (BSMMU)",
        designation: "Associate Consultant, Clinical Gastrology & Liver Care",
        specialties: ["Gastrology", "Hepatology"],
    },
    // D10: Urology (1/3), Nephrology (1/3)
    {
        name: "Dr. Zakirul Bari",
        email: "dr.zakirul.bari@healthcare.com",
        contactNumber: "+8801712100021",
        address: "Kalyanpur Main Road, Dhaka",
        registrationNumber: "BMDC-A-51021",
        experience: 15,
        gender: Gender.MALE,
        appointmentFee: 1250,
        qualification: "MBBS, MS (Urology), FRCS (Glasgow)",
        currentWorkingPlace: "Ibn Sina Specialized Hospital",
        designation: "Senior Consultant Urologist & Renal Transplant Surgeon",
        specialties: ["Urology", "Nephrology"],
    },
    // D11: Urology (2/3), General Surgery (1/3)
    {
        name: "Dr. Mahbubur Rahman",
        email: "dr.mahbubur.rahman@healthcare.com",
        contactNumber: "+8801712100029",
        address: "Uttara Sector 4, Dhaka",
        registrationNumber: "BMDC-A-51029",
        experience: 16,
        gender: Gender.MALE,
        appointmentFee: 1300,
        qualification: "MBBS, FCPS (Surgery), MS (Urology)",
        currentWorkingPlace: "United Hospital Limited",
        designation: "Senior Consultant, Laparoscopic Surgery & Endourology",
        specialties: ["Urology", "General Surgery"],
    },
    // D12: Urology (3/3), Nephrology (2/3)
    {
        name: "Dr. Saiful Islam",
        email: "dr.saiful.islam@healthcare.com",
        contactNumber: "+8801712100030",
        address: "Shyamoli Mirpur Road, Dhaka",
        registrationNumber: "BMDC-A-51030",
        experience: 12,
        gender: Gender.MALE,
        appointmentFee: 1100,
        qualification: "MBBS, MS (Urology), Fellowship in Stone & Laser Urology",
        currentWorkingPlace: "National Institute of Kidney Diseases & Urology",
        designation: "Associate Professor of Urology & Renal Care",
        specialties: ["Urology", "Nephrology"],
    },
    // D13: Nephrology (3/3), Endocrinology (2/3)
    {
        name: "Dr. Selina Parvin",
        email: "dr.selina.parvin@healthcare.com",
        contactNumber: "+8801712100020",
        address: "Sher-e-Bangla Nagar, Agargaon, Dhaka",
        registrationNumber: "BMDC-A-51020",
        experience: 14,
        gender: Gender.FEMALE,
        appointmentFee: 1200,
        qualification: "MBBS, MD (Nephrology), FASN",
        currentWorkingPlace: "National Institute of Kidney Diseases & Urology",
        designation: "Associate Professor, Diabetic Nephrology & Dialysis Care",
        specialties: ["Nephrology", "Endocrinology"],
    },
    // D14: Endocrinology (3/3), Hepatology (3/3)
    {
        name: "Dr. Feroz Mahmud",
        email: "dr.feroz.mahmud@healthcare.com",
        contactNumber: "+8801712100019",
        address: "Shahbagh Ibrahim Road, Dhaka",
        registrationNumber: "BMDC-A-51019",
        experience: 16,
        gender: Gender.MALE,
        appointmentFee: 1250,
        qualification: "MBBS, DEM, MD (Endocrinology & Metabolism)",
        currentWorkingPlace: "BIRDEM General Hospital",
        designation: "Senior Consultant, Endocrinology, Diabetes & Fatty Liver",
        specialties: ["Endocrinology", "Hepatology"],
    },
    // D15: Orthopedics (1/3), Physiotherapy (2/3)
    {
        name: "Dr. Kamrul Ahsan",
        email: "dr.kamrul.ahsan@healthcare.com",
        contactNumber: "+8801712100005",
        address: "Panthapath, Green Road, Dhaka",
        registrationNumber: "BMDC-A-51005",
        experience: 20,
        gender: Gender.MALE,
        appointmentFee: 1300,
        qualification: "MBBS, MS (Orthopedic Surgery), FACS",
        currentWorkingPlace: "NITOR (Pongu Hospital), Dhaka",
        designation: "Senior Orthopedic, Spine & Rehab Surgeon",
        specialties: ["Orthopedics", "Physiotherapy"],
    },
    // D16: Orthopedics (2/3), Rheumatology (1/3)
    {
        name: "Dr. Rezaul Karim",
        email: "dr.rezaul.karim@healthcare.com",
        contactNumber: "+8801712100006",
        address: "Mirpur DOHS, Avenue 3, Dhaka",
        registrationNumber: "BMDC-A-51006",
        experience: 9,
        gender: Gender.MALE,
        appointmentFee: 900,
        qualification: "MBBS, D-Ortho, FCPS (Orthopedics), Fellowship in Arthritis",
        currentWorkingPlace: "United Hospital Limited",
        designation: "Consultant, Joint Replacement & Rheumatology Care",
        specialties: ["Orthopedics", "Rheumatology"],
    },
    // D17: Physiotherapy (3/3), Orthopedics (3/3)
    {
        name: "Dr. Maliha Tabassum",
        email: "dr.maliha.tabassum@healthcare.com",
        contactNumber: "+8801712100024",
        address: "Savar CRP Road, Dhaka",
        registrationNumber: "BMDC-A-51024",
        experience: 7,
        gender: Gender.FEMALE,
        appointmentFee: 750,
        qualification: "BPT, MPT (Musculoskeletal & Orthopedic Rehabilitation)",
        currentWorkingPlace: "Centre for the Rehabilitation of the Paralysed (CRP)",
        designation: "Senior Clinical Physiotherapist & Orthopedic Rehab Specialist",
        specialties: ["Physiotherapy", "Orthopedics"],
    },
    // D18: Pediatrics (1/3), Hematology (1/3)
    {
        name: "Dr. Shabnam Mustari",
        email: "dr.shabnam.mustari@healthcare.com",
        contactNumber: "+8801712100007",
        address: "Lalmatia Block B, Dhaka",
        registrationNumber: "BMDC-A-51007",
        experience: 14,
        gender: Gender.FEMALE,
        appointmentFee: 1000,
        qualification: "MBBS, DCH, FCPS (Pediatrics), Fellowship in Pediatric Hematology",
        currentWorkingPlace: "Bangladesh Shishu Hospital & Institute",
        designation: "Associate Professor, Pediatrics & Pediatric Hematology",
        specialties: ["Pediatrics", "Hematology"],
    },
    // D19: Pediatrics (2/3), Pulmonology (2/3)
    {
        name: "Dr. Imran Chowdhury",
        email: "dr.imran.chowdhury@healthcare.com",
        contactNumber: "+8801712100008",
        address: "Chawkbazar Medical Road, Chattogram",
        registrationNumber: "BMDC-A-51008",
        experience: 11,
        gender: Gender.MALE,
        appointmentFee: 950,
        qualification: "MBBS, MD (Pediatrics), Fellowship in Pediatric Pulmonology",
        currentWorkingPlace: "Imperial Hospital Chattogram",
        designation: "Consultant Pediatrician & Respiratory Specialist",
        specialties: ["Pediatrics", "Pulmonology"],
    },
    // D20: Pediatrics (3/3), Dermatology (1/3)
    {
        name: "Dr. Afsana Mimi",
        email: "dr.afsana.mimi@healthcare.com",
        contactNumber: "+8801712100031",
        address: "Eskaton Garden Road, Dhaka",
        registrationNumber: "BMDC-A-51031",
        experience: 10,
        gender: Gender.FEMALE,
        appointmentFee: 950,
        qualification: "MBBS, MD (Pediatrics), Diploma in Pediatric Dermatology (UK)",
        currentWorkingPlace: "Ad-din Women's Medical College Hospital",
        designation: "Consultant, Child Health & Pediatric Dermatology",
        specialties: ["Pediatrics", "Dermatology"],
    },
    // D21: Dermatology (2/3), Rheumatology (2/3)
    {
        name: "Dr. Nadia Sultana",
        email: "dr.nadia.sultana@healthcare.com",
        contactNumber: "+8801712100009",
        address: "Baridhara Diplomatic Zone, Dhaka",
        registrationNumber: "BMDC-A-51009",
        experience: 13,
        gender: Gender.FEMALE,
        appointmentFee: 1100,
        qualification: "MBBS, DDV, FCPS (Dermatology), Autoimmune Skin & Lupus Fellow",
        currentWorkingPlace: "Labaid Specialized Hospital",
        designation: "Senior Consultant, Dermatology & Autoimmune Rheumatology",
        specialties: ["Dermatology", "Rheumatology"],
    },
    // D22: Dermatology (3/3) [+ fallback General Surgery if needed on empty DB]
    {
        name: "Dr. Ashraful Alam",
        email: "dr.ashraful.alam@healthcare.com",
        contactNumber: "+8801712100010",
        address: "Shyamoli Ring Road, Dhaka",
        registrationNumber: "BMDC-A-51010",
        experience: 8,
        gender: Gender.MALE,
        appointmentFee: 800,
        qualification: "MBBS, MD (Dermatology), MSc Dermatosurgery (London)",
        currentWorkingPlace: "Popular Diagnostic Centre, Dhanmondi",
        designation: "Consultant Dermatologist & Laser Dermatosurgeon",
        specialties: ["Dermatology"],
        fallbackSpecialties: ["General Surgery"],
    },
    // D23: Gynecology & Obstetrics (1/3)
    {
        name: "Dr. Dilruba Begum",
        email: "dr.dilruba.begum@healthcare.com",
        contactNumber: "+8801712100011",
        address: "Bailey Road, Ramna, Dhaka",
        registrationNumber: "BMDC-A-51011",
        experience: 22,
        gender: Gender.FEMALE,
        appointmentFee: 1500,
        qualification: "MBBS, FCPS (Obs & Gynae), FRCOG (UK)",
        currentWorkingPlace: "Bangabandhu Sheikh Mujib Medical University (BSMMU)",
        designation: "Professor, Gynecology & High-Risk Obstetrics",
        specialties: ["Gynecology & Obstetrics"],
    },
    // D24: Gynecology & Obstetrics (2/3)
    {
        name: "Dr. Samira Tasnim",
        email: "dr.samira.tasnim@healthcare.com",
        contactNumber: "+8801712100012",
        address: "Bashundhara R/A, Block D, Dhaka",
        registrationNumber: "BMDC-A-51012",
        experience: 9,
        gender: Gender.FEMALE,
        appointmentFee: 1000,
        qualification: "MBBS, MCPS, MS (Obs & Gynae)",
        currentWorkingPlace: "Evercare Hospital Dhaka",
        designation: "Specialist, Reproductive Medicine & Laparoscopic Gynae",
        specialties: ["Gynecology & Obstetrics"],
    },
    // D25: Gynecology & Obstetrics (3/3), Oncology (1/3)
    {
        name: "Dr. Fatema Tuz Zohora",
        email: "dr.fatema.zohora@healthcare.com",
        contactNumber: "+8801712100032",
        address: "Gulshan-1 South Avenue, Dhaka",
        registrationNumber: "BMDC-A-51032",
        experience: 15,
        gender: Gender.FEMALE,
        appointmentFee: 1400,
        qualification: "MBBS, FCPS (Obs & Gynae), Fellowship in Gynecologic Oncology",
        currentWorkingPlace: "National Institute of Cancer Research & Hospital",
        designation: "Associate Professor, Gynecologic Oncology",
        specialties: ["Gynecology & Obstetrics", "Oncology"],
    },
    // D26: Pulmonology (3/3)
    {
        name: "Dr. Humayra Kabir",
        email: "dr.humayra.kabir@healthcare.com",
        contactNumber: "+8801712100018",
        address: "Mohakhali Chest Hospital Road, Dhaka",
        registrationNumber: "BMDC-A-51018",
        experience: 12,
        gender: Gender.FEMALE,
        appointmentFee: 1100,
        qualification: "MBBS, DTCD, MD (Pulmonology & Critical Care)",
        currentWorkingPlace: "NIDCH (Mohakhali Chest Disease Hospital)",
        designation: "Consultant Pulmonologist & Respiratory Specialist",
        specialties: ["Pulmonology"],
    },
    // D27: Psychiatry (2/3)
    {
        name: "Dr. Rubaiya Naznin",
        email: "dr.rubaiya.naznin@healthcare.com",
        contactNumber: "+8801712100014",
        address: "Mohakhali DOHS, Dhaka",
        registrationNumber: "BMDC-A-51014",
        experience: 11,
        gender: Gender.FEMALE,
        appointmentFee: 1200,
        qualification: "MBBS, FCPS (Psychiatry), MPhil (Mental Health)",
        currentWorkingPlace: "National Institute of Mental Health (NIMH)",
        designation: "Associate Professor & Consultant Psychiatrist",
        specialties: ["Psychiatry"],
    },
    // D28: Psychiatry (3/3)
    {
        name: "Dr. Arman Malik",
        email: "dr.arman.malik@healthcare.com",
        contactNumber: "+8801712100033",
        address: "Banani Road 18, Dhaka",
        registrationNumber: "BMDC-A-51033",
        experience: 9,
        gender: Gender.MALE,
        appointmentFee: 1050,
        qualification: "MBBS, MD (Psychiatry), CBT & Addiction Medicine Fellow",
        currentWorkingPlace: "Bangabandhu Sheikh Mujib Medical University (BSMMU)",
        designation: "Consultant Psychiatrist & Behavioral Therapist",
        specialties: ["Psychiatry"],
    },
    // D29: Ophthalmology (1/3)
    {
        name: "Dr. Anisur Sen",
        email: "dr.anisur.sen@healthcare.com",
        contactNumber: "+8801712100015",
        address: "Farmgate Kazi Nazrul Avenue, Dhaka",
        registrationNumber: "BMDC-A-51015",
        experience: 15,
        gender: Gender.MALE,
        appointmentFee: 1000,
        qualification: "MBBS, DO, FCPS (Ophthalmology), Fellowship in Vitreo-Retina",
        currentWorkingPlace: "Ispahani Islamia Eye Institute & Hospital",
        designation: "Senior Consultant Ophthalmologist & Phaco Surgeon",
        specialties: ["Ophthalmology"],
    },
    // D30: Ophthalmology (2/3)
    {
        name: "Dr. Taslima Nasrin",
        email: "dr.taslima.nasrin@healthcare.com",
        contactNumber: "+8801712100034",
        address: "Agargaon Eye Hospital Road, Dhaka",
        registrationNumber: "BMDC-A-51034",
        experience: 11,
        gender: Gender.FEMALE,
        appointmentFee: 950,
        qualification: "MBBS, MS (Ophthalmology), Glaucoma & Cornea Specialist",
        currentWorkingPlace: "National Institute of Ophthalmology & Hospital",
        designation: "Associate Consultant, Cornea & Glaucoma Care",
        specialties: ["Ophthalmology"],
    },
    // D31: Ophthalmology (3/3), ENT (Otolaryngology) (1/3)
    {
        name: "Dr. Golam Mostafa",
        email: "dr.golam.mostafa@healthcare.com",
        contactNumber: "+8801712100035",
        address: "Malibagh Chowdhurypara, Dhaka",
        registrationNumber: "BMDC-A-51035",
        experience: 14,
        gender: Gender.MALE,
        appointmentFee: 1050,
        qualification: "MBBS, DO, DLO, FCPS (Oculoplasty & Lacrimal ENT Surgery)",
        currentWorkingPlace: "Bangladesh Eye & ENT Specialized Hospital",
        designation: "Senior Consultant, Oculoplasty & Nasolacrimal Surgery",
        specialties: ["Ophthalmology", "ENT (Otolaryngology)"],
    },
    // D32: ENT (Otolaryngology) (2/3)
    {
        name: "Dr. Tariqul Islam",
        email: "dr.tariqul.islam@healthcare.com",
        contactNumber: "+8801712100016",
        address: "Tejgaon Industrial Link Road, Dhaka",
        registrationNumber: "BMDC-A-51016",
        experience: 13,
        gender: Gender.MALE,
        appointmentFee: 950,
        qualification: "MBBS, DLO, MS (Otolaryngology - ENT)",
        currentWorkingPlace: "National Institute of ENT, Tejgaon",
        designation: "Associate Professor, ENT & Head-Neck Surgery",
        specialties: ["ENT (Otolaryngology)"],
    },
    // D33: ENT (Otolaryngology) (3/3), Dentistry (1/3)
    {
        name: "Dr. Monowar Hossain",
        email: "dr.monowar.hossain@healthcare.com",
        contactNumber: "+8801712100036",
        address: "Mirpur-14 Dental College Road, Dhaka",
        registrationNumber: "BMDC-A-51036",
        experience: 12,
        gender: Gender.MALE,
        appointmentFee: 950,
        qualification: "MBBS, BDS, MS (Maxillofacial & Head-Neck ENT Surgery)",
        currentWorkingPlace: "Shaheed Suhrawardy Medical College Hospital",
        designation: "Consultant, Oral, Maxillofacial & ENT Surgery",
        specialties: ["ENT (Otolaryngology)", "Dentistry"],
    },
    // D34: Dentistry (2/3)
    {
        name: "Dr. Sajjad Noman",
        email: "dr.sajjad.noman@healthcare.com",
        contactNumber: "+8801712100023",
        address: "Niketan, Gulshan-1, Dhaka",
        registrationNumber: "BMDC-A-51023",
        experience: 10,
        gender: Gender.MALE,
        appointmentFee: 850,
        qualification: "BDS, FCPS (Oral & Maxillofacial Surgery)",
        currentWorkingPlace: "Dhaka Dental College & Hospital",
        designation: "Consultant Dental & Maxillofacial Surgeon",
        specialties: ["Dentistry"],
    },
    // D35: Dentistry (3/3)
    {
        name: "Dr. Sabrina Yasmin",
        email: "dr.sabrina.yasmin@healthcare.com",
        contactNumber: "+8801712100037",
        address: "Uttara Sector 13, Dhaka",
        registrationNumber: "BMDC-A-51037",
        experience: 8,
        gender: Gender.FEMALE,
        appointmentFee: 800,
        qualification: "BDS, MPH, MS (Conservative Dentistry & Endodontics)",
        currentWorkingPlace: "Pioneer Dental College & Specialized Dental Care",
        designation: "Specialist, Endodontics & Cosmetic Dentistry",
        specialties: ["Dentistry"],
    },
    // D36: Oncology (2/3), Hematology (2/3)
    {
        name: "Dr. Munira Ferdous",
        email: "dr.munira.ferdous@healthcare.com",
        contactNumber: "+8801712100022",
        address: "Uttara Sector 11, Dhaka",
        registrationNumber: "BMDC-A-51022",
        experience: 17,
        gender: Gender.FEMALE,
        appointmentFee: 1600,
        qualification: "MBBS, FCPS (Radiotherapy), MD (Medical Oncology & Hemato-Oncology)",
        currentWorkingPlace: "Ahsania Mission Cancer & General Hospital",
        designation: "Chief Consultant, Medical Oncology & Hemato-Oncology",
        specialties: ["Oncology", "Hematology"],
    },
    // D37: Oncology (3/3), Hematology (3/3)
    {
        name: "Dr. Shafiqul Haque",
        email: "dr.shafiqul.haque@healthcare.com",
        contactNumber: "+8801712100013",
        address: "Shahbagh Medical Enclave, Dhaka",
        registrationNumber: "BMDC-A-51013",
        experience: 19,
        gender: Gender.MALE,
        appointmentFee: 1400,
        qualification: "MBBS, FCPS (Hematology), MD (Clinical Oncology), FACP",
        currentWorkingPlace: "Dhaka Medical College Hospital",
        designation: "Professor of Hematology & Hemato-Oncology",
        specialties: ["Oncology", "Hematology"],
    },
    // D38: General Surgery (2/3) [+ fallback Rheumatology if needed on empty DB]
    {
        name: "Dr. Khalid Mahmud",
        email: "dr.khalid.mahmud@healthcare.com",
        contactNumber: "+8801712100038",
        address: "Dhanmondi Satmasjid Road, Dhaka",
        registrationNumber: "BMDC-A-51038",
        experience: 16,
        gender: Gender.MALE,
        appointmentFee: 1250,
        qualification: "MBBS, FCPS (General Surgery), FRCS (Edinburgh)",
        currentWorkingPlace: "Square Hospitals Ltd.",
        designation: "Senior Consultant, General & Hepatobiliary Laparoscopic Surgery",
        specialties: ["General Surgery"],
        fallbackSpecialties: ["Rheumatology"],
    },
];

const PATIENTS_DATA: PatientSeed[] = [
    {
        name: "Rakibul Hasan",
        email: "rakibul.hasan@patient.com",
        contactNumber: "+8801813200001",
        address: "House 8, Road 4, Mohammadpur, Dhaka",
        gender: Gender.MALE,
        dateOfBirth: "1986-04-14",
        bloodGroup: BloodGroup.O_POSITIVE,
        height: "174 cm",
        weight: "78 kg",
        hasAllergies: true,
        hasDiabetes: false,
        smokingStatus: false,
        maritalStatus: MaritalStatus.MARRIED,
        dietaryPreferences: "Low-sodium balanced diet",
        immunizationStatus: "Up to date (COVID-19, Hepatitis B, Influenza)",
        mentalHealthHistory: "No chronic psychiatric condition",
        hasPastSurgeries: false,
        reports: [
            { reportName: "12-Lead Resting ECG & Echocardiogram", reportLink: "https://example.com/reports/rakibul-ecg-2026.pdf" },
            { reportName: "Fasting Lipid Profile Panel", reportLink: "https://example.com/reports/rakibul-lipid-2026.pdf" },
        ],
    },
    {
        name: "Ayesha Siddiqua",
        email: "ayesha.siddiqua@patient.com",
        contactNumber: "+8801813200002",
        address: "Flat 4B, Road 11, Banani, Dhaka",
        gender: Gender.FEMALE,
        dateOfBirth: "1994-09-22",
        bloodGroup: BloodGroup.A_POSITIVE,
        height: "162 cm",
        weight: "59 kg",
        hasAllergies: false,
        hasDiabetes: false,
        smokingStatus: false,
        maritalStatus: MaritalStatus.MARRIED,
        dietaryPreferences: "High-iron prenatal balanced diet",
        immunizationStatus: "Up to date including TT booster",
        mentalHealthHistory: "Mild episodic migraine",
        hasPastSurgeries: false,
        reports: [
            { reportName: "MRI Brain Non-Contrast Screening", reportLink: "https://example.com/reports/ayesha-mri-2026.pdf" },
            { reportName: "Complete Blood Count (CBC) & Ferritin", reportLink: "https://example.com/reports/ayesha-cbc-2026.pdf" },
        ],
    },
    {
        name: "Mehediuzzaman Tonmoy",
        email: "mehedi.tonmoy@patient.com",
        contactNumber: "+8801813200003",
        address: "Sector 10, Road 12, Uttara, Dhaka",
        gender: Gender.MALE,
        dateOfBirth: "1991-01-30",
        bloodGroup: BloodGroup.B_POSITIVE,
        height: "179 cm",
        weight: "83 kg",
        hasAllergies: false,
        hasDiabetes: false,
        smokingStatus: false,
        maritalStatus: MaritalStatus.UNMARRIED,
        dietaryPreferences: "High-protein athletic diet",
        immunizationStatus: "Fully immunized",
        mentalHealthHistory: "None",
        hasPastSurgeries: true,
        reports: [
            { reportName: "Lumbar Spine X-Ray & MRI L4-L5", reportLink: "https://example.com/reports/mehedi-lumbar-mri.pdf" },
        ],
    },
    {
        name: "Sumaiya Rahman",
        email: "sumaiya.rahman@patient.com",
        contactNumber: "+8801813200004",
        address: "Shantinagar Bazar Road, Dhaka",
        gender: Gender.FEMALE,
        dateOfBirth: "2018-06-11",
        bloodGroup: BloodGroup.AB_POSITIVE,
        height: "126 cm",
        weight: "25 kg",
        hasAllergies: true,
        hasDiabetes: false,
        smokingStatus: false,
        maritalStatus: MaritalStatus.UNMARRIED,
        dietaryPreferences: "Dairy-moderated pediatric diet",
        immunizationStatus: "EPI schedule completed",
        mentalHealthHistory: "Normal developmental milestones",
        hasPastSurgeries: false,
        reports: [
            { reportName: "Pediatric Chest X-Ray & IgE Allergy Panel", reportLink: "https://example.com/reports/sumaiya-allergy.pdf" },
        ],
    },
    {
        name: "Nayeemul Karim",
        email: "nayeem.karim@patient.com",
        contactNumber: "+8801813200005",
        address: "Mirpur-10, Senpara Parbata, Dhaka",
        gender: Gender.MALE,
        dateOfBirth: "1997-11-05",
        bloodGroup: BloodGroup.A_NEGATIVE,
        height: "170 cm",
        weight: "68 kg",
        hasAllergies: true,
        hasDiabetes: false,
        smokingStatus: false,
        maritalStatus: MaritalStatus.UNMARRIED,
        dietaryPreferences: "Avoids shellfish and artificial preservatives",
        immunizationStatus: "Fully immunized",
        mentalHealthHistory: "None",
        hasPastSurgeries: false,
        reports: [
            { reportName: "Skin Patch Allergy & Serum IgE Test", reportLink: "https://example.com/reports/nayeem-derma.pdf" },
        ],
    },
    {
        name: "Tasnim Jahan",
        email: "tasnim.jahan@patient.com",
        contactNumber: "+8801813200006",
        address: "Bashundhara Block F, Dhaka",
        gender: Gender.FEMALE,
        dateOfBirth: "1992-03-19",
        bloodGroup: BloodGroup.O_NEGATIVE,
        height: "160 cm",
        weight: "63 kg",
        hasAllergies: false,
        hasDiabetes: false,
        smokingStatus: false,
        maritalStatus: MaritalStatus.MARRIED,
        dietaryPreferences: "Folic acid & calcium enriched diet",
        immunizationStatus: "Up to date",
        mentalHealthHistory: "None",
        hasPastSurgeries: false,
        reports: [
            { reportName: "Pelvic Ultrasound & Trimester Anomaly Scan", reportLink: "https://example.com/reports/tasnim-usg.pdf" },
        ],
    },
    {
        name: "Fazle Rabbi",
        email: "fazle.rabbi@patient.com",
        contactNumber: "+8801813200007",
        address: "Khilgaon Taltola, Dhaka",
        gender: Gender.MALE,
        dateOfBirth: "1978-08-25",
        bloodGroup: BloodGroup.B_NEGATIVE,
        height: "168 cm",
        weight: "74 kg",
        hasAllergies: false,
        hasDiabetes: true,
        smokingStatus: true,
        maritalStatus: MaritalStatus.MARRIED,
        dietaryPreferences: "Diabetic low-glycemic diet",
        immunizationStatus: "Up to date",
        mentalHealthHistory: "None",
        hasPastSurgeries: false,
        reports: [
            { reportName: "HbA1c, Fasting Blood Glucose & Renal Panel", reportLink: "https://example.com/reports/fazle-hba1c.pdf" },
            { reportName: "Liver Function Test (LFT)", reportLink: "https://example.com/reports/fazle-lft.pdf" },
        ],
    },
    {
        name: "Zarin Tasnim",
        email: "zarin.tasnim@patient.com",
        contactNumber: "+8801813200008",
        address: "Wari Rankin Street, Dhaka",
        gender: Gender.FEMALE,
        dateOfBirth: "1999-12-08",
        bloodGroup: BloodGroup.A_POSITIVE,
        height: "158 cm",
        weight: "53 kg",
        hasAllergies: false,
        hasDiabetes: false,
        smokingStatus: false,
        maritalStatus: MaritalStatus.UNMARRIED,
        dietaryPreferences: "Caffeine-free balanced diet",
        immunizationStatus: "Up to date",
        mentalHealthHistory: "Generalized anxiety & sleep disturbance",
        hasPastSurgeries: false,
        reports: [
            { reportName: "Thyroid Profile (TSH, FT3, FT4) & Vitamin D", reportLink: "https://example.com/reports/zarin-thyroid.pdf" },
        ],
    },
    {
        name: "Habibur Rahman",
        email: "habibur.rahman@patient.com",
        contactNumber: "+8801813200009",
        address: "Zindabazar, Sylhet",
        gender: Gender.MALE,
        dateOfBirth: "1969-05-17",
        bloodGroup: BloodGroup.O_POSITIVE,
        height: "171 cm",
        weight: "72 kg",
        hasAllergies: false,
        hasDiabetes: true,
        smokingStatus: false,
        maritalStatus: MaritalStatus.MARRIED,
        dietaryPreferences: "Diabetic & eye-health antioxidant diet",
        immunizationStatus: "Up to date",
        mentalHealthHistory: "None",
        hasPastSurgeries: true,
        reports: [
            { reportName: "Optical Coherence Tomography (OCT) & Fundoscopy", reportLink: "https://example.com/reports/habibur-oct.pdf" },
        ],
    },
    {
        name: "Lamia Hossain",
        email: "lamia.hossain@patient.com",
        contactNumber: "+8801813200010",
        address: "Agrabad C/A, Chattogram",
        gender: Gender.FEMALE,
        dateOfBirth: "1995-07-03",
        bloodGroup: BloodGroup.B_POSITIVE,
        height: "164 cm",
        weight: "60 kg",
        hasAllergies: true,
        hasDiabetes: false,
        smokingStatus: false,
        maritalStatus: MaritalStatus.MARRIED,
        dietaryPreferences: "Warm fluids, avoids cold triggers",
        immunizationStatus: "Up to date",
        mentalHealthHistory: "None",
        hasPastSurgeries: false,
        reports: [
            { reportName: "Paranasal Sinus (PNS) CT Scan & Pure Tone Audiometry", reportLink: "https://example.com/reports/lamia-pns.pdf" },
        ],
    },
    {
        name: "Sabbir Ahmed",
        email: "sabbir.ahmed@patient.com",
        contactNumber: "+8801813200011",
        address: "Bogra Sadar, Rajshahi Division",
        gender: Gender.MALE,
        dateOfBirth: "1988-10-12",
        bloodGroup: BloodGroup.AB_NEGATIVE,
        height: "175 cm",
        weight: "79 kg",
        hasAllergies: false,
        hasDiabetes: false,
        smokingStatus: false,
        maritalStatus: MaritalStatus.MARRIED,
        dietaryPreferences: "Low-spice GERD-friendly diet",
        immunizationStatus: "Hepatitis A & B vaccinated",
        mentalHealthHistory: "None",
        hasPastSurgeries: false,
        reports: [
            { reportName: "Upper GI Endoscopy & H. Pylori Antigen Report", reportLink: "https://example.com/reports/sabbir-endoscopy.pdf" },
        ],
    },
    {
        name: "Farhana Yeasmin",
        email: "farhana.yeasmin@patient.com",
        contactNumber: "+8801813200012",
        address: "Cantonment Residential Area, Cumilla",
        gender: Gender.FEMALE,
        dateOfBirth: "1983-02-27",
        bloodGroup: BloodGroup.O_POSITIVE,
        height: "159 cm",
        weight: "65 kg",
        hasAllergies: true,
        hasDiabetes: false,
        smokingStatus: false,
        maritalStatus: MaritalStatus.MARRIED,
        dietaryPreferences: "Anti-inflammatory diet",
        immunizationStatus: "Pneumococcal & Annual Flu vaccinated",
        mentalHealthHistory: "None",
        hasPastSurgeries: false,
        reports: [
            { reportName: "Pulmonary Function Test (Spirometry) & HRCT Chest", reportLink: "https://example.com/reports/farhana-spirometry.pdf" },
        ],
    },
    {
        name: "Monirul Islam",
        email: "monirul.islam@patient.com",
        contactNumber: "+8801813200013",
        address: "Sonadanga R/A, Khulna",
        gender: Gender.MALE,
        dateOfBirth: "1974-11-29",
        bloodGroup: BloodGroup.A_POSITIVE,
        height: "172 cm",
        weight: "81 kg",
        hasAllergies: false,
        hasDiabetes: true,
        smokingStatus: false,
        maritalStatus: MaritalStatus.MARRIED,
        dietaryPreferences: "Strict carbohydrate-counted diabetic meal plan",
        immunizationStatus: "Up to date",
        mentalHealthHistory: "None",
        hasPastSurgeries: false,
        reports: [
            { reportName: "HbA1c (8.1%), C-Peptide & Microalbuminuria Assay", reportLink: "https://example.com/reports/monirul-endocrine.pdf" },
        ],
    },
    {
        name: "Nasrin Sultana",
        email: "nasrin.sultana@patient.com",
        contactNumber: "+8801813200014",
        address: "Kalibari Road, Barishal",
        gender: Gender.FEMALE,
        dateOfBirth: "1971-04-02",
        bloodGroup: BloodGroup.B_POSITIVE,
        height: "157 cm",
        weight: "62 kg",
        hasAllergies: false,
        hasDiabetes: true,
        smokingStatus: false,
        maritalStatus: MaritalStatus.MARRIED,
        dietaryPreferences: "Renal low-potassium, controlled-protein diet",
        immunizationStatus: "Hepatitis B series complete",
        mentalHealthHistory: "None",
        hasPastSurgeries: false,
        reports: [
            { reportName: "Serum Creatinine, eGFR & KUB Ultrasound", reportLink: "https://example.com/reports/nasrin-renal.pdf" },
        ],
    },
    {
        name: "Ashikur Rahman",
        email: "ashikur.rahman@patient.com",
        contactNumber: "+8801813200015",
        address: "College Road, Mymensingh",
        gender: Gender.MALE,
        dateOfBirth: "1990-08-16",
        bloodGroup: BloodGroup.O_POSITIVE,
        height: "176 cm",
        weight: "75 kg",
        hasAllergies: false,
        hasDiabetes: false,
        smokingStatus: false,
        maritalStatus: MaritalStatus.MARRIED,
        dietaryPreferences: "High-hydration 3L/day low-oxalate diet",
        immunizationStatus: "Up to date",
        mentalHealthHistory: "None",
        hasPastSurgeries: false,
        reports: [
            { reportName: "Non-Contrast CT Urogram & Urine R/M/E", reportLink: "https://example.com/reports/ashikur-urogram.pdf" },
        ],
    },
    {
        name: "Tanjila Akter",
        email: "tanjila.akter@patient.com",
        contactNumber: "+8801813200016",
        address: "Badda Link Road, Gulshan, Dhaka",
        gender: Gender.FEMALE,
        dateOfBirth: "1996-01-21",
        bloodGroup: BloodGroup.A_POSITIVE,
        height: "161 cm",
        weight: "56 kg",
        hasAllergies: false,
        hasDiabetes: false,
        smokingStatus: false,
        maritalStatus: MaritalStatus.UNMARRIED,
        dietaryPreferences: "Soft diet post-molar consultation",
        immunizationStatus: "Up to date",
        mentalHealthHistory: "None",
        hasPastSurgeries: false,
        reports: [
            { reportName: "Digital Orthopantomogram (OPG Dental X-Ray)", reportLink: "https://example.com/reports/tanjila-opg.pdf" },
        ],
    },
];

interface AppointmentSeedPlan {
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

const APPOINTMENT_PLANS: AppointmentSeedPlan[] = [
    {
        txnCode: "PH-SEED-TXN-001",
        doctorEmail: "dr.arif.rahman@healthcare.com",
        patientEmail: "rakibul.hasan@patient.com",
        status: AppointmentStatus.COMPLETED,
        followUpInDays: 21,
        prescriptionInstructions: [
            "Diagnosis: Stage-1 Essential Hypertension with Mild Dyslipidemia",
            "Rx:",
            "1. Tab. Amlodipine + Olmesartan (5/20 mg) — 1+0+0 after breakfast daily (continue)",
            "2. Tab. Rosuvastatin 10 mg — 0+0+1 after dinner for 3 months",
            "3. Tab. Aspirin 75 mg (enteric-coated) — 0+1+0 after lunch daily",
            "Advice: Restrict dietary salt (<5g/day), 30 min brisk walking 5 days/week, maintain home BP log twice weekly.",
        ].join("\n"),
        review: {
            rating: 5.0,
            comment: "Dr. Arifur Rahman explained my ECG and blood pressure management plan very clearly. Highly attentive cardiologist!",
        },
    },
    {
        txnCode: "PH-SEED-TXN-002",
        doctorEmail: "dr.mahmudul.hasan@healthcare.com",
        patientEmail: "ayesha.siddiqua@patient.com",
        status: AppointmentStatus.COMPLETED,
        followUpInDays: 30,
        prescriptionInstructions: [
            "Diagnosis: Episodic Migraine without Aura",
            "Rx:",
            "1. Tab. Rizatriptan 10 mg — 1 tablet at onset of severe headache (max 2 doses/24h)",
            "2. Tab. Propranolol SR 40 mg — 0+0+1 daily for migraine prophylaxis (8 weeks)",
            "3. Tab. Naproxen 500 mg + Esomeprazole 20 mg — 1+0+1 SOS after meals for acute pain",
            "Advice: Maintain regular 7-8h sleep cycle, stay hydrated, avoid skipped meals and bright screen glare.",
        ].join("\n"),
        review: {
            rating: 4.9,
            comment: "My migraine frequency dropped dramatically within two weeks of following Dr. Mahmudul Hasan's prescription.",
        },
    },
    {
        txnCode: "PH-SEED-TXN-003",
        doctorEmail: "dr.kamrul.ahsan@healthcare.com",
        patientEmail: "mehedi.tonmoy@patient.com",
        status: AppointmentStatus.COMPLETED,
        followUpInDays: 14,
        prescriptionInstructions: [
            "Diagnosis: L4-L5 Lumbar Disc Bulge with Mild Radiculopathy",
            "Rx:",
            "1. Tab. Etoricoxib 90 mg — 0+1+0 after lunch for 7 days",
            "2. Cap. Pregabalin 75 mg — 0+0+1 at bedtime for 21 days",
            "3. Tab. Tolperisone 150 mg — 1+0+1 after meals for 10 days",
            "4. Cap. Esomeprazole 20 mg — 1+0+1 30 minutes before meals for 10 days",
            "Advice: Avoid forward bending and lifting >5 kg; start McKenzie extension physiotherapy exercises after acute pain subsides.",
        ].join("\n"),
        review: {
            rating: 4.8,
            comment: "Very thorough orthopedic evaluation of my MRI scan and practical physiotherapy guidance.",
        },
    },
    {
        txnCode: "PH-SEED-TXN-004",
        doctorEmail: "dr.shabnam.mustari@healthcare.com",
        patientEmail: "sumaiya.rahman@patient.com",
        status: AppointmentStatus.COMPLETED,
        followUpInDays: 14,
        prescriptionInstructions: [
            "Diagnosis: Pediatric Mild Persistent Allergic Rhinitis & Reactive Airway",
            "Rx:",
            "1. Chewable Tab. Montelukast 5 mg — 0+0+1 at bedtime for 30 days",
            "2. Syp. Levocetirizine (2.5 mg/5 ml) — 5 ml once nightly for 10 days",
            "3. Fluticasone Furoate Nasal Spray — 1 spray each nostril once daily in morning for 21 days",
            "4. Salbutamol MDI 100 mcg with Pediatric Spacer — 2 puffs SOS for wheeze/cough",
            "Advice: Dust-mite proof bedding, warm fluids, avoid cold drinks and plush toys in sleeping area.",
        ].join("\n"),
        review: {
            rating: 5.0,
            comment: "Dr. Shabnam was wonderfully gentle with our daughter and clearly demonstrated how to use the pediatric spacer.",
        },
    },
    {
        txnCode: "PH-SEED-TXN-005",
        doctorEmail: "dr.nadia.sultana@healthcare.com",
        patientEmail: "nayeem.karim@patient.com",
        status: AppointmentStatus.COMPLETED,
        followUpInDays: 21,
        prescriptionInstructions: [
            "Diagnosis: Subacute Atopic Eczema (Flexural Dermatitis)",
            "Rx:",
            "1. Ointment Mometasone Furoate 0.1% — apply thin layer on active lesions once nightly for 10 days",
            "2. Cream Tacrolimus 0.03% — apply twice weekly as maintenance after redness resolves",
            "3. Tab. Bilastine 20 mg — 1 tablet on empty stomach 1 hour before dinner for 14 days",
            "4. Ceramide-rich Fragrance-Free Emollient — apply liberally 3 times daily, especially within 3 min after lukewarm bath.",
        ].join("\n"),
        review: {
            rating: 4.9,
            comment: "Excellent dermatologist! My eczema flare cleared up comfortably without irritation.",
        },
    },
    {
        txnCode: "PH-SEED-TXN-006",
        doctorEmail: "dr.dilruba.begum@healthcare.com",
        patientEmail: "tasnim.jahan@patient.com",
        status: AppointmentStatus.COMPLETED,
        followUpInDays: 28,
        prescriptionInstructions: [
            "Diagnosis: Routine Second-Trimester Antenatal Care (20 Weeks Gestation, Normal Anomaly Scan)",
            "Rx:",
            "1. Cap. Carbonyl Iron + Folic Acid + Zinc — 0+1+0 1 hour after lunch daily",
            "2. Tab. Calcium Carbonate 500 mg + Vitamin D3 200 IU — 0+0+1 after dinner daily (do not take together with iron)",
            "3. Tab. Doxylamine + Pyridoxine — 0+0+1 SOS for morning nausea",
            "Advice: Balanced protein-rich meals, 8-10 glasses water/day, left-lateral sleep posture, schedule OGTT at 24 weeks.",
        ].join("\n"),
        review: {
            rating: 5.0,
            comment: "Prof. Dilruba Begum is reassuring, experienced, and answers every prenatal question patiently.",
        },
    },
    {
        txnCode: "PH-SEED-TXN-007",
        doctorEmail: "dr.shafiqul.haque@healthcare.com",
        patientEmail: "fazle.rabbi@patient.com",
        status: AppointmentStatus.COMPLETED,
        followUpInDays: 15,
        prescriptionInstructions: [
            "Diagnosis: Iron Deficiency Anemia with Mild Thrombocytosis Evaluation",
            "Rx:",
            "1. Tab. Ferrous Ascorbate 100 mg + Folic Acid 1.5 mg — 0+1+0 after lunch for 60 days",
            "2. Tab. Vitamin C 500 mg — 0+1+0 with iron tablet to enhance absorption",
            "3. Tab. Metformin XR 500 mg — 1+0+1 immediately after meals (continue)",
            "Advice: Repeat CBC, Reticulocyte Count, and Serum Ferritin in 6 weeks.",
        ].join("\n"),
        review: {
            rating: 4.7,
            comment: "Comprehensive hematology and clinical workup with clear follow-up instructions.",
        },
    },
    {
        txnCode: "PH-SEED-TXN-008",
        doctorEmail: "dr.rubaiya.naznin@healthcare.com",
        patientEmail: "zarin.tasnim@patient.com",
        status: AppointmentStatus.COMPLETED,
        followUpInDays: 21,
        prescriptionInstructions: [
            "Diagnosis: Generalized Anxiety Disorder (GAD) with Primary Insomnia & Vitamin D Insufficiency",
            "Rx:",
            "1. Tab. Escitalopram 5 mg — 1+0+0 after breakfast for 7 days, then increase to 10 mg (1+0+0) daily",
            "2. Tab. Melatonin 3 mg — 0+0+1 45 minutes before target bedtime for 14 days",
            "3. Cap. Cholecalciferol (Vitamin D3) 40,000 IU — 1 capsule weekly after a meal for 8 weeks",
            "Advice: CBT breathing routine (4-7-8 technique), no caffeine after 2 PM, screen curfew 1 hour before sleep.",
        ].join("\n"),
        review: {
            rating: 5.0,
            comment: "Empathetic, non-judgmental consultation. My sleep and anxiety have improved noticeably.",
        },
    },
    {
        txnCode: "PH-SEED-TXN-009",
        doctorEmail: "dr.anisur.sen@healthcare.com",
        patientEmail: "habibur.rahman@patient.com",
        status: AppointmentStatus.COMPLETED,
        followUpInDays: 30,
        prescriptionInstructions: [
            "Diagnosis: Evaporative Dry Eye Syndrome & Mild Non-Proliferative Diabetic Retinopathy Screening (Stable)",
            "Rx:",
            "1. Preservative-Free Sodium Hyaluronate 0.18% Eye Drops — 1 drop both eyes 4 times daily",
            "2. Carboxymethylcellulose Gel Eye Drops 1% — 1 drop both eyes at bedtime",
            "3. Cap. Lutein 10 mg + Zeaxanthin 2 mg + Omega-3 — 0+1+0 after lunch for 60 days",
            "Advice: Warm eyelid compress for 5 minutes nightly, follow 20-20-20 rule during reading/screen time, annual dilated retina review.",
        ].join("\n"),
        review: {
            rating: 4.8,
            comment: "Detailed OCT retina review and effective dry-eye drops without any discomfort.",
        },
    },
    {
        txnCode: "PH-SEED-TXN-010",
        doctorEmail: "dr.tariqul.islam@healthcare.com",
        patientEmail: "lamia.hossain@patient.com",
        status: AppointmentStatus.COMPLETED,
        followUpInDays: 14,
        prescriptionInstructions: [
            "Diagnosis: Subacute Rhinosinusitis with Eustachian Tube Dysfunction",
            "Rx:",
            "1. Tab. Amoxicillin + Clavulanic Acid (875/125 mg) — 1+0+1 after meals for 7 days",
            "2. Isotonic Saline Nasal Irrigation — rinse both nasal passages twice daily",
            "3. Mometasone Furoate Nasal Spray — 2 sprays each nostril once daily after saline rinse for 3 weeks",
            "4. Tab. Fexofenadine 120 mg — 0+0+1 for 10 days",
            "Advice: Steam inhalation twice daily, avoid cold air blasts directly on face.",
        ].join("\n"),
        review: {
            rating: 4.9,
            comment: "Sinus pressure and ear blockage resolved completely within a week!",
        },
    },
    {
        txnCode: "PH-SEED-TXN-011",
        doctorEmail: "dr.mizanur.khan@healthcare.com",
        patientEmail: "sabbir.ahmed@patient.com",
        status: AppointmentStatus.COMPLETED,
        followUpInDays: 28,
        prescriptionInstructions: [
            "Diagnosis: Gastroesophageal Reflux Disease (GERD) & Non-Ulcer Dyspepsia (H. Pylori Negative)",
            "Rx:",
            "1. Cap. Dexlansoprazole 30 mg — 1+0+0 30 minutes before breakfast for 4 weeks",
            "2. Tab. Itopride Hydrochloride 50 mg — 1+1+1 20 minutes before meals for 14 days",
            "3. Sodium Alginate + Potassium Bicarbonate Suspension — 10 ml after dinner and at bedtime SOS",
            "Advice: Finish dinner at least 3 hours before lying down, elevate head of bed 6 inches, avoid fried/spicy meals & late-night tea.",
        ].join("\n"),
        review: {
            rating: 4.8,
            comment: "Dr. Mizanur Khan reviewed my gastrology endoscopy report carefully and resolved my chronic acid reflux.",
        },
    },
    {
        txnCode: "PH-SEED-TXN-012",
        doctorEmail: "dr.humayra.kabir@healthcare.com",
        patientEmail: "farhana.yeasmin@patient.com",
        status: AppointmentStatus.COMPLETED,
        followUpInDays: 21,
        prescriptionInstructions: [
            "Diagnosis: Moderate Bronchial Asthma (Partly Controlled)",
            "Rx:",
            "1. Budesonide 200 mcg + Formoterol 6 mcg Dry Powder Inhaler — 1 inhalation twice daily (rinse mouth with water after each use) + 1 inhalation SOS reliever",
            "2. Tab. Montelukast 10 mg — 0+0+1 after dinner for 30 days",
            "3. Tab. Doxofylline 400 mg — 0+0+1 after dinner for 14 days",
            "Advice: Monitor home Peak Expiratory Flow weekly, wear mask in high-dust outdoor traffic.",
        ].join("\n"),
        review: {
            rating: 5.0,
            comment: "My breathing and nighttime cough improved tremendously after switching to the inhaler regimen Dr. Humayra prescribed.",
        },
    },
    {
        txnCode: "PH-SEED-TXN-013",
        doctorEmail: "dr.feroz.mahmud@healthcare.com",
        patientEmail: "monirul.islam@patient.com",
        status: AppointmentStatus.COMPLETED,
        followUpInDays: 30,
        prescriptionInstructions: [
            "Diagnosis: Uncontrolled Type-2 Diabetes Mellitus (HbA1c 8.1%) with Grade-1 NAFLD (Fatty Liver)",
            "Rx:",
            "1. Tab. Empagliflozin 10 mg + Metformin 1000 mg — 1+0+0 with breakfast daily",
            "2. Tab. Metformin XR 500 mg — 0+0+1 with dinner daily",
            "3. Tab. Losartan Potassium 50 mg — 1+0+0 daily for renoprotection",
            "4. Tab. Rosuvastatin 10 mg — 0+0+1 after dinner",
            "Advice: Plate-method diabetic diet (50% non-starchy vegetables, 25% protein, 25% complex carbs), repeat HbA1c & FibroScan in 12 weeks.",
        ].join("\n"),
    },
    {
        txnCode: "PH-SEED-TXN-014",
        doctorEmail: "dr.selina.parvin@healthcare.com",
        patientEmail: "nasrin.sultana@patient.com",
        status: AppointmentStatus.COMPLETED,
        followUpInDays: 30,
        prescriptionInstructions: [
            "Diagnosis: Chronic Kidney Disease (CKD Stage-2, eGFR 68 ml/min) Secondary to Diabetic Nephropathy",
            "Rx:",
            "1. Tab. Telmisartan 40 mg — 1+0+0 daily (monitor BP target <130/80 mmHg)",
            "2. Tab. Dapagliflozin 10 mg — 1+0+0 in morning daily",
            "3. Tab. Sodium Bicarbonate 600 mg — 1+0+1 after meals",
            "4. Avoid all NSAID painkillers (ibuprofen, diclofenac, naproxen, ketorolac)",
            "Advice: Moderate dietary protein (0.8 g/kg/day), low salt, repeat Serum Creatinine, Potassium & Urine ACR in 1 month.",
        ].join("\n"),
    },
    {
        txnCode: "PH-SEED-TXN-021",
        doctorEmail: "dr.saiful.islam@healthcare.com",
        patientEmail: "ashikur.rahman@patient.com",
        status: AppointmentStatus.COMPLETED,
        followUpInDays: 14,
        prescriptionInstructions: [
            "Diagnosis: 4.5 mm Distal Ureteric Calculus (Non-Obstructing Renal Stone)",
            "Rx:",
            "1. Cap. Tamsulosin 0.4 mg — 0+0+1 30 minutes after dinner for 14 days",
            "2. Potassium Citrate + Magnesium Citrate Oral Solution — 15 ml mixed in 1 glass water twice daily after meals for 1 month",
            "3. Tab. Ketorolac 10 mg — 1 tablet SOS after meal for acute flank colic (max 5 days)",
            "Advice: Drink 3.0–3.5 liters of water daily, strain urine to confirm stone passage, repeat KUB Ultrasound in 2 weeks.",
        ].join("\n"),
        review: {
            rating: 5.0,
            comment: "Excellent urology care from Dr. Saiful Islam—passed the stone smoothly with medical expulsive therapy!",
        },
    },
    {
        txnCode: "PH-SEED-TXN-022",
        doctorEmail: "dr.nazmul.huda@healthcare.com",
        patientEmail: "fazle.rabbi@patient.com",
        status: AppointmentStatus.COMPLETED,
        followUpInDays: 21,
        prescriptionInstructions: [
            "Diagnosis: Irritable Bowel Syndrome (IBS-D) & Functional Dyspepsia",
            "Rx:",
            "1. Tab. Rifaximin 550 mg — 1+1+1 for 10 days",
            "2. Cap. Mebeverine SR 200 mg — 1+0+1 20 minutes before meals for 21 days",
            "3. Multi-strain Probiotic (Saccharomyces boulardii + Lactobacillus) — 1+0+1 for 30 days",
            "Advice: Low-FODMAP meal trial for 3 weeks, avoid artificial sweeteners and high-fat dairy.",
        ].join("\n"),
        review: {
            rating: 4.9,
            comment: "Very knowledgeable Medicine & Gastrology specialist. My digestive symptoms settled quickly.",
        },
    },
    {
        txnCode: "PH-SEED-TXN-023",
        doctorEmail: "dr.rashedul.alam@healthcare.com",
        patientEmail: "mehedi.tonmoy@patient.com",
        status: AppointmentStatus.COMPLETED,
        followUpInDays: 21,
        prescriptionInstructions: [
            "Diagnosis: Cervical Spondylotic Radiculopathy (C5-C6) with Postural Muscle Spasm",
            "Rx:",
            "1. Tab. Gabapentin 100 mg — 0+0+1 at night for 21 days",
            "2. Tab. Aceclofenac 100 mg + Rabeprazole 20 mg — 1+0+1 after meals for 7 days",
            "3. Tab. Mecobalamin 500 mcg — 1+0+1 for 60 days",
            "Advice: Ergonomic monitor height adjustment, isometric neck strengthening & neuro-physiotherapy 3 sessions/week.",
        ].join("\n"),
        review: {
            rating: 4.8,
            comment: "Great combination of neurology diagnosis and targeted physiotherapy exercises.",
        },
    },
    // Upcoming SCHEDULED & PAID appointments
    {
        txnCode: "PH-SEED-TXN-015",
        doctorEmail: "dr.zakirul.bari@healthcare.com",
        patientEmail: "ashikur.rahman@patient.com",
        status: AppointmentStatus.SCHEDULED,
    },
    {
        txnCode: "PH-SEED-TXN-016",
        doctorEmail: "dr.sajjad.noman@healthcare.com",
        patientEmail: "tanjila.akter@patient.com",
        status: AppointmentStatus.SCHEDULED,
    },
    {
        txnCode: "PH-SEED-TXN-017",
        doctorEmail: "dr.tahmina.akter@healthcare.com",
        patientEmail: "rakibul.hasan@patient.com",
        status: AppointmentStatus.SCHEDULED,
    },
    {
        txnCode: "PH-SEED-TXN-018",
        doctorEmail: "dr.farzana.yasmin@healthcare.com",
        patientEmail: "ayesha.siddiqua@patient.com",
        status: AppointmentStatus.SCHEDULED,
    },
    {
        txnCode: "PH-SEED-TXN-019",
        doctorEmail: "dr.maliha.tabassum@healthcare.com",
        patientEmail: "mehedi.tonmoy@patient.com",
        status: AppointmentStatus.SCHEDULED,
    },
    {
        txnCode: "PH-SEED-TXN-020",
        doctorEmail: "dr.munira.ferdous@healthcare.com",
        patientEmail: "farhana.yeasmin@patient.com",
        status: AppointmentStatus.SCHEDULED,
    },
];

const slotKey = (startDate: Date, endDate: Date) =>
    `${startDate.toISOString()}_${endDate.toISOString()}`;

const buildSlotDate = (baseDay: Date, dayOffset: number, hour: number, minute: number): Date => {
    const d = new Date(baseDay);
    d.setDate(d.getDate() + dayOffset);
    d.setHours(hour, minute, 0, 0);
    return d;
};

async function linkExistingUnlinkedUsers() {
    const unlinkedUsers = await prisma.user.findMany({
        where: {
            adminId: null,
            doctorId: null,
            patientId: null,
        },
    });

    for (const u of unlinkedUsers) {
        if (u.role === UserRole.ADMIN || u.role === UserRole.SUPER_ADMIN) {
            const admin = await prisma.admin.findUnique({ where: { email: u.email } });
            if (admin) {
                await prisma.user.update({ where: { id: u.id }, data: { adminId: admin.id } });
            }
        } else if (u.role === UserRole.DOCTOR) {
            const doctor = await prisma.doctor.findUnique({ where: { email: u.email } });
            if (doctor) {
                await prisma.user.update({ where: { id: u.id }, data: { doctorId: doctor.id } });
            }
        } else if (u.role === UserRole.PATIENT) {
            const patient = await prisma.patient.findUnique({ where: { email: u.email } });
            if (patient) {
                await prisma.user.update({ where: { id: u.id }, data: { patientId: patient.id } });
            }
        }
    }
}

async function seedSpecialties(): Promise<Map<string, Specialties>> {
    console.log("1. Seeding & normalizing all 22 medical specialties...");

    // Reset doctor_specialties join rows before consolidating duplicate/legacy specialty titles
    // so we rebuild clean mappings with a strict <= 3 doctors-per-specialty cap.
    await prisma.doctorSpecialties.deleteMany({});

    const existing = await prisma.specialties.findMany();
    const byLowerTitle = new Map<string, Specialties>();
    for (const sp of existing) {
        const key = sp.title.trim().toLowerCase();
        if (byLowerTitle.has(key)) {
            // Remove exact case-insensitive duplicate specialty rows
            await prisma.specialties.delete({ where: { id: sp.id } });
        } else {
            byLowerTitle.set(key, sp);
        }
    }

    const resultMap = new Map<string, Specialties>();

    for (const item of SPECIALTIES_DATA) {
        const canonicalKey = item.title.trim().toLowerCase();
        let target = byLowerTitle.get(canonicalKey);

        // Consolidate legacy/alias specialty rows into the canonical specialty
        if (item.legacyTitles && item.legacyTitles.length > 0) {
            for (const legacy of item.legacyTitles) {
                const legacyKey = legacy.trim().toLowerCase();
                if (legacyKey === canonicalKey) continue;
                const legacyRow = byLowerTitle.get(legacyKey);
                if (legacyRow) {
                    if (!target) {
                        target = await prisma.specialties.update({
                            where: { id: legacyRow.id },
                            data: { title: item.title, icon: item.icon },
                        });
                        byLowerTitle.delete(legacyKey);
                        byLowerTitle.set(canonicalKey, target);
                    } else {
                        await prisma.specialties.delete({ where: { id: legacyRow.id } });
                        byLowerTitle.delete(legacyKey);
                    }
                }
            }
        }

        if (target) {
            const updated = await prisma.specialties.update({
                where: { id: target.id },
                data: { title: item.title, icon: item.icon },
            });
            byLowerTitle.set(canonicalKey, updated);
            resultMap.set(item.title, updated);
        } else {
            const created = await prisma.specialties.create({
                data: {
                    title: item.title,
                    icon: item.icon,
                },
            });
            byLowerTitle.set(canonicalKey, created);
            resultMap.set(item.title, created);
        }
    }

    // Ensure any custom user-created specialties not in SPECIALTIES_DATA still have an icon
    for (const [key, sp] of byLowerTitle.entries()) {
        if (!sp.icon) {
            const updated = await prisma.specialties.update({
                where: { id: sp.id },
                data: { icon: "https://api.iconify.design/mdi/medical-bag.svg?color=%230ea5e9" },
            });
            byLowerTitle.set(key, updated);
        }
    }

    console.log(`   -> ${resultMap.size} canonical specialties ready.`);
    return resultMap;
}

async function seedAdmins(defaultAdminPasswordHash: string, superAdminPasswordHash: string): Promise<Admin[]> {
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

async function seedDoctors(
    doctorPasswordHash: string,
    specialtyMap: Map<string, Specialties>
): Promise<Map<string, Doctor>> {
    console.log(
        `3. Seeding ${DOCTORS_DATA.length} Multi-Specialty Doctors (strict max ${MAX_DOCTORS_PER_SPECIALTY} doctors per specialty)...`
    );

    const doctorByEmail = new Map<string, Doctor>();
    const specialtyLinks: Array<{ doctorId: string; specialtiesId: string }> = [];
    const linkedPairs = new Set<string>();
    const countBySpecialtyId = new Map<string, number>();

    for (const sp of specialtyMap.values()) {
        countBySpecialtyId.set(sp.id, 0);
    }

    const tryAssignSpecialty = (doctorId: string, sp: Specialties): boolean => {
        const pairKey = `${doctorId}_${sp.id}`;
        if (linkedPairs.has(pairKey)) return false;
        const currentCount = countBySpecialtyId.get(sp.id) ?? 0;
        if (currentCount >= MAX_DOCTORS_PER_SPECIALTY) {
            return false;
        }
        linkedPairs.add(pairKey);
        countBySpecialtyId.set(sp.id, currentCount + 1);
        specialtyLinks.push({
            doctorId,
            specialtiesId: sp.id,
        });
        return true;
    };

    for (const item of DOCTORS_DATA) {
        const cleanName = item.name.replace(/^Dr\.(\S)/, "Dr. $1");
        let doctor = await prisma.doctor.findUnique({ where: { email: item.email } });
        if (!doctor) {
            doctor = await prisma.doctor.create({
                data: {
                    name: cleanName,
                    email: item.email,
                    profilePhoto: avatarUrl(cleanName, "0284c7"),
                    contactNumber: item.contactNumber,
                    address: item.address,
                    registrationNumber: item.registrationNumber,
                    experience: item.experience,
                    gender: item.gender,
                    appointmentFee: item.appointmentFee,
                    qualification: item.qualification,
                    currentWorkingPlace: item.currentWorkingPlace,
                    designation: item.designation,
                },
            });
        } else {
            doctor = await prisma.doctor.update({
                where: { id: doctor.id },
                data: {
                    name: cleanName,
                    designation: item.designation,
                    qualification: item.qualification,
                },
            });
        }

        const existingUser = await prisma.user.findUnique({ where: { email: item.email } });
        if (!existingUser) {
            await prisma.user.create({
                data: {
                    email: item.email,
                    password: doctorPasswordHash,
                    role: UserRole.DOCTOR,
                    needPasswordChange: false,
                    status: UserStatus.ACTIVE,
                    doctorId: doctor.id,
                },
            });
        } else if (!existingUser.doctorId) {
            await prisma.user.update({
                where: { id: existingUser.id },
                data: { doctorId: doctor.id },
            });
        }

        doctorByEmail.set(doctor.email, doctor);

        for (const spTitle of item.specialties) {
            const sp = specialtyMap.get(spTitle);
            if (sp) {
                tryAssignSpecialty(doctor.id, sp);
            }
        }
    }

    // Assign any pre-existing non-seeded doctors in the DB to specialties that still have < 3 doctors
    const allDoctorsInDb = await prisma.doctor.findMany({
        where: { isDeleted: false },
    });

    for (const doc of allDoctorsInDb) {
        if (!doctorByEmail.has(doc.email)) {
            doctorByEmail.set(doc.email, doc);
            const openSpecialty = Array.from(specialtyMap.values()).find(
                (sp) => (countBySpecialtyId.get(sp.id) ?? 0) < MAX_DOCTORS_PER_SPECIALTY
            );
            if (openSpecialty) {
                tryAssignSpecialty(doc.id, openSpecialty);
            }
        }
    }

    // Fill any remaining < 3 specialty slots using fallbackSpecialties (e.g. on a fresh empty DB)
    for (const item of DOCTORS_DATA) {
        if (!item.fallbackSpecialties) continue;
        const doc = doctorByEmail.get(item.email);
        if (!doc) continue;
        for (const fbTitle of item.fallbackSpecialties) {
            const sp = specialtyMap.get(fbTitle);
            if (sp && (countBySpecialtyId.get(sp.id) ?? 0) < MAX_DOCTORS_PER_SPECIALTY) {
                tryAssignSpecialty(doc.id, sp);
            }
        }
    }

    if (specialtyLinks.length > 0) {
        await prisma.doctorSpecialties.createMany({
            data: specialtyLinks,
            skipDuplicates: true,
        });
    }

    console.log(
        `   -> ${doctorByEmail.size} active doctors linked across ${specialtyMap.size} specialties (${specialtyLinks.length} total specialty links, max ${MAX_DOCTORS_PER_SPECIALTY}/specialty).`
    );
    return doctorByEmail;
}

async function seedPatients(patientPasswordHash: string): Promise<Map<string, Patient>> {
    console.log("4. Seeding Patients, Health Data, and Medical Reports...");
    const patientByEmail = new Map<string, Patient>();

    for (const item of PATIENTS_DATA) {
        let patient = await prisma.patient.findUnique({ where: { email: item.email } });
        if (!patient) {
            patient = await prisma.patient.create({
                data: {
                    name: item.name,
                    email: item.email,
                    profilePhoto: avatarUrl(item.name, "059669"),
                    contactNumber: item.contactNumber,
                    address: item.address,
                    gender: item.gender,
                },
            });
        }

        const existingUser = await prisma.user.findUnique({ where: { email: item.email } });
        if (!existingUser) {
            await prisma.user.create({
                data: {
                    email: item.email,
                    password: patientPasswordHash,
                    role: UserRole.PATIENT,
                    needPasswordChange: false,
                    status: UserStatus.ACTIVE,
                    patientId: patient.id,
                },
            });
        } else if (!existingUser.patientId) {
            await prisma.user.update({
                where: { id: existingUser.id },
                data: { patientId: patient.id },
            });
        }

        await prisma.patientHealthData.upsert({
            where: { patientId: patient.id },
            update: {},
            create: {
                patientId: patient.id,
                gender: item.gender,
                dateOfBirth: new Date(item.dateOfBirth),
                bloodGroup: item.bloodGroup,
                height: item.height,
                weight: item.weight,
                hasAllergies: item.hasAllergies,
                hasDiabetes: item.hasDiabetes,
                smokingStatus: item.smokingStatus,
                maritalStatus: item.maritalStatus,
                dietaryPreferences: item.dietaryPreferences,
                immunizationStatus: item.immunizationStatus,
                mentalHealthHistory: item.mentalHealthHistory,
                hasPastSurgeries: item.hasPastSurgeries,
            },
        });

        const existingReports = await prisma.medicalReport.findMany({
            where: { patientId: patient.id },
        });
        const existingNames = new Set(existingReports.map((r) => r.reportName));

        const missingReports = item.reports
            .filter((r) => !existingNames.has(r.reportName))
            .map((r) => ({
                patientId: patient.id,
                reportName: r.reportName,
                reportLink: r.reportLink,
            }));

        if (missingReports.length > 0) {
            await prisma.medicalReport.createMany({ data: missingReports });
        }

        patientByEmail.set(patient.email, patient);
    }

    console.log(`   -> ${patientByEmail.size} seeded patients with health profiles & medical reports.`);
    return patientByEmail;
}

async function seedSchedulesAndDoctorSchedules(
    doctorByEmail: Map<string, Doctor>
): Promise<{ pastSlots: Schedule[]; upcomingSlots: Schedule[] }> {
    console.log("5. Seeding 30-minute Schedules and assigning schedules to ALL doctors...");

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Past slots (-6 days to -1 day): 6 slots per day (09:00..11:30) = 36 historical slots
    const pastHours: Array<[number, number]> = [
        [9, 0],
        [9, 30],
        [10, 0],
        [10, 30],
        [11, 0],
        [11, 30],
    ];

    // Upcoming slots (+1 day to +10 days): 14 slots per day = 140 upcoming slots
    const upcomingHours: Array<[number, number]> = [
        [9, 0],
        [9, 30],
        [10, 0],
        [10, 30],
        [11, 0],
        [11, 30],
        [14, 0],
        [14, 30],
        [15, 0],
        [15, 30],
        [16, 0],
        [19, 0],
        [19, 30],
        [20, 0],
    ];

    const desiredPast: Array<{ startDate: Date; endDate: Date }> = [];
    for (let dayOffset = -6; dayOffset <= -1; dayOffset++) {
        for (const [h, m] of pastHours) {
            const startDate = buildSlotDate(today, dayOffset, h, m);
            const endDate = new Date(startDate.getTime() + 30 * 60 * 1000);
            desiredPast.push({ startDate, endDate });
        }
    }

    const desiredUpcoming: Array<{ startDate: Date; endDate: Date }> = [];
    for (let dayOffset = 1; dayOffset <= 10; dayOffset++) {
        for (const [h, m] of upcomingHours) {
            const startDate = buildSlotDate(today, dayOffset, h, m);
            const endDate = new Date(startDate.getTime() + 30 * 60 * 1000);
            desiredUpcoming.push({ startDate, endDate });
        }
    }

    const allDesired = [...desiredPast, ...desiredUpcoming];
    const minDate = allDesired[0].startDate;
    const maxDate = allDesired[allDesired.length - 1].endDate;

    const existingInWindow = await prisma.schedule.findMany({
        where: {
            startDate: { gte: minDate },
            endDate: { lte: maxDate },
        },
    });

    const existingMap = new Map<string, Schedule>();
    for (const s of existingInWindow) {
        existingMap.set(slotKey(s.startDate, s.endDate), s);
    }

    const toInsert = allDesired.filter((s) => !existingMap.has(slotKey(s.startDate, s.endDate)));
    if (toInsert.length > 0) {
        await prisma.schedule.createMany({ data: toInsert });
    }

    const finalInWindow = await prisma.schedule.findMany({
        where: {
            startDate: { gte: minDate },
            endDate: { lte: maxDate },
        },
        orderBy: { startDate: "asc" },
    });

    const finalMap = new Map<string, Schedule>();
    for (const s of finalInWindow) {
        finalMap.set(slotKey(s.startDate, s.endDate), s);
    }

    const pastSlots = desiredPast
        .map((s) => finalMap.get(slotKey(s.startDate, s.endDate))!)
        .filter(Boolean);
    const upcomingSlots = desiredUpcoming
        .map((s) => finalMap.get(slotKey(s.startDate, s.endDate))!)
        .filter(Boolean);

    // Assign 18 upcoming schedule slots to EVERY doctor in the database
    const doctors = Array.from(doctorByEmail.values());
    const doctorScheduleRows: Array<{ doctorId: string; scheduleId: string }> = [];

    doctors.forEach((doc, docIndex) => {
        const slotsPerDoctor = 18;
        for (let i = 0; i < slotsPerDoctor; i++) {
            const slotIndex = (10 + docIndex * 5 + i * 3) % upcomingSlots.length;
            const slot = upcomingSlots[slotIndex];
            if (slot) {
                doctorScheduleRows.push({
                    doctorId: doc.id,
                    scheduleId: slot.id,
                });
            }
        }
    });

    if (doctorScheduleRows.length > 0) {
        await prisma.doctorSchedules.createMany({
            data: doctorScheduleRows,
            skipDuplicates: true,
        });
    }

    console.log(
        `   -> ${pastSlots.length} past slots + ${upcomingSlots.length} upcoming slots ready; assigned schedules to all ${doctors.length} doctors.`
    );
    return { pastSlots, upcomingSlots };
}

async function seedAppointmentsPrescriptionsAndReviews(
    doctorByEmail: Map<string, Doctor>,
    patientByEmail: Map<string, Patient>,
    pastSlots: Schedule[],
    upcomingSlots: Schedule[]
) {
    console.log("6. Seeding Appointments, Payments, Prescriptions, and Reviews...");

    const existingAppointments = await prisma.appointment.findMany({
        select: { id: true, scheduleId: true },
    });
    const usedScheduleIds = new Set(existingAppointments.map((a) => a.scheduleId));

    let pastCursor = 0;
    let upcomingCursor = 0;
    let createdAppointments = 0;
    let createdPrescriptions = 0;
    let createdReviews = 0;

    const pickUnusedSlot = (pool: Schedule[], startIndex: number): { slot: Schedule; nextIndex: number } => {
        let idx = startIndex;
        while (idx < pool.length) {
            const candidate = pool[idx];
            idx++;
            if (!usedScheduleIds.has(candidate.id)) {
                usedScheduleIds.add(candidate.id);
                return { slot: candidate, nextIndex: idx };
            }
        }
        throw new Error("Ran out of unique schedule slots for seeded appointments!");
    };

    for (const plan of APPOINTMENT_PLANS) {
        const existingPayment = await prisma.payment.findUnique({
            where: { transactionId: plan.txnCode },
            include: {
                appointment: {
                    include: {
                        prescription: true,
                        review: true,
                    },
                },
            },
        });

        const doctor = doctorByEmail.get(plan.doctorEmail);
        const patient = patientByEmail.get(plan.patientEmail);
        if (!doctor || !patient) {
            continue;
        }

        if (existingPayment) {
            const appt = existingPayment.appointment;
            if (plan.prescriptionInstructions && !appt.prescription) {
                const followUpDate = plan.followUpInDays
                    ? new Date(Date.now() + plan.followUpInDays * 24 * 60 * 60 * 1000)
                    : null;
                await prisma.prescription.create({
                    data: {
                        appointmentId: appt.id,
                        doctorId: doctor.id,
                        patientId: patient.id,
                        instructions: plan.prescriptionInstructions,
                        followUpDate,
                    },
                });
                createdPrescriptions++;
            }
            if (plan.review && !appt.review) {
                await prisma.review.create({
                    data: {
                        appointmentId: appt.id,
                        doctorId: doctor.id,
                        patientId: patient.id,
                        rating: plan.review.rating,
                        comment: plan.review.comment,
                    },
                });
                createdReviews++;
            }
            continue;
        }

        const isCompleted = plan.status === AppointmentStatus.COMPLETED;
        let chosenSlot: Schedule;
        if (isCompleted) {
            const picked = pickUnusedSlot(pastSlots, pastCursor);
            chosenSlot = picked.slot;
            pastCursor = picked.nextIndex;
        } else {
            const picked = pickUnusedSlot(upcomingSlots, upcomingCursor);
            chosenSlot = picked.slot;
            upcomingCursor = picked.nextIndex;
        }

        await prisma.$transaction(async (tx) => {
            await tx.doctorSchedules.upsert({
                where: {
                    doctorId_scheduleId: {
                        doctorId: doctor.id,
                        scheduleId: chosenSlot.id,
                    },
                },
                update: {},
                create: {
                    doctorId: doctor.id,
                    scheduleId: chosenSlot.id,
                    isBooked: false,
                },
            });

            const appointment = await tx.appointment.create({
                data: {
                    patientId: patient.id,
                    doctorId: doctor.id,
                    scheduleId: chosenSlot.id,
                    videoCallingId: uuidv4(),
                    status: plan.status,
                    paymentStatus: PaymentStatus.PAID,
                },
            });

            await tx.doctorSchedules.update({
                where: {
                    doctorId_scheduleId: {
                        doctorId: doctor.id,
                        scheduleId: chosenSlot.id,
                    },
                },
                data: {
                    isBooked: true,
                    appointmentId: appointment.id,
                },
            });

            await tx.payment.create({
                data: {
                    appointmentId: appointment.id,
                    amount: doctor.appointmentFee,
                    transactionId: plan.txnCode,
                    status: PaymentStatus.PAID,
                    paymentGatewayData: {
                        provider: "SSLCommerz-Seed",
                        val_id: `VAL-${plan.txnCode}`,
                        card_type: "VISA-Dutch Bangla",
                        currency: "BDT",
                        status: "VALID",
                        tran_date: new Date().toISOString(),
                    },
                },
            });

            if (isCompleted && plan.prescriptionInstructions) {
                const followUpDate = plan.followUpInDays
                    ? new Date(Date.now() + plan.followUpInDays * 24 * 60 * 60 * 1000)
                    : null;

                await tx.prescription.create({
                    data: {
                        appointmentId: appointment.id,
                        doctorId: doctor.id,
                        patientId: patient.id,
                        instructions: plan.prescriptionInstructions,
                        followUpDate,
                    },
                });
                createdPrescriptions++;
            }

            if (isCompleted && plan.review) {
                await tx.review.create({
                    data: {
                        appointmentId: appointment.id,
                        doctorId: doctor.id,
                        patientId: patient.id,
                        rating: plan.review.rating,
                        comment: plan.review.comment,
                    },
                });
                createdReviews++;
            }

            createdAppointments++;
        });
    }

    console.log(
        `   -> Created ${createdAppointments} new appointments/payments, ${createdPrescriptions} prescriptions, and ${createdReviews} reviews.`
    );
}

const seedDatabase = async () => {
    console.log("==========================================================");
    console.log(" Starting Health Care Server Comprehensive Database Seeder ");
    console.log("==========================================================");

    try {
        await linkExistingUnlinkedUsers();

        const [superAdminHash, adminHash, doctorHash, patientHash] = await Promise.all([
            bcrypt.hash("superadmin", SALT_ROUNDS),
            bcrypt.hash("Admin@1234", SALT_ROUNDS),
            bcrypt.hash("Doctor@1234", SALT_ROUNDS),
            bcrypt.hash("Patient@1234", SALT_ROUNDS),
        ]);

        const specialtyMap = await seedSpecialties();
        await seedAdmins(adminHash, superAdminHash);
        const doctorByEmail = await seedDoctors(doctorHash, specialtyMap);
        const patientByEmail = await seedPatients(patientHash);
        const { pastSlots, upcomingSlots } = await seedSchedulesAndDoctorSchedules(doctorByEmail);
        await seedAppointmentsPrescriptionsAndReviews(
            doctorByEmail,
            patientByEmail,
            pastSlots,
            upcomingSlots
        );

        const perSpecialtyCounts = await prisma.specialties.findMany({
            include: {
                _count: {
                    select: { doctorSpecialties: true },
                },
            },
            orderBy: { title: "asc" },
        });

        console.log("\n==========================================================");
        console.log(" Doctors Per Specialty (Max 3 Enforced):                  ");
        console.log("==========================================================");
        console.table(
            perSpecialtyCounts.map((s) => ({
                specialty: s.title,
                doctorsAvailable: s._count.doctorSpecialties,
            }))
        );

        const summary = {
            users: await prisma.user.count(),
            admins: await prisma.admin.count(),
            doctors: await prisma.doctor.count(),
            patients: await prisma.patient.count(),
            specialties: await prisma.specialties.count(),
            doctorSpecialties: await prisma.doctorSpecialties.count(),
            schedules: await prisma.schedule.count(),
            doctorSchedules: await prisma.doctorSchedules.count(),
            appointments: await prisma.appointment.count(),
            payments: await prisma.payment.count(),
            prescriptions: await prisma.prescription.count(),
            reviews: await prisma.review.count(),
            patientHealthData: await prisma.patientHealthData.count(),
            medicalReports: await prisma.medicalReport.count(),
        };

        console.log("\n==========================================================");
        console.log(" Database Seeding Completed Successfully! Summary Counts: ");
        console.log("==========================================================");
        console.table(summary);
    } catch (err) {
        console.error("Database seeding failed:", err);
        process.exitCode = 1;
    } finally {
        await prisma.$disconnect();
    }
};

void seedDatabase();
