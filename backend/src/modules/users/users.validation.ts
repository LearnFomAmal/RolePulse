
import { z } from "zod";


function isValidTimezone(timezone: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, {
      timeZone: timezone,
    });

    return true;
  } catch {
    return false;
  }
}


const themeSchema = z.enum(["light", "dark", "system"], {
  message: "Theme must be light, dark, or system.",
});

export const generalSettingsSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Name must contain at least 2 characters.")
      .max(50, "Name cannot exceed 50 characters.")
      .optional(),

    timezone: z
      .string()
      .trim()
      .min(1, "Timezone cannot be empty.")
      .max(100, "Timezone cannot exceed 100 characters.")
      .refine(isValidTimezone, "Invalid timezone.")
      .optional(),
      

    skills: z
      .array(
        z
          .string()
          .trim()
          .min(1, "Skill cannot be empty.")
          .max(50, "Skill cannot exceed 50 characters.")
      )
      .max(50, "You can add a maximum of 50 skills.")
       .superRefine((skills, ctx) => {
  const normalizedSkills = skills.map((skill) =>
    skill.toLowerCase()
  );

  if (new Set(normalizedSkills).size !== skills.length) {
    ctx.addIssue({
      code: "custom",
      message: "Duplicate skills are not allowed.",
    });
  }
})
      .optional(),
     

    settings: z
      .object({
        theme: themeSchema.optional(),
        emailReminders: z.boolean().optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .refine(
    (data) => Object.keys(data).length > 0,
    {
      message: "At least one field must be provided.",
    }
  );

export type GeneralSettingsInput = z.infer<
  typeof generalSettingsSchema
>;

export const changePasswordSchema = z.object({
  currentPassword: z
    .string()
    .min(8, "Current password must contain at least 8 characters.")
    .max(72, "Current password cannot exceed 72 characters."),

  newPassword: z
    .string()
    .min(8, "New password must contain at least 8 characters.")
    .max(72, "New password cannot exceed 72 characters."),
}).refine(
  (data) => data.currentPassword !== data.newPassword,
  {
    message: "New password must be different from current password.",
    path: ["newPassword"],
  }
);


export type ChangePasswordInput = z.infer<
  typeof changePasswordSchema
>;