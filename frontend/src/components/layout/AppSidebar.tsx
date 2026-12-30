import { NavLink, useNavigate } from "react-router";
import { toast } from "react-hot-toast";
import { LayoutDashboard, BriefcaseBusiness, CalendarDays, FileText, Settings, LogOut, ShieldCheck } from "lucide-react";

import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { logoutThunk } from "../../features/auth/auth.thunks";

function AppSidebar() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const isLoading = useAppSelector(
    (state) => state.auth.isLoading
  );
  const isAdmin = useAppSelector((state) => state.auth.user?.role === "admin");

  const handleLogout = async () => {
    const result = await dispatch(logoutThunk());

    if (logoutThunk.fulfilled.match(result)) {
      toast.success("Logged out successfully.");
      navigate("/login", { replace: true });
    }
  };

  return (
    <aside className="sticky top-0 z-20 flex h-auto w-full shrink-0 flex-wrap items-center border-b border-gray-100 bg-white p-3 sm:p-4 md:h-screen md:w-64 md:flex-nowrap md:flex-col md:items-stretch md:border-b-0 md:border-r md:p-5">
      {/* Branding */}
      <div className="mr-auto flex items-center gap-2 md:mb-10 md:mr-0 md:gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#006D77] text-xl font-bold text-white">
          R
        </div>

        <span className="text-xl font-bold text-gray-900">
          RolePulse
        </span>
      </div>

      {/* Navigation */}
      <nav className="order-3 mt-2 flex w-full flex-1 items-center justify-around gap-1 md:order-none md:mt-0 md:block">
        <NavLink
          to="/dashboard"
          className={({ isActive }) =>
            `flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors sm:gap-3 sm:px-4 md:py-3 ${
              isActive ? "bg-[#E6F1F1] text-[#006D77]" : "text-gray-600 hover:bg-gray-50"
            }`
          }
        >
          <LayoutDashboard size={19} />
          Dashboard
        </NavLink>
        {isAdmin && <NavLink
          to="/admin"
          className={({ isActive }) =>
            `flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors sm:gap-3 sm:px-4 md:py-3 ${
              isActive ? "bg-[#E6F1F1] text-[#006D77]" : "text-gray-600 hover:bg-gray-50"
            }`
          }
        >
          <ShieldCheck size={19} />
          Admin
        </NavLink>}
        <NavLink
          to="/applications"
          className={({ isActive }) =>
            `flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors sm:gap-3 sm:px-4 md:py-3 ${
              isActive
                ? "bg-[#E6F1F1] text-[#006D77]"
                : "text-gray-600 hover:bg-gray-50"
            }`
          }
        >
          <BriefcaseBusiness size={19} />
          Applications
        </NavLink>
        <NavLink
          to="/calendar"
          className={({ isActive }) =>
            `flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors sm:gap-3 sm:px-4 md:py-3 ${
              isActive ? "bg-[#E6F1F1] text-[#006D77]" : "text-gray-600 hover:bg-gray-50"
            }`
          }
        >
          <CalendarDays size={19} />
          Calendar
        </NavLink>
        <NavLink
          to="/resumes"
          className={({ isActive }) =>
            `flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors sm:gap-3 sm:px-4 md:py-3 ${
              isActive ? "bg-[#E6F1F1] text-[#006D77]" : "text-gray-600 hover:bg-gray-50"
            }`
          }
        >
          <FileText size={19} />
          Resumes
        </NavLink>
        <NavLink
          to="/settings"
          className={({ isActive }) =>
            `flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors sm:gap-3 sm:px-4 md:py-3 ${
              isActive
                ? "bg-[#E6F1F1] text-[#006D77]"
                : "text-gray-600 hover:bg-gray-50"
            }`
          }
        >
          <Settings size={19} />
          Settings
        </NavLink>
      </nav>

      {/* Logout */}
      <button
        type="button"
        onClick={handleLogout}
        disabled={isLoading}
        className="order-2 flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-gray-600 transition-colors hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-50 sm:px-4 md:order-none md:py-3"
      >
        <LogOut size={19} />
        {isLoading ? "Logging out..." : "Logout"}
      </button>
    </aside>
  );
}

export default AppSidebar;
