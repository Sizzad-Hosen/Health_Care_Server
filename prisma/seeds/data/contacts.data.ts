import { ContactStatus } from "@prisma/client";
import { ContactSeed } from "../seed.types";

export const CONTACTS_DATA: ContactSeed[] = [
    {
        name: "Mahmudul Karim",
        email: "mahmudul.karim@example.com",
        contactNumber: "+8801715400101",
        subject: "Video Consultation Link Inquiry",
        message: "Hello, I booked an online Cardiology appointment for tomorrow morning. Where do I find my video calling link?",
        status: ContactStatus.RESOLVED,
        adminReply: "Your video consultation link is available inside your Patient Dashboard under My Appointments 10 minutes before the slot starts.",
    },
    {
        name: "Nabila Chowdhury",
        email: "nabila.chowdhury@example.com",
        contactNumber: "+8801815400102",
        subject: "Pediatric Vaccination Schedule",
        message: "Do your Pediatric specialists provide complete EPI and booster vaccination consultations on weekends?",
        status: ContactStatus.IN_PROGRESS,
    },
    {
        name: "Tanvirul Haque",
        email: "tanvirul.haque@example.com",
        contactNumber: "+8801915400103",
        subject: "Payment Confirmation Receipt",
        message: "I completed my SSLCommerz payment for Dr. Mizanur Khan (Gastrology). Could you send a PDF invoice to my email?",
        status: ContactStatus.PENDING,
    },
    {
        name: "Shirin Akter",
        email: "shirin.akter@example.com",
        contactNumber: "+8801615400104",
        subject: "Neurology Follow-up Prescription Question",
        message: "I would like to upload my latest MRI scan before my upcoming Neurology consultation so the doctor can review it in advance.",
        status: ContactStatus.PENDING,
    },
    {
        name: "Rezaur Rahman",
        email: "rezaur.rahman@example.com",
        contactNumber: "+8801515400105",
        subject: "Corporate Health Checkup Partnership",
        message: "Our organization has 120 employees in Dhaka and we are interested in annual executive health checkup packages.",
        status: ContactStatus.IN_PROGRESS,
    },
];
