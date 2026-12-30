import { z } from "zod";

export const adminUserQuerySchema = z.object({
  page: z.coerce.number().int().positive().max(10_000).default(1),
  limit: z.coerce.number().int().positive().max(100).default(10),
  search: z.string().trim().max(200).optional(),
});

export const adminUserIdParamsSchema = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i, "Invalid user ID."),
});

export const blockUserBodySchema = z.object({
  isBlocked: z.boolean(),
}).strict();

export type AdminUserQuery = z.infer<typeof adminUserQuerySchema>;
export type BlockUserBody = z.infer<typeof blockUserBodySchema>;
