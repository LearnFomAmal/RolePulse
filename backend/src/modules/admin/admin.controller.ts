import type { RequestHandler } from "express";
import { getAdminStats, getAdminUsers, setUserBlocked } from "./admin.service.js";
import type { AdminUserQuery, BlockUserBody } from "./admin.validation.js";

export const getStats: RequestHandler = async (_req, res) => {
  try {
    const stats = await getAdminStats();
    res.status(200).json({ status: "success", data: { stats } });
  } catch (error) {
    console.error("Get admin stats error:", error);
    res.status(500).json({ status: "error", message: "Something went wrong while loading admin statistics." });
  }
};

export const listUsers: RequestHandler = async (_req, res) => {
  try {
    const query = res.locals.validatedQuery as AdminUserQuery;
    res.status(200).json(await getAdminUsers(query));
  } catch (error) {
    console.error("List admin users error:", error);
    res.status(500).json({ status: "error", message: "Something went wrong while loading users." });
  }
};

export const updateUserBlock: RequestHandler = async (req, res) => {
  try {
    const { id } = res.locals.validatedParams as { id: string };
    const { isBlocked } = req.body as BlockUserBody;
    const user = await setUserBlocked(id, isBlocked);

    if (!user) {
      res.status(404).json({ status: "error", message: "User not found." });
      return;
    }

    res.status(200).json({
      status: "success",
      message: isBlocked ? "User blocked successfully." : "User unblocked successfully.",
      data: {
        user: {
          _id: user._id.toString(),
          name: user.name,
          email: user.email,
          emailVerifiedAt: user.emailVerifiedAt,
          isBlocked: user.isBlocked,
          createdAt: user.createdAt,
        },
      },
    });
  } catch (error) {
    console.error("Update user block status error:", error);
    res.status(500).json({ status: "error", message: "Something went wrong while updating the user." });
  }
};
