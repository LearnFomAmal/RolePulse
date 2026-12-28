import { createSlice } from "@reduxjs/toolkit";
import { updateSettingsThunk, changePasswordThunk  } from "./settings.thunks";

interface SettingsState {
  isLoading: boolean;
  error: string | null;
}

const initialState: SettingsState = {
  isLoading: false,
  error: null,
};

const settingsSlice = createSlice({
  name: "settings",
  initialState,
  reducers: {
    clearSettingsError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(updateSettingsThunk.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(updateSettingsThunk.fulfilled, (state) => {
        state.isLoading = false;
      })
      .addCase(updateSettingsThunk.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload ?? "Failed to update settings.";
      })

      .addCase(changePasswordThunk.pending, (state) => {
  state.isLoading = true;
  state.error = null;
})
.addCase(changePasswordThunk.fulfilled, (state) => {
  state.isLoading = false;
})
.addCase(changePasswordThunk.rejected, (state, action) => {
  state.isLoading = false;
  state.error = action.payload ?? "Failed to change password.";
});

  },
});

export const { clearSettingsError } = settingsSlice.actions;

export default settingsSlice.reducer;