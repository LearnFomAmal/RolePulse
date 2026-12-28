import User from "./users.model.js";
import type { GeneralSettingsInput,ChangePasswordInput} from "./users.validation.js";
import type { SettingsResponse,ChangePasswordResponse } from "./users.types.js";
import bcrypt from "bcrypt";
import { SALT_ROUNDS } from "../auth/auth.service.js";


export const updateGeneralSettingsServices = async (
  userId: string,
  data: GeneralSettingsInput
): Promise<SettingsResponse> => {
  const user = await User.findById(userId);

  if (!user) {
    throw new Error("User not found.");
  }

  // Update only the fields provided in the request.
  if (data.name !== undefined) {
    user.name = data.name;
  }

  if (data.timezone !== undefined) {
    user.timezone = data.timezone;
  }

  if (data.skills !== undefined) {
    user.skills = data.skills;
  }

  // Update individual settings without overwriting other preferences.
  if (data.settings?.theme !== undefined) {
    user.settings.theme = data.settings.theme;
  }

  if (data.settings?.emailReminders !== undefined) {
    user.settings.emailReminders = data.settings.emailReminders;
  }

  await user.save();

  return {
    status: "success",
    message: "General settings updated successfully.",
    data: {
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        timezone: user.timezone,
        skills: user.skills,
        settings: {
          theme: user.settings.theme,
          emailReminders: user.settings.emailReminders,
        },
      },
    },
  };
};

export const changePasswordService = async (
  userId: string,
  input: ChangePasswordInput
): Promise<ChangePasswordResponse> => {

const user = await User.findById(userId).select("+passwordHash");

  if (!user) {
    throw new Error("User not found.");
  }

  const isCurrentPasswordValid = await bcrypt.compare(
    input.currentPassword,
    user.passwordHash
  );

  if (!isCurrentPasswordValid) {
    throw new Error("Current password is incorrect.");
  }

  const newPasswordHash = await bcrypt.hash(
    input.newPassword,
    SALT_ROUNDS
  );

  user.passwordHash = newPasswordHash;
  user.passwordChangedAt = new Date();
  
  await user.save();

  return {
    status: "success",
    message: "Password changed successfully.please log in",
  };

}
