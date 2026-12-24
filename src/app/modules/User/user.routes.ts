import express, { NextFunction, Request, Response } from 'express';
import auth from '../../middlewares/auth';
import { fileUploader } from '../../../helpars/fileUploder';
import { userValidation } from './user.validation';
import { UserControllers } from './user.controller';
import { UserRole } from '@prisma/client';
import { validateRequest } from '../../middlewares/validateRequest';

const router = express.Router();

router.get(
    '/',
    auth(UserRole.ADMIN),
    UserControllers.getAllFromDB
);

router.get(
    '/me',
    auth(),
    UserControllers.getMyProfile
);

router.post(
    "/create-admin",
    auth(UserRole.ADMIN),
    fileUploader.uploadProfileImage,
    (req: Request, res: Response, next: NextFunction) => {
        try {
            req.body = userValidation.createAdmin.parse(req.body);
            return UserControllers.createAdmin(req, res, next);
        } catch (err) {
            return next(err);
        }
    }
);

router.post(
    "/create-doctor",
    // auth(UserRole.ADMIN),
    fileUploader.uploadProfileImage,
    (req: Request, res: Response, next: NextFunction) => {
        try {
            req.body = userValidation.createDoctor.parse(req.body);
            return UserControllers.createDoctor(req, res, next);
        } catch (err) {
            return next(err);
        }
    }
);

router.post(
    "/create-patient",
    fileUploader.uploadProfileImage,
    (req: Request, res: Response, next: NextFunction) => {
        try {
            req.body = userValidation.createPatient.parse(req.body);
            return UserControllers.createPatient(req, res, next);
        } catch (err) {
            return next(err);
        }
    }
);

router.patch(
    '/:id/status',
    auth(UserRole.ADMIN),
    validateRequest(userValidation.updateStatus),
    UserControllers.changeProfileStatus
);

router.patch(
    '/:id/role',
    auth(UserRole.ADMIN),
    validateRequest(userValidation.updateRole),
    UserControllers.changeUserRole
);

router.patch(
    "/update-my-profile",
    auth(UserRole.ADMIN, UserRole.DOCTOR, UserRole.PATIENT),
    fileUploader.uploadProfileImage,
    UserControllers.updateMyProfie
);

export const userRoutes = router;
