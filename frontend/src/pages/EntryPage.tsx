
import { useNavigate } from "react-router";
import { toast } from "react-hot-toast";

import { useAppDispatch, useAppSelector } from "../app/hooks";
import { logoutThunk } from "../features/auth/auth.thunks";
import Button from "../components/ui/Button";

function EntryPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const { user, isLoading } = useAppSelector(
    (state) => state.auth
  );

  const handleLogout = async () => {
    const result = await dispatch(logoutThunk());

    if (logoutThunk.fulfilled.match(result)) {
      toast.success("Logged out successfully.");
      navigate("/login", { replace: true });
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#061b22] px-4">
      <div className="w-full max-w-lg rounded-2xl border border-cyan-400/10 bg-[#0b2730] p-8 text-center shadow-2xl shadow-black/20 sm:p-10">
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-cyan-400/10 text-3xl font-bold text-cyan-400">
          R
        </div>

        <p className="mb-2 text-sm font-semibold tracking-widest text-cyan-400">
          ROLEPULSE
        </p>

        <h1 className="text-3xl font-bold text-white">
          Welcome, {user?.name || "User"}!
        </h1>

        <p className="mt-3 text-sm leading-6 text-slate-400">
          You've successfully logged in to RolePulse.
          Your job search journey starts here.
        </p>

        <div className="mt-8 rounded-xl border border-slate-700 bg-[#071d25] p-4 text-left">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Account email
          </p>

          <p className="mt-2 break-all text-sm font-medium text-white">
            {user?.email}
          </p>
        </div>

        <div className="mt-8">
          <Button
            type="button"
            onClick={handleLogout}
            isLoading={isLoading}
          >
            Logout
          </Button>
        </div>
      </div>
    </div>
  );
}

export default EntryPage;
