
export type Theme = "light" | "dark" | "system";

export interface UpdateSettingsPayload {
  name?: string;
  timezone?: string;
  skills?: string[];
  settings?: {
    theme?: Theme;
    emailReminders?: boolean;
  };
}

export interface SettingsResponse {
  status: "success";
  message: string;
  data: {
    user: {
      id: string;
      name: string;
      email: string;
      timezone: string;
      skills: string[];
      settings: {
        theme: Theme;
        emailReminders: boolean;
      };
    };
  };
}


export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export interface ChangePasswordResponse {
  status: "success";
  message: string;
}

