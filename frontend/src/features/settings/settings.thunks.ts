import { createAsyncThunk } from "@reduxjs/toolkit";

import { updateSettings,changePassword } from "./settings.service";

import type {
  UpdateSettingsPayload,
  SettingsResponse,
  ChangePasswordPayload,
  ChangePasswordResponse,
} from "./settings.types";

export const updateSettingsThunk = createAsyncThunk<
  SettingsResponse,
  UpdateSettingsPayload,
  { rejectValue: string }
>(
  "settings/updateSettings",
  async (payload, { rejectWithValue }) => {
    try {
      return await updateSettings(payload);
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : "Failed to update settings.";

      return rejectWithValue(message);
    }
  }
);


import { isAxiosError } from "axios";

export const changePasswordThunk = createAsyncThunk<
  ChangePasswordResponse,
  ChangePasswordPayload,
  { rejectValue: string }
>(
  "settings/changePassword",
  async (payload, { rejectWithValue }) => {
    try {
      return await changePassword(payload);
    } catch (error: unknown) {
      let message = "Failed to change password.";

      if (isAxiosError<{ message?: string }>(error)) {
        message =
          error.response?.data?.message ??
          error.message ??
          message;
      } else if (error instanceof Error) {
        message = error.message;
      }

      return rejectWithValue(message);
    }
  }
);