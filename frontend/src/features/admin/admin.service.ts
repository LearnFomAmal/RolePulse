import api from "../../lib/axios";
import type {
  AdminStats,
  AdminStatsResponse,
  AdminUser,
  AdminUserPage,
  AdminUserResponse,
  AdminUsersQuery,
  AdminUsersResponse,
} from "./admin.types";

export const fetchAdminStats = async (): Promise<AdminStats> => {
  const response = await api.get<AdminStatsResponse>("/admin/stats");
  return response.data.data.stats;
};

export const fetchAdminUsers = async (
  query: AdminUsersQuery
): Promise<{ users: AdminUser[]; page: AdminUserPage }> => {
  const response = await api.get<AdminUsersResponse>("/admin/users", {
    params: { page: query.page, limit: query.limit, ...(query.search ? { search: query.search } : {}) },
  });
  return response.data.data;
};

export const setAdminUserBlocked = async (
  id: string,
  isBlocked: boolean
): Promise<AdminUser> => {
  const response = await api.patch<AdminUserResponse>(`/admin/users/${id}/block`, { isBlocked });
  return response.data.data.user;
};
