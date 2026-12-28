
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import SettingsCard from "./SettingsCard";
import { useNavigate } from "react-router";
import { toast } from "react-hot-toast";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { changePasswordThunk } from "../../features/settings/settings.thunks";
import { changePasswordSchema } from "../../features/settings/settings.schemas";
import { clearSession } from "../../features/auth/auth.slice";

function ChangePasswordSection() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const dispatch = useAppDispatch();
const navigate = useNavigate();

const isLoading = useAppSelector(
  (state) => state.settings.isLoading
);

const handleChangePassword = async () => {
  const result = changePasswordSchema.safeParse({
    currentPassword,
    newPassword,
    confirmPassword,
  });

  if (!result.success) {
    toast.error(result.error.issues[0]?.message ?? "Invalid password.");
    return;
  }

  try {
    await dispatch(
      changePasswordThunk({
        currentPassword: result.data.currentPassword,
        newPassword: result.data.newPassword,
      })
    ).unwrap();

    toast.success("Password changed successfully. Please log in again.");

    dispatch(clearSession());

    navigate("/login", { replace: true });
  } catch (error) {
    toast.error(
      typeof error === "string" ? error : "Failed to change password."
    );
  }
};

  return (
    <SettingsCard
      title="Security"
      description="Change your password to keep your account secure."
    >
      <form
        onSubmit={(event) => {
  event.preventDefault();
  void handleChangePassword();
}}
        className="max-w-lg space-y-4"
      >
        <div>
          <label className="mb-2 block text-sm font-medium text-gray-700">
            Current password
          </label>
          <div className="relative">
            <input
              type={showCurrent ? "text" : "password"}
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              className="w-full rounded-lg border border-gray-200 px-4 py-3 pr-12 text-sm outline-none focus:border-[#006D77] focus:ring-2 focus:ring-[#006D77]/10"
              placeholder="Enter current password"
            />
            <button
              type="button"
              onClick={() => setShowCurrent((previous) => !previous)}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400"
              aria-label="Toggle current password visibility"
            >
              {showCurrent ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium text-gray-700">
            New password
          </label>
          <div className="relative">
            <input
              type={showNew ? "text" : "password"}
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              className="w-full rounded-lg border border-gray-200 px-4 py-3 pr-12 text-sm outline-none focus:border-[#006D77] focus:ring-2 focus:ring-[#006D77]/10"
              placeholder="Enter new password"
            />
            <button
              type="button"
              onClick={() => setShowNew((previous) => !previous)}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400"
              aria-label="Toggle new password visibility"
            >
              {showNew ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium text-gray-700">
            Confirm new password
          </label>
          <div className="relative">
            <input
              type={showConfirm ? "text" : "password"}
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              className="w-full rounded-lg border border-gray-200 px-4 py-3 pr-12 text-sm outline-none focus:border-[#006D77] focus:ring-2 focus:ring-[#006D77]/10"
              placeholder="Confirm new password"
            />
            <button
              type="button"
              onClick={() => setShowConfirm((previous) => !previous)}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400"
              aria-label="Toggle confirm password visibility"
            >
              {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>

        <button
  type="submit"
  disabled={isLoading}
  className="rounded-lg bg-[#006D77] px-5 py-3 text-sm font-medium text-white transition hover:bg-[#00565E] disabled:cursor-not-allowed disabled:opacity-60"
>
  {isLoading ? "Updating..." : "Update password"}
</button>
      </form>
    </SettingsCard>
  );
}

export default ChangePasswordSection;
