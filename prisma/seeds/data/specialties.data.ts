import { SpecialtySeed } from "../seed.types";

/**
 * 22 comprehensive, filter-ready medical specialties.
 * Legacy/duplicate titles from previous runs are consolidated cleanly so
 * every specialty filter tab has clean naming and <= 3 doctors.
 */
export const SPECIALTIES_DATA: SpecialtySeed[] = [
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
