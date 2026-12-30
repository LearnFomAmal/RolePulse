export interface AdminStats {
  totalUsers: number;
  verifiedUsers: number;
  unverifiedUsers: number;
  blockedUsers: number;
  activeUsers: number;
}

export interface AdminUser {
  _id: string;
  name: string;
  email: string;
  emailVerifiedAt: string | null;
  isBlocked: boolean;
  createdAt: string;
}

export interface AdminUserPage {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface AdminStatsResponse {
  status: "success";
  data: { stats: AdminStats };
}

export interface AdminUsersResponse {
  status: "success";
  data: { users: AdminUser[]; page: AdminUserPage };
}

export interface AdminUserResponse {
  status: "success";
  message: string;
  data: { user: AdminUser };
}

export interface AdminApiError {
  message: string;
  status: number | null;
}

export interface AdminUsersQuery {
  page: number;
  limit: number;
  search: string;
  force?: boolean;
}
