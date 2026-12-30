export interface AdminUserSummary {
  _id: string;
  name: string;
  email: string;
  emailVerifiedAt: Date | null;
  isBlocked: boolean;
  createdAt: Date;
}

export interface AdminUserPage {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface AdminUserListResponse {
  status: "success";
  data: {
    users: AdminUserSummary[];
    page: AdminUserPage;
  };
}
