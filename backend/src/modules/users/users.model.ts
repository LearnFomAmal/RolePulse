
import { Schema, model, type HydratedDocument } from "mongoose";

// Allowed user roles
export const USER_ROLES = ["user", "admin"] as const;
export type UserRole = (typeof USER_ROLES)[number];

// Allowed themes
export const THEMES = ["light", "dark", "system"] as const;
export type Theme = (typeof THEMES)[number];

// Settings structure
interface IUserSettings {
  theme: Theme;
  emailReminders: boolean;
}

// User structure
export interface IUser {
  name: string;
  email: string;
  passwordHash: string;
  emailVerifiedAt: Date | null;
  isBlocked: boolean;
  role: UserRole;
  timezone: string;
  proExpiresAt: Date | null;
  passwordChangedAt: Date | null;
  skills: string[];
  settings: IUserSettings;
  createdAt: Date;
  updatedAt: Date;
}

export type UserDocument = HydratedDocument<IUser>;

// Settings schema
const settingsSchema = new Schema<IUserSettings>(
  {
    theme: {
      type: String,
      enum: THEMES,
      default: "system",
    },
    emailReminders: {
      type: Boolean,
      default: true,
    },
  },
  {
    _id: false,
  }
);

// User schema
const userSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    passwordHash: {
      type: String,
      required: true,
      select: false,
    },

    emailVerifiedAt: {
      type: Date,
      default: null,
    },

    isBlocked: {
      type: Boolean,
      default: false,
    },

    role: {
      type: String,
      enum: USER_ROLES,
      default: "user",
    },

    timezone: {
      type: String,
      default: "UTC",
    },

    proExpiresAt: {
      type: Date,
      default: null,
    },

    passwordChangedAt: {
      type: Date,
      default: null,
    },

    skills: {
      type: [String],
      default: [],
      validate: {
        validator: (skills: string[]) => skills.length <= 50,
        message: "A user can have a maximum of 50 skills.",
      },
    },

    settings: {
      type: settingsSchema,
      default: () => ({}),
    },
  },
  {
    timestamps: true,
  }
);

const User = model<IUser>("User", userSchema);

export default User;
