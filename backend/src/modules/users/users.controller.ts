
import type { RequestHandler } from "express";
import {  updateGeneralSettingsServices, changePasswordService } from "./users.service.js";
import type { GeneralSettingsInput,ChangePasswordInput} from "./users.validation.js";
import { authCookieOptions,AUTH_COOKIE_NAME } from "../auth/auth.cookie.js";


export const updateGeneralSettings: RequestHandler = async (
  req,
  res
) => {
  try {
    const userId = req.user._id.toString();
    const data = req.body as GeneralSettingsInput;

    const result = await updateGeneralSettingsServices(userId, data);

    res.status(200).json(result);
  } catch (error) {
    console.error("Update general settings error:", error);

    if (error instanceof Error && error.message === "User not found.") {
      res.status(404).json({
        status: "error",
        message: "User not found.",
      });
      return;
    }

    res.status(500).json({
      status: "error",
      message: "Something went wrong while updating settings.",
    });
  }
};


export const changePassword: RequestHandler = async (req, res) => {
  try {
    const userId = req.user._id.toString();
    const input = req.body as ChangePasswordInput;

    const { httpOnly, secure, sameSite, path } =
    authCookieOptions;


    const result = await changePasswordService(userId, input);

    // Clear the authentication cookie after a successful password change.
   res.clearCookie(AUTH_COOKIE_NAME,{
    httpOnly,
    secure,
    sameSite,
    path
   })

    res.status(200).json(result);
  } catch (error) {
    console.error("Change password error:", error);

    if (error instanceof Error) {
      if (error.message === "User not found.") {
        res.status(404).json({
          status: "error",
          message: error.message,
        });
        return;
      }

      if (error.message === "Current password is incorrect.") {
        res.status(400).json({
          status: "error",
          message: error.message,
        });
        return;
      }
    }

    res.status(500).json({
      status: "error",
      message: "Something went wrong while changing your password.",
    });
  }
};