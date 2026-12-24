import { Request, Response } from "express";
import { UserServices } from "./user.service";
import { catchAsync } from "../../../shared/catchAsync";
import { sendResponse } from "../../../shared/sendResponse";
import httpStatus from "http-status";
import { IAuthUser } from "../../interface/common";
import pick from "../../../shared/pick";
import { userFilterableFields } from "./user.constant";

const createAdmin = catchAsync(async (req: Request, res: Response) => {

    const result = await UserServices.createAdmin(req);
    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "Admin Created successfuly!",
        data: result
    })
});
const createDoctor = catchAsync(async (req: Request, res: Response) => {

    const result = await UserServices.createDoctor(req);
    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "Doctor Created successfuly!",
        data: result
    })
});

const createPatient = catchAsync(async (req: Request, res: Response) => {

    const result = await UserServices.createPatient(req);
    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "Patient Created successfuly!",
        data: result
    })
});


const getMyProfile = catchAsync(async (req: Request & { user?: IAuthUser }, res: Response) => {

    const user = req.user
    console.log(user);
    const result = await UserServices.getMyProfile(user as IAuthUser);

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "My profile data fetched!",
        data: result
    })
});


const updateMyProfie = catchAsync(async (req: Request & { user?: IAuthUser }, res: Response) => {

    const user = req.user;

    const result = await UserServices.updateMyProfie(user as IAuthUser, req);

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "My profile updated!",
        data: result
    })
});


export const getAllFromDB = catchAsync(async (req: Request, res: Response) => {
    const filters = pick(req.query, userFilterableFields);
    const options = pick(req.query, ['limit', 'page', 'sortBy', 'sortOrder']);

    const result = await UserServices.getAllFromDB(filters, options);

    sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "Users data fetched!",
        meta: result.meta,
        data: result.data
    });
});

export const changeProfileStatus = catchAsync(
    async (req: Request & { user?: IAuthUser }, res: Response) => {
        const { id } = req.params;
        const result = await UserServices.changeProfileStatus(id, req.body, req.user);

        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: "User status updated successfully!",
            data: result
        });
    }
);

export const changeUserRole = catchAsync(
    async (req: Request & { user?: IAuthUser }, res: Response) => {
        const { id } = req.params;
        const result = await UserServices.changeUserRole(id, req.body, req.user);

        sendResponse(res, {
            statusCode: httpStatus.OK,
            success: true,
            message: "User role updated successfully!",
            data: result
        });
    }
);

export const UserControllers = {
    createAdmin,
    createDoctor,
    createPatient,
    getAllFromDB,
    changeProfileStatus,
    changeUserRole,
    getMyProfile,
    updateMyProfie
};
