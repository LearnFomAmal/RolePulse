export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: "user" | "admin";
  emailVerifiedAt: string | null;
  timezone: string;
}

export type LoginCredentials = {
    email: string;
    password: string;
}

export interface RegisterCredentials {
  name: string;
  email: string;
  password: string;
}

export interface RegisterResult {
  userId: string;
  name: string;
  email: string;
  emailVerificationRequired: boolean;
}

export interface VerifyEmailCredentials {
  email: string;
  otp: string;
}

export interface VerifyEmailResult {
  message: string;
}


export interface ForgotPasswordCredentials {
  email: string;
}

export interface VerifyResetOtpCredentials {
  email: string;
  otp: string;
}

export interface ResetPasswordCredentials {
  email: string;
  otp: string;
  newPassword: string;
}
