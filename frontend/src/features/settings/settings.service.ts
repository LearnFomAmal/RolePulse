import api from "../../lib/axios";

import type {
  UpdateSettingsPayload,
  SettingsResponse,
   ChangePasswordPayload,
  ChangePasswordResponse,
} from "./settings.types";

export const updateSettings = async (
  payload: UpdateSettingsPayload
): Promise<SettingsResponse> => {
  const response = await api.patch<SettingsResponse>(
    "/users/me",
    payload
  );

  return response.data;
};


export const changePassword = async (
  payload: ChangePasswordPayload
): Promise<ChangePasswordResponse> => {
  const response = await api.patch<ChangePasswordResponse>(
    "/users/me/change-password",
    payload
  );

  return response.data;
};