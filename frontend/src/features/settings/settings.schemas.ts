
import { z } from "zod";

export const updateSettingsSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),

  timezone: z.string().min(1).optional(),

  skills: z
    .array(z.string().trim().min(1))
    .max(50)
    .optional(),

  settings: z
    .object({
      theme: z.enum(["light", "dark", "system"]).optional(),
      emailReminders: z.boolean().optional(),
    })
    .optional(),
}).strict();

export type UpdateSettingsFormData = z.infer<
  typeof updateSettingsSchema
>;


export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required."),
    newPassword: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .max(72, "Password cannot exceed 72 characters."),
    confirmPassword: z.string().min(1, "Please confirm your password."),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: "New password must be different from current password.",
    path: ["newPassword"],
  });

export type ChangePasswordFormData = z.infer<
  typeof changePasswordSchema
>;

