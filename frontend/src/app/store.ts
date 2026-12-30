import { configureStore } from "@reduxjs/toolkit";
import authReducer from "../features/auth/auth.slice";
import settingsReducer from "../features/settings/settings.slice";
import applicationsReducer from "../features/applications/applications.slice";
import resumesReducer from "../features/resumes/resumes.slice";
import eventsReducer from "../features/events/events.slice";
import notificationsReducer from "../features/notifications/notifications.slice";
import adminReducer from "../features/admin/admin.slice";


export const store = configureStore({
  reducer: {
    auth: authReducer,
    settings: settingsReducer,
    applications: applicationsReducer,
    resumes: resumesReducer,
    events: eventsReducer,
    notifications: notificationsReducer,
    admin: adminReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;

export type AppDispatch = typeof store.dispatch;
