import { configureStore } from "@reduxjs/toolkit";
import authReducer from "../features/auth/auth.slice";
import settingsReducer from "../features/settings/settings.slice";
import applicationsReducer from "../features/applications/applications.slice";
import resumesReducer from "../features/resumes/resumes.slice";


export const store = configureStore({
  reducer: {
    auth: authReducer,
    settings: settingsReducer,
    applications: applicationsReducer,
    resumes: resumesReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;

export type AppDispatch = typeof store.dispatch;
