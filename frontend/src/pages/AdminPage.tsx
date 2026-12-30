import { useEffect, useState } from "react";
import { Activity, CheckCircle2, ChevronLeft, ChevronRight, CircleAlert, Clock3, LoaderCircle, LockKeyhole, Search, ShieldCheck, UsersRound } from "lucide-react";
import { toast } from "react-hot-toast";
import { useAppDispatch, useAppSelector } from "../app/hooks";
import ConfirmationDialog from "../components/applications/ConfirmationDialog";
import { fetchAdminStatsThunk, fetchAdminUsersThunk, setAdminUserBlockedThunk } from "../features/admin/admin.thunks";
import type { AdminUser } from "../features/admin/admin.types";
import { formatDate } from "../utils/dateTime";

const pageSize = 10;
const statCards = [
  { key: "totalUsers", label: "Total Users", icon: UsersRound, color: "text-[#006D77]", background: "bg-[#E6F1F1]" },
  { key: "verifiedUsers", label: "Verified Users", icon: ShieldCheck, color: "text-emerald-700", background: "bg-emerald-50" },
  { key: "unverifiedUsers", label: "Unverified Users", icon: Clock3, color: "text-amber-700", background: "bg-amber-50" },
  { key: "blockedUsers", label: "Blocked Users", icon: LockKeyhole, color: "text-red-700", background: "bg-red-50" },
  { key: "activeUsers", label: "Active Users", icon: Activity, color: "text-sky-700", background: "bg-sky-50" },
] as const;

function AdminPage() {
  const dispatch = useAppDispatch();
  const { stats, statsStatus, statsError, users, page, listStatus, listError, mutationStatus } = useAppSelector((state) => state.admin);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [userToChange, setUserToChange] = useState<AdminUser | null>(null);

  useEffect(() => {
    void dispatch(fetchAdminStatsThunk());
  }, [dispatch]);

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => window.clearTimeout(timeout);
  }, [search]);

  useEffect(() => {
    if (search.trim() !== debouncedSearch) return;
    void dispatch(fetchAdminUsersThunk({ page: currentPage, limit: pageSize, search: debouncedSearch }));
  }, [currentPage, debouncedSearch, dispatch, search]);

  const changeSearch = (value: string) => {
    setSearch(value);
    setCurrentPage(1);
  };

  const confirmStatusChange = async () => {
    if (!userToChange || mutationStatus === "loading") return;
    const isBlocked = !userToChange.isBlocked;
    try {
      await dispatch(setAdminUserBlockedThunk({ id: userToChange._id, isBlocked })).unwrap();
      setUserToChange(null);
      toast.success(isBlocked ? "User blocked successfully." : "User unblocked successfully.");
      void dispatch(fetchAdminStatsThunk(true));
    } catch (error) {
      const problem = error as { message?: string };
      toast.error(problem.message ?? "Could not update this user.");
    }
  };

  const retryUsers = () => {
    void dispatch(fetchAdminUsersThunk({ page: currentPage, limit: pageSize, search: debouncedSearch, force: true }));
  };
  const retryStats = () => { void dispatch(fetchAdminStatsThunk(true)); };
  const safeCurrentPage = page.totalPages === 0 ? 1 : Math.min(page.page, page.totalPages);

  return (
    <div className="mx-auto max-w-7xl space-y-7">
      <header>
        <p className="flex items-center gap-2 text-sm font-medium text-[#006D77]"><ShieldCheck size={16} aria-hidden="true" /> Platform administration</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">Admin Dashboard</h1>
        <p className="mt-1 text-sm text-gray-500">View platform activity and manage registered users.</p>
      </header>

      <section aria-label="User statistics" className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 xl:grid-cols-5">
        {statCards.map(({ key, label, icon: Icon, color, background }) => (
          <article key={key} className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-gray-500">{label}</span>
              <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${background} ${color}`}><Icon size={18} aria-hidden="true" /></span>
            </div>
            {statsStatus === "loading" && !stats ? <div className="mt-4 h-8 w-16 animate-pulse rounded bg-gray-100" role="status" aria-label={`Loading ${label.toLowerCase()}`} /> : stats ? <p className="mt-3 text-2xl font-bold text-gray-900">{stats[key].toLocaleString()}</p> : <div className="mt-3 flex items-center gap-2 text-sm text-red-700"><CircleAlert size={15} aria-hidden="true" />Unavailable</div>}
          </article>
        ))}
      </section>
      {statsStatus === "failed" && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert"><span>{statsError?.message ?? "Could not load user statistics."}</span><button type="button" onClick={retryStats} className="font-semibold underline">Try again</button></div>}

      <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-gray-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div><h2 className="text-lg font-semibold text-gray-900">User management</h2><p className="mt-0.5 text-sm text-gray-500">Search and manage normal user accounts.</p></div>
          <label className="relative block w-full sm:max-w-xs">
            <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden="true" />
            <span className="sr-only">Search users by name or email</span>
            <input value={search} onChange={(event) => changeSearch(event.target.value)} placeholder="Search name or email" className="w-full rounded-lg border border-gray-200 bg-white py-2.5 pl-9 pr-3 text-sm text-gray-800 outline-none transition focus:border-[#006D77] focus:ring-2 focus:ring-[#006D77]/10" />
          </label>
        </div>

        {listStatus === "loading" && users.length === 0 ? <div className="flex items-center justify-center gap-2 py-16 text-sm text-gray-500" role="status"><LoaderCircle size={17} className="animate-spin text-[#006D77]" aria-hidden="true" />Loading users…</div> : listStatus === "failed" && users.length === 0 ? <div className="py-12 text-center" role="alert"><p className="text-sm text-red-700">{listError?.message ?? "Could not load users."}</p><button type="button" onClick={retryUsers} className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-[#006D77] hover:underline"><Activity size={15} aria-hidden="true" />Try again</button></div> : users.length === 0 ? <div className="py-14 text-center"><UsersRound size={26} className="mx-auto text-gray-300" aria-hidden="true" /><p className="mt-3 text-sm font-medium text-gray-700">No users found</p><p className="mt-1 text-sm text-gray-500">Try another name or email search.</p></div> : <>
          {listStatus === "failed" && <div className="flex flex-wrap items-center justify-between gap-3 border-b border-red-100 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert"><span>{listError?.message ?? "Could not refresh users."}</span><button type="button" onClick={retryUsers} className="font-semibold underline">Try again</button></div>}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500"><tr><th className="px-5 py-3">User</th><th className="px-4 py-3">Verification</th><th className="px-4 py-3">Account Status</th><th className="px-4 py-3">Registered</th><th className="px-5 py-3 text-right">Action</th></tr></thead>
              <tbody className="divide-y divide-gray-100">
                {users.map((user) => <tr key={user._id} className={`transition-colors hover:bg-gray-50/70 ${listStatus === "loading" ? "opacity-60" : ""}`}>
                  <td className="px-5 py-4"><p className="font-semibold text-gray-900">{user.name}</p><p className="mt-0.5 text-xs text-gray-500">{user.email}</p></td>
                  <td className="px-4 py-4"><span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${user.emailVerifiedAt ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{user.emailVerifiedAt ? <><CheckCircle2 size={13} aria-hidden="true" />Verified</> : <><Clock3 size={13} aria-hidden="true" />Unverified</>}</span></td>
                  <td className="px-4 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-medium ${user.isBlocked ? "bg-red-50 text-red-700" : "bg-sky-50 text-sky-700"}`}>{user.isBlocked ? "Blocked" : "Active"}</span></td>
                  <td className="px-4 py-4 whitespace-nowrap text-gray-600">{formatDate(user.createdAt) ?? "Date unavailable"}</td>
                  <td className="px-5 py-4 text-right"><button type="button" onClick={() => setUserToChange(user)} disabled={mutationStatus === "loading"} className={`rounded-lg border px-3 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${user.isBlocked ? "border-gray-200 text-gray-700 hover:bg-gray-50" : "border-red-100 text-red-700 hover:bg-red-50"}`}>{user.isBlocked ? "Unblock" : "Block"}</button></td>
                </tr>)}
              </tbody>
            </table>
          </div>
          <footer className="flex flex-col gap-3 border-t border-gray-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <p className="text-xs text-gray-500">{page.total === 0 ? "0 users" : `${page.total.toLocaleString()} users · Page ${safeCurrentPage} of ${page.totalPages}`}</p>
            <div className="flex items-center gap-2 self-end sm:self-auto">
              <button type="button" onClick={() => setCurrentPage(Math.max(1, safeCurrentPage - 1))} disabled={safeCurrentPage <= 1 || listStatus === "loading"} className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"><ChevronLeft size={16} aria-hidden="true" />Previous</button>
              <button type="button" onClick={() => setCurrentPage(safeCurrentPage + 1)} disabled={page.totalPages === 0 || safeCurrentPage >= page.totalPages || listStatus === "loading"} className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40">Next<ChevronRight size={16} aria-hidden="true" /></button>
            </div>
          </footer>
        </>}
      </section>

      {userToChange && <ConfirmationDialog title={userToChange.isBlocked ? "Unblock this user?" : "Block this user?"} description={userToChange.isBlocked ? `${userToChange.name} will be able to access authenticated RolePulse endpoints again.` : `${userToChange.name} will no longer be able to access authenticated RolePulse endpoints.`} confirmLabel={userToChange.isBlocked ? "Unblock user" : "Block user"} destructive={!userToChange.isBlocked} busy={mutationStatus === "loading"} onCancel={() => setUserToChange(null)} onConfirm={confirmStatusChange} />}
    </div>
  );
}

export default AdminPage;
