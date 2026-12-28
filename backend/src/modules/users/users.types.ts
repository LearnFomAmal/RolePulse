import type { IUser } from "./users.model.js";

export type SettingsResponse = {
  status: "success";
  message: string;
  data: {
    user: Pick<
      IUser,
      | "name"
      | "email"
      | "timezone"
      | "skills"
      | "settings"
    > & {
      id: string;
    };
  };
};

export type ChangePasswordResponse = {
  status: "success";
  message: string;
};

