import { useLocation, Link } from "react-router";
import { useState } from "react";
import { MailCheck } from "lucide-react";

import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import { useNavigate } from "react-router";
import toast from "react-hot-toast";

import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { clearAuthError } from "../../features/auth/auth.slice";
import { verifyEmailThunk } from "../../features/auth/auth.thunks";
import { resendVerificationThunk } from "../../features/auth/auth.thunks";

function VerifyEmailPage() {
  const location = useLocation();

  const email = location.state?.email ?? "";

  const [otp, setOtp] = useState("");

  const dispatch = useAppDispatch();
const navigate = useNavigate();

const { isLoading, error } = useAppSelector(
  (state) => state.auth
);

  const handleSubmit = async (
  event: React.FormEvent<HTMLFormElement>
) => {
  event.preventDefault();

  if (!email) {
    toast.error("Please register again to verify your email.");
    navigate("/register");
    return;
  }

  dispatch(clearAuthError());

  const result = await dispatch(
    verifyEmailThunk({ email, otp })
  );

  if (verifyEmailThunk.fulfilled.match(result)) {
    toast.success(result.payload);
    navigate("/login", { replace: true });
  }
};

const handleResendOtp = async () => {
  if (!email) {
    toast.error("Please register again.");
    navigate("/register");
    return;
  }

  dispatch(clearAuthError());

  const result = await dispatch(resendVerificationThunk(email));

  if (resendVerificationThunk.fulfilled.match(result)) {
    toast.success(result.payload);
  }
};

  return (
    <div className="rounded-2xl border border-[#23434c] bg-[#0b252e]/95 p-7 shadow-2xl shadow-black/30 sm:p-9">
      <div className="mb-7 flex justify-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-cyan-500/10">
          <MailCheck className="h-8 w-8 text-cyan-400" />
        </div>
      </div>

      <div className="mb-8 text-center">
        <h2 className="text-2xl font-bold tracking-tight text-white">
          Verify your email
        </h2>

        <p className="mt-3 text-sm leading-relaxed text-gray-400">
          We've sent a verification code to
        </p>

        <p className="mt-1 break-all text-sm font-semibold text-cyan-400">
          {email || "your email address"}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Input
          id="otp"
          label="Verification code"
          type="text"
          inputMode="numeric"
          placeholder="Enter your 6-digit OTP"
          maxLength={6}
          value={otp}
          onChange={(event) =>
            setOtp(event.target.value.replace(/\D/g, ""))
          }
        />
       {error && (
  <div
    role="alert"
    className="rounded-lg border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400"
  >
    {error}
  </div>
)}

        <Button
  type="submit"
  disabled={otp.length !== 6}
  isLoading={isLoading}
>
  Verify email
</Button>

<button
  type="button"
  onClick={handleResendOtp}
  disabled={isLoading}
  className="w-full text-sm font-medium text-cyan-400 transition-colors hover:text-cyan-300 disabled:opacity-50"
>
  Resend verification code
</button>

      </form>

      <div className="mt-8 border-t border-[#23434c] pt-6 text-center">
        <Link
          to="/login"
          className="text-sm font-medium text-cyan-400 transition-colors hover:text-cyan-300"
        >
          Back to login
        </Link>
      </div>
    </div>
  );
}

export default VerifyEmailPage;