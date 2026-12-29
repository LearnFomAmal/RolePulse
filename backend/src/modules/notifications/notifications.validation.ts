import { Types } from "mongoose";
import { z } from "zod";

export const listNotificationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
}).strict();
export type ListNotificationsQuery = z.infer<typeof listNotificationsQuerySchema>;

export const notificationIdParamsSchema = z.object({
  id: z.string().regex(/^[\da-fA-F]{24}$/, "Invalid notification ID.").transform((value) => new Types.ObjectId(value)),
}).strict();
