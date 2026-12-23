import express from 'express';
import { PatientController } from './patient.controller';
import { fileUploader } from '../../../helpars/fileUploder';

const router = express.Router();

router.get(
    '/',
    PatientController.getAllFromDB
);

router.get(
    '/:id',
    PatientController.getByIdFromDB
);

router.patch(
    '/:id',
    fileUploader.uploadProfileImage,
    fileUploader.attachUploadedProfilePhoto,
    PatientController.updateIntoDB
);

router.delete(
    '/:id',
    PatientController.deleteFromDB
);
router.delete(
    '/soft/:id',
    PatientController.softDelete
);

export const PatientRoutes = router;