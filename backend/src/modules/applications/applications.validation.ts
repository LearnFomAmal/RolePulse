import { Types } from "mongoose";
import { z } from "zod";
import {
  APPLICATION_STAGES,
  JOB_SOURCES,
  WORK_TYPES,
  type ApplicationStage,
} from "./applications.types.js";
import {
  MAX_APPLICATION_NOTE_CONTENT_LENGTH,
  MAX_JOB_DESCRIPTION_LENGTH,
} from "./applications.model.js";

const stageSchema = z.enum(APPLICATION_STAGES);
const workTypeSchema = z.enum(WORK_TYPES);
const jobSourceSchema = z.enum(JOB_SOURCES);
const wholeCurrencyAmountSchema = z.number().int().nonnegative();
const nonnegativeNumberSchema = z.number().nonnegative();

const dateInputSchema = z
  .string()
  .datetime({ offset: true })
  .transform((value) => new Date(value));

const objectIdSchema = z.string().regex(/^[\da-fA-F]{24}$/, "Invalid ObjectId.");

export const APPLICATION_STAGE_TRANSITIONS = {
  wishlist: ["applied", "declined"],
  applied: ["wishlist", "oa", "interview", "offer", "declined", "rejected"],
  oa: ["applied", "interview", "offer", "declined", "rejected"],
  interview: ["applied", "oa", "offer", "declined", "rejected"],
  offer: ["applied", "oa", "interview", "accepted", "declined", "rejected"],
  accepted: [],
  declined: [],
  rejected: [],
} as const satisfies Record<ApplicationStage, readonly ApplicationStage[]>;

export const TERMINAL_APPLICATION_STAGES = [
  "accepted",
  "declined",
  "rejected",
] as const satisfies readonly ApplicationStage[];

export const isTerminalApplicationStage = (
  stage: ApplicationStage
): boolean =>
  (TERMINAL_APPLICATION_STAGES as readonly ApplicationStage[]).includes(stage);

const STAGE_ORDER: Record<ApplicationStage, number> = {
  wishlist: 0,
  applied: 1,
  oa: 2,
  interview: 3,
  offer: 4,
  accepted: 5,
  declined: 6,
  rejected: 7,
};

export const isBackwardStageTransition = (
  fromStage: ApplicationStage,
  toStage: ApplicationStage
): boolean => STAGE_ORDER[toStage] < STAGE_ORDER[fromStage];

export const isAllowedApplicationStageTransition = (
  fromStage: ApplicationStage,
  toStage: ApplicationStage
): boolean =>
  (APPLICATION_STAGE_TRANSITIONS[fromStage] as readonly ApplicationStage[]).includes(
    toStage
  );

const offerSchema = z
  .object({
    fixedPay: wholeCurrencyAmountSchema.optional(),
    variablePay: wholeCurrencyAmountSchema.optional(),
    joiningBonus: wholeCurrencyAmountSchema.optional(),
    noticePeriodDays: z.number().int().nonnegative().optional(),
    joiningDate: dateInputSchema.optional(),
    notes: z.string().max(2_000).optional(),
  })
  .strict();

const createFieldsSchema = z
  .object({
    company: z.string().trim().min(1).max(200),
    jobTitle: z.string().trim().min(1).max(200),
    jobLink: z.string().trim().max(2_048).optional(),
    location: z.string().trim().max(200).optional(),
    workType: workTypeSchema.optional(),
    source: jobSourceSchema.optional(),
    salaryMin: wholeCurrencyAmountSchema.optional(),
    salaryMax: wholeCurrencyAmountSchema.optional(),
    salaryCurrency: z.string().trim().regex(/^[A-Za-z]{3}$/).transform((value) => value.toUpperCase()).optional(),
    experienceYearsMin: nonnegativeNumberSchema.optional(),
    jobDescription: z.string().max(MAX_JOB_DESCRIPTION_LENGTH).optional(),
    stage: stageSchema.default("wishlist"),
    appliedAt: dateInputSchema.nullable().optional(),
    resumeId: objectIdSchema.nullable().optional(),
    offer: offerSchema.optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (
      value.salaryMin !== undefined &&
      value.salaryMax !== undefined &&
      value.salaryMax < value.salaryMin
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["salaryMax"],
        message: "Maximum salary cannot be lower than minimum salary.",
      });
    }
  });

export const createApplicationSchema = createFieldsSchema;
export type CreateApplicationInput = z.infer<typeof createApplicationSchema>;

export const updateApplicationSchema = z
  .object({
    company: z.string().trim().min(1).max(200).optional(),
    jobTitle: z.string().trim().min(1).max(200).optional(),
    jobLink: z.string().trim().max(2_048).optional(),
    location: z.string().trim().max(200).optional(),
    workType: workTypeSchema.optional(),
    source: jobSourceSchema.optional(),
    salaryMin: wholeCurrencyAmountSchema.optional(),
    salaryMax: wholeCurrencyAmountSchema.optional(),
    salaryCurrency: z.string().trim().regex(/^[A-Za-z]{3}$/).transform((value) => value.toUpperCase()).optional(),
    experienceYearsMin: nonnegativeNumberSchema.optional(),
    jobDescription: z.string().max(MAX_JOB_DESCRIPTION_LENGTH).optional(),
    appliedAt: dateInputSchema.nullable().optional(),
    resumeId: objectIdSchema.nullable().optional(),
    offer: offerSchema.partial().nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one editable field must be provided.",
  });

export type UpdateApplicationInput = z.infer<typeof updateApplicationSchema>;

export const moveApplicationStageSchema = z
  .object({
    toStage: stageSchema,
    expectedVersion: z.number().int().nonnegative(),
    note: z.string().trim().min(1).max(1_000).optional(),
    reopen: z.boolean().optional(),
  })
  .strict();

export type MoveApplicationStageInput = z.infer<
  typeof moveApplicationStageSchema
>;

export const reorderApplicationsSchema = z
  .object({
    stage: stageSchema,
    orderedApplicationIds: z
      .array(objectIdSchema.transform((id) => new Types.ObjectId(id))),
    expectedBoardVersion: z.number().int().nonnegative(),
  })
  .strict()
  .superRefine((value, ctx) => {
    const ids = value.orderedApplicationIds.map((id) => id.toString());
    if (new Set(ids).size !== ids.length) {
      ctx.addIssue({
        code: "custom",
        path: ["orderedApplicationIds"],
        message: "Application IDs must not be duplicated.",
      });
    }
  });

export type ReorderApplicationsInput = z.infer<
  typeof reorderApplicationsSchema
>;

const stageFilterSchema = z.preprocess(
  (value) =>
    typeof value === "string"
      ? value.split(",").map((stage) => stage.trim())
      : value,
  z.array(stageSchema).min(1).max(APPLICATION_STAGES.length).optional()
);

export const listApplicationsQuerySchema = z
  .object({
    q: z.string().trim().min(1).max(100).optional(),
    stage: stageFilterSchema,
    workType: workTypeSchema.optional(),
    source: jobSourceSchema.optional(),
    appliedFrom: dateInputSchema.optional(),
    appliedTo: dateInputSchema.optional(),
    archived: z.enum(["true", "false"]).default("false").transform((value) => value === "true"),
    sort: z.enum(["position", "appliedAt", "createdAt", "updatedAt"]).default("position"),
    direction: z.enum(["asc", "desc"]).default("asc"),
    limit: z.coerce.number().int().min(1).max(100).default(25),
    cursor: z.string().max(2_048).optional(),
  })
  .strict()
  .refine(
    (value) =>
      value.appliedFrom === undefined ||
      value.appliedTo === undefined ||
      value.appliedFrom <= value.appliedTo,
    {
      path: ["appliedTo"],
      message: "appliedTo must be on or after appliedFrom.",
    }
  );

export type ListApplicationsQuery = z.infer<typeof listApplicationsQuerySchema>;

export const historyQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(100).default(25),
    cursor: z.string().max(2_048).optional(),
  })
  .strict();

export type HistoryQuery = z.infer<typeof historyQuerySchema>;

export const applicationIdSchema = z
  .string()
  .regex(/^[\da-fA-F]{24}$/, "Invalid application ID.")
  .transform((value) => new Types.ObjectId(value));

export const linkApplicationResumeSchema = z
  .object({
    resumeId: objectIdSchema
      .transform((value) => new Types.ObjectId(value))
      .nullable(),
  })
  .strict();
export type LinkApplicationResumeInput = z.infer<typeof linkApplicationResumeSchema>;

export const embeddedApplicationItemIdSchema = z
  .string()
  .regex(/^[\da-fA-F]{24}$/, "Invalid embedded item ID.")
  .transform((value) => new Types.ObjectId(value));

export const createApplicationNoteSchema = z
  .object({
    content: z
      .string()
      .trim()
      .min(1, "Note content is required.")
      .max(MAX_APPLICATION_NOTE_CONTENT_LENGTH),
  })
  .strict();

const linkedinUrlSchema = z
  .string()
  .trim()
  .url("Provide a valid LinkedIn URL.")
  .refine((value) => {
    const url = new URL(value);
    return (
      (url.protocol === "https:" || url.protocol === "http:") &&
      (url.hostname === "linkedin.com" || url.hostname.endsWith(".linkedin.com"))
    );
  }, "URL must use the LinkedIn domain.");

export const createApplicationContactSchema = z
  .object({
    name: z.string().trim().min(1, "Contact name is required."),
    role: z.string().trim().optional(),
    email: z.string().trim().email("Provide a valid email address.").optional(),
    phone: z.string().trim().optional(),
    linkedinUrl: linkedinUrlSchema.optional(),
  })
  .strict();

export type CreateApplicationNoteInput = z.infer<typeof createApplicationNoteSchema>;
export type CreateApplicationContactInput = z.infer<typeof createApplicationContactSchema>;

