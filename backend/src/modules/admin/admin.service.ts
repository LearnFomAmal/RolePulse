import User from "../users/users.model.js";
import type { AdminUserQuery } from "./admin.validation.js";
import type { AdminUserListResponse, AdminUserSummary } from "./admin.types.js";

const safeUserProjection = {
  _id: 1,
  name: 1,
  email: 1,
  emailVerifiedAt: 1,
  isBlocked: 1,
  createdAt: 1,
} as const;

const escapeRegex = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const getAdminStats = async () => {
  const [stats] = await User.aggregate<{
    totalUsers: number;
    verifiedUsers: number;
    unverifiedUsers: number;
    blockedUsers: number;
    activeUsers: number;
  }>([
    { $match: { role: "user" } },
    {
      $group: {
        _id: null,
        totalUsers: { $sum: 1 },
        verifiedUsers: {
          $sum: { $cond: [{ $ne: [{ $ifNull: ["$emailVerifiedAt", null] }, null] }, 1, 0] },
        },
        unverifiedUsers: {
          $sum: { $cond: [{ $eq: [{ $ifNull: ["$emailVerifiedAt", null] }, null] }, 1, 0] },
        },
        blockedUsers: { $sum: { $cond: [{ $eq: ["$isBlocked", true] }, 1, 0] } },
        activeUsers: {
          $sum: {
            $cond: [{ $ne: [{ $ifNull: ["$isBlocked", false] }, true] }, 1, 0],
          },
        },
      },
    },
    { $project: { _id: 0 } },
  ]);

  return stats ?? {
    totalUsers: 0,
    verifiedUsers: 0,
    unverifiedUsers: 0,
    blockedUsers: 0,
    activeUsers: 0,
  };
};

export const getAdminUsers = async (
  query: AdminUserQuery
): Promise<AdminUserListResponse> => {
  const filter: { role: "user"; $or?: Array<Record<string, RegExp>> } = {
    role: "user",
  };

  if (query.search) {
    const search = new RegExp(escapeRegex(query.search), "i");
    filter.$or = [{ name: search }, { email: search }];
  }

  const skip = (query.page - 1) * query.limit;
  const [users, total] = await Promise.all([
    User.find(filter)
      .select(safeUserProjection)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(query.limit)
      .lean(),
    User.countDocuments(filter),
  ]);

  return {
    status: "success",
    data: {
      users: users.map((user) => ({
        _id: user._id.toString(),
        name: user.name,
        email: user.email,
        emailVerifiedAt: user.emailVerifiedAt,
        isBlocked: user.isBlocked,
        createdAt: user.createdAt,
      })) as AdminUserSummary[],
      page: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    },
  };
};

export const setUserBlocked = async (userId: string, isBlocked: boolean) =>
  User.findOneAndUpdate(
    { _id: userId, role: "user" },
    { $set: { isBlocked } },
    { returnDocument: "after", projection: safeUserProjection, runValidators: true }
  ).lean();
