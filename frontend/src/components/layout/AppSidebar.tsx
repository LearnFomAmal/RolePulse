import { NavLink, useNavigate } from "react-router";
import { toast } from "react-hot-toast";
import { Settings, LogOut } from "lucide-react";

import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { logoutThunk } from "../../features/auth/auth.thunks";

function AppSidebar() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const isLoading = useAppSelector(
    (state) => state.auth.isLoading
  );

  const handleLogout = async () => {
    const result = await dispatch(logoutThunk());

    if (logoutThunk.fulfilled.match(result)) {
      toast.success("Logged out successfully.");
      navigate("/login", { replace: true });
    }
  };

  return (
    <aside className="sticky top-0 flex h-screen w-64 shrink-0 flex-col border-r border-gray-100 bg-white p-5">
      {/* Branding */}
      <div className="mb-10 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#006D77] text-xl font-bold text-white">
          R
        </div>

        <span className="text-xl font-bold text-gray-900">
          RolePulse
        </span>
      </div>

      {/* Navigation */}
      <nav className="flex-1">
        <NavLink
          to="/settings"
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium transition-colors ${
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
        className="flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium text-gray-600 transition-colors hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <LogOut size={19} />
        {isLoading ? "Logging out..." : "Logout"}
      </button>
    </aside>
  );
}

export default AppSidebar;
