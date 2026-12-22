import { z } from 'zod';

const create = z.object({
    body: z.object({
        doctorId: z.string().optional(),
        scheduleIds: z.array(z.string()),
    }),
});

export const DoctorScheduleValidation = {
    create,
};
