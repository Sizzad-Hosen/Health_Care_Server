import express from 'express';
import { ScheduleController } from './schedule.controller';
import auth from '../../middlewares/auth';
import { UserRole } from '@prisma/client';

const router = express.Router();

router.get(
    '/',
    // auth(UserRole.DOCTOR),
    ScheduleController.getAllFromDB
);

router.get(
    '/:id',
    // auth(UserRole.ADMIN, UserRole.DOCTOR),
    ScheduleController.getByIdFromDB
);

router.post(
    '/',
    // auth(UserRole.ADMIN),
    ScheduleController.inserIntoDB
);

router.patch(
    '/:id',
    // auth(UserRole.ADMIN),
    ScheduleController.updateIntoDB
);

router.delete(
    '/:id',
    // auth(UserRole.ADMIN),
    ScheduleController.deleteFromDB
);

export const ScheduleRoutes = router;
