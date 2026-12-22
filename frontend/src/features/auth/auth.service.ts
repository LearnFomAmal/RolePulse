import api from "../../lib/axios";
import type {
  AuthUser,
  LoginCredentials,
  RegisterCredentials,
  RegisterResult,
  ResetPasswordCredentials,
  VerifyResetOtpCredentials,
} from "./auth.types";
import type {
  VerifyEmailCredentials,
} from "./auth.types";

export const loginUser = async (
  credentials: LoginCredentials
): Promise<AuthUser> => {
  const response = await api.post<{
    success: boolean;
    message: string;
    data: {
      user: AuthUser;
    };
  }>("/auth/login", credentials);

  return response.data.data.user;
};

export const registerUser = async (
  credentials: RegisterCredentials
): Promise<RegisterResult> => {
  const response = await api.post<{
    success: boolean;
    message: string;
    data: RegisterResult;
  }>("/auth/register", credentials);

  return response.data.data;
};

export const verifyEmail = async (
  credentials: VerifyEmailCredentials
): Promise<string> => {
  const response = await api.post<{
    success: boolean;
    message: string;
  }>("/auth/verify-email", credentials);

  return response.data.message;
};

export const resendVerificationOtp = async (
  email: string
): Promise<string> => {
  const response = await api.post<{
    success: boolean;
    message: string;
  }>("/auth/resend-verification", { email });

  return response.data.message;
};

export const forgotPassword = async (email: string): Promise<string> => {
  const response = await api.post<{
    success: boolean;
    message: string;
  }>("/auth/forgot-password", { email });

  return response.data.message;
};

export const verifyResetOtp = async (
  credentials: VerifyResetOtpCredentials
): Promise<string> => {
  const response = await api.post<{
    success: boolean;
    message: string;
  }>("/auth/verify-reset-otp", credentials);

  return response.data.message;
};

export const resendResetOtp = async (
  email: string
): Promise<string> => {
  const response = await api.post<{
    success: boolean;
    message: string;
  }>("/auth/resend-reset-otp", { email });

  return response.data.message;
};



export const resetPassword = async (
  credentials: ResetPasswordCredentials
): Promise<string> => {
  const response = await api.post<{
    success: boolean;
    message: string;
  }>("/auth/reset-password", credentials);

  return response.data.message;
};

export const logoutUser = async (): Promise<string> => {
  const response = await api.post<{
    success: boolean;
    message: string;
  }>("/auth/logout");

  return response.data.message;
};

export const getCurrentUser = async (): Promise<AuthUser> => {
  const response = await api.get<{
    success: boolean;
    user: AuthUser;
  }>("/auth/me");

  return response.data.user;
};