import { createAsyncThunk } from "@reduxjs/toolkit";
import axios from "axios";
import type {
    ResetPasswordCredentials,
  VerifyEmailCredentials,
  VerifyResetOtpCredentials,
} from "./auth.types";

import type { AuthUser, LoginCredentials } from "./auth.types";

import type {
  RegisterCredentials,
  RegisterResult,
} from "./auth.types";

import { 
resetPassword,
getCurrentUser,
forgotPassword,
verifyResetOtp,
resendResetOtp,
resendVerificationOtp,
registerUser ,
loginUser ,
logoutUser ,
verifyEmail
} from "./auth.service";


export const loginThunk = createAsyncThunk<
  AuthUser,
  LoginCredentials,
  { rejectValue: string }
>(
  "auth/login",
  async (credentials, { rejectWithValue }) => {
    try {
      const user = await loginUser(credentials);

      return user;
    } catch (error) {
      if (axios.isAxiosError<{ message?: string }>(error)) {
        return rejectWithValue(
          error.response?.data?.message ?? "Login failed."
        );
      }

      return rejectWithValue("Something went wrong.");
    }
  }
);

export const registerThunk = createAsyncThunk<
  RegisterResult,
  RegisterCredentials,
  { rejectValue: string }
>(
  "auth/register",
  async (credentials, { rejectWithValue }) => {
    try {
      const result = await registerUser(credentials);
      return result;
    } catch (error) {
      if (axios.isAxiosError<{ message?: string }>(error)) {
        return rejectWithValue(
          error.response?.data?.message ?? "Registration failed."
        );
      }

      return rejectWithValue("Something went wrong.");
    }
  }
);

export const verifyEmailThunk = createAsyncThunk<
  string,
  VerifyEmailCredentials,
  { rejectValue: string }
>(
  "auth/verifyEmail",
  async (credentials, { rejectWithValue }) => {
    try {
      const message = await verifyEmail(credentials);
      return message;
    } catch (error) {
      if (axios.isAxiosError<{ message?: string }>(error)) {
        return rejectWithValue(
          error.response?.data?.message ??
            "Email verification failed."
        );
      }

      return rejectWithValue("Something went wrong.");
    }
  }
);
export const resendVerificationThunk = createAsyncThunk<
  string,
  string,
  { rejectValue: string }
>(
  "auth/resendVerification",
  async (email, { rejectWithValue }) => {
    try {
      const message = await resendVerificationOtp(email);
      return message;
    } catch (error) {
      if (axios.isAxiosError<{ message?: string }>(error)) {
        return rejectWithValue(
          error.response?.data?.message ??
            "Unable to resend verification code."
        );
      }

      return rejectWithValue("Something went wrong.");
    }
  }
);


export const forgotPasswordThunk = createAsyncThunk<
  string,
  string,
  { rejectValue: string }
>(
  "auth/forgotPassword",
  async (email, { rejectWithValue }) => {
    try {
      return await forgotPassword(email);
    } catch (error) {
      if (axios.isAxiosError<{ message?: string }>(error)) {
        return rejectWithValue(
          error.response?.data?.message ??
            "Unable to request password reset."
        );
      }

      return rejectWithValue("Something went wrong.");
    }
  }
);

export const verifyResetOtpThunk = createAsyncThunk<
  string,
  VerifyResetOtpCredentials,
  { rejectValue: string }
>(
  "auth/verifyResetOtp",
  async (credentials, { rejectWithValue }) => {
    try {
      return await verifyResetOtp(credentials);
    } catch (error) {
      if (axios.isAxiosError<{ message?: string }>(error)) {
        return rejectWithValue(
          error.response?.data?.message ??
            "OTP verification failed."
        );
      }

      return rejectWithValue("Something went wrong.");
    }
  }
);

export const resendResetOtpThunk = createAsyncThunk<
  string,
  string,
  { rejectValue: string }
>(
  "auth/resendResetOtp",
  async (email, { rejectWithValue }) => {
    try {
      return await resendResetOtp(email);
    } catch (error) {
      if (axios.isAxiosError<{ message?: string }>(error)) {
        return rejectWithValue(
          error.response?.data?.message ??
            "Unable to resend OTP."
        );
      }

      return rejectWithValue("Something went wrong.");
    }
  }
);


export const resetPasswordThunk = createAsyncThunk<
  string,
  ResetPasswordCredentials,
  { rejectValue: string }
>(
  "auth/resetPassword",
  async (credentials, { rejectWithValue }) => {
    try {
      return await resetPassword(credentials);
    } catch (error) {
      if (axios.isAxiosError<{ message?: string }>(error)) {
        return rejectWithValue(
          error.response?.data?.message ??
            "Unable to reset your password."
        );
      }

      return rejectWithValue("Something went wrong.");
    }
  }
);


export const logoutThunk = createAsyncThunk<
  string,
  void,
  { rejectValue: string }
>(
  "auth/logout",
  async (_, { rejectWithValue }) => {
    try {
      return await logoutUser();
    } catch (error) {
      if (axios.isAxiosError<{ message?: string }>(error)) {
        return rejectWithValue(
          error.response?.data?.message ?? "Logout failed."
        );
      }

      return rejectWithValue("Something went wrong.");
    }
  }
);

interface AuthCheckError {
  message: string;
  status: number | null;
}

export const getCurrentUserThunk = createAsyncThunk<
  AuthUser,
  void,
  { rejectValue: AuthCheckError }
>(
  "auth/getCurrentUser",
  async (_, { rejectWithValue }) => {
    try {
      return await getCurrentUser();
    } catch (error) {
      if (axios.isAxiosError<{ message?: string }>(error)) {
        return rejectWithValue({
          message:
            error.response?.data?.message ??
            "Unable to verify your session.",
          status: error.response?.status ?? null,
        });
      }

      return rejectWithValue({
        message: "Something went wrong while checking your session.",
        status: null,
      });
    }
  }
);