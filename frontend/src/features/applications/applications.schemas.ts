import { z } from "zod";
import { APPLICATION_STAGE_ORDER } from "./applications.types";

const optionalSelect = <T extends string>(values: readonly [T, ...T[]]) =>
  z.union([z.enum(values), z.literal("")]).transform((value) =>
    value === "" ? undefined : value
  );

export const applicationFormSchema = z
  .object({
    company: z.string().trim().min(1, "Company is required.").max(200),
    jobTitle: z.string().trim().min(1, "Job title is required.").max(200),
    stage: z.enum(APPLICATION_STAGE_ORDER).default("wishlist"),
    jobLink: z.string().trim().max(2_048).optional(),
    location: z.string().trim().max(200).optional(),
    workType: optionalSelect(["remote", "hybrid", "onsite"] as const),
    source: optionalSelect([
      "linkedin",
      "company_website",
      "referral",
      "recruiter",
      "job_board",
      "other",
    ] as const),
    salaryMin: z.number().int("Salary must be a whole number.").nonnegative().optional(),
    salaryMax: z.number().int("Salary must be a whole number.").nonnegative().optional(),
    salaryCurrency: z
      .string()
      .trim()
      .refine((value) => value === "" || /^[A-Za-z]{3}$/.test(value), {
        message: "Use a three-letter currency code, such as USD.",
      })
      .transform((value) => (value === "" ? undefined : value.toUpperCase())),
    experienceYearsMin: z.number().nonnegative().optional(),
    jobDescription: z.string().max(50_000).optional(),
    resumeId: z.string().optional().transform((value) => value || null),
  })
  .superRefine((value, context) => {
    if (
      value.salaryMin !== undefined &&
      value.salaryMax !== undefined &&
      value.salaryMax < value.salaryMin
    ) {
      context.addIssue({
        code: "custom",
        path: ["salaryMax"],
        message: "Maximum salary cannot be lower than minimum salary.",
      });
    }
  });

export type ApplicationFormInput = z.input<typeof applicationFormSchema>;
export type ApplicationFormValues = z.output<typeof applicationFormSchema>;
