import { Types } from "mongoose";
import { z } from "zod";

const objectIdSchema = z
  .string()
  .regex(/^[\da-fA-F]{24}$/, "Invalid ObjectId.")
  .transform((value) => new Types.ObjectId(value));

export const resumeIdSchema = objectIdSchema;

export const createResumeSchema = z
  .object({
    title: z.string().trim().min(1, "Resume title is required.").max(200),
  })
  .strict();

export type CreateResumeInput = z.infer<typeof createResumeSchema>;
