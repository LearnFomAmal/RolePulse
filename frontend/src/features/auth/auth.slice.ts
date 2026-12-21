import { createSlice } from "@reduxjs/toolkit";
import type { AuthUser, RegisterResult } from "./auth.types";
import {
  loginThunk,
  registerThunk,
  verifyEmailThunk,
  resendVerificationThunk,
  forgotPasswordThunk,
  verifyResetOtpThunk,
  resendResetOtpThunk,
 resetPasswordThunk, 
 logoutThunk
} from "./auth.thunks";

interface AuthState {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  registrationResult: RegisterResult | null;
}

const initialState: AuthState = {
  user: null,
  isAuthenticated: false,
  isLoading: false,
  error: null,
    registrationResult: null,
};

const authSlice = createSlice({
  name: "auth",
  initialState,

  reducers: {
    clearAuthError: (state) => {
      state.error = null;
    },
  },

  extraReducers: (builder) => {
    builder
      // Login request started
      .addCase(loginThunk.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })

      // Login successful
      .addCase(loginThunk.fulfilled, (state, action) => {
        state.isLoading = false;
        state.user = action.payload;
        state.isAuthenticated = true;
        state.error = null;
      })

      // Login failed
      .addCase(loginThunk.rejected, (state, action) => {
        state.isLoading = false;
        state.error =
          action.payload ?? "Login failed. Please try again.";
      })

    // Register request started
    .addCase(registerThunk.pending, (state) => {
  state.isLoading = true;
  state.error = null;
  state.registrationResult = null;
})
.addCase(registerThunk.fulfilled, (state, action) => {
  state.isLoading = false;
  state.registrationResult = action.payload;
  state.error = null;
})
.addCase(registerThunk.rejected, (state, action) => {
  state.isLoading = false;
  state.error =
    action.payload ?? "Registration failed. Please try again.";
})

.addCase(verifyEmailThunk.pending, (state) => {
  state.isLoading = true;
  state.error = null;
})
.addCase(verifyEmailThunk.fulfilled, (state) => {
  state.isLoading = false;
  state.error = null;
})
.addCase(verifyEmailThunk.rejected, (state, action) => {
  state.isLoading = false;
  state.error =
    action.payload ?? "Email verification failed. Please try again.";
})

.addCase(resendVerificationThunk.pending, (state) => {
  state.isLoading = true;
  state.error = null;
})
.addCase(resendVerificationThunk.fulfilled, (state) => {
  state.isLoading = false;
  state.error = null;
})
.addCase(resendVerificationThunk.rejected, (state, action) => {
  state.isLoading = false;
  state.error =
    action.payload ?? "Unable to resend verification code.";
})

.addCase(forgotPasswordThunk.pending, (state) => {
  state.isLoading = true;
  state.error = null;
})
.addCase(forgotPasswordThunk.fulfilled, (state) => {
  state.isLoading = false;
})
.addCase(forgotPasswordThunk.rejected, (state, action) => {
  state.isLoading = false;
  state.error = action.payload ?? "Unable to request password reset.";
})

 // Verify reset OTP
.addCase(verifyResetOtpThunk.pending, (state) => {
  state.isLoading = true;
  state.error = null;
})
.addCase(verifyResetOtpThunk.fulfilled, (state) => {
  state.isLoading = false;
})
.addCase(verifyResetOtpThunk.rejected, (state, action) => {
  state.isLoading = false;
  state.error = action.payload ?? "OTP verification failed.";
})

// Resend reset OTP
.addCase(resendResetOtpThunk.pending, (state) => {
  state.isLoading = true;
  state.error = null;
})
.addCase(resendResetOtpThunk.fulfilled, (state) => {
  state.isLoading = false;
})
.addCase(resendResetOtpThunk.rejected, (state, action) => {
  state.isLoading = false;
  state.error = action.payload ?? "Unable to resend OTP.";
})

.addCase(resetPasswordThunk.pending, (state) => {
  state.isLoading = true;
  state.error = null;
})
.addCase(resetPasswordThunk.fulfilled, (state) => {
  state.isLoading = false;
})
.addCase(resetPasswordThunk.rejected, (state, action) => {
  state.isLoading = false;
  state.error = action.payload ?? "Unable to reset your password.";
})

.addCase(logoutThunk.pending, (state) => {
  state.isLoading = true;
  state.error = null;
})
.addCase(logoutThunk.fulfilled, (state) => {
  state.isLoading = false;
  state.user = null;
  state.isAuthenticated = false;
  state.registrationResult = null;
  state.error = null;
})
.addCase(logoutThunk.rejected, (state, action) => {
  state.isLoading = false;
  state.error = action.payload ?? "Logout failed.";
})

  },
});

export const { clearAuthError } = authSlice.actions;

export default authSlice.reducer;