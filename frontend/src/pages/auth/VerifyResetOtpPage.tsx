
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { clearAuthError } from "../../features/auth/auth.slice";
import {
  verifyResetOtpThunk,
  resendResetOtpThunk,
} from "../../features/auth/auth.thunks";
import Button from "../../components/ui/Button";
import { toast } from "react-hot-toast";

function VerifyResetOtpPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();

  const email = location.state?.email as string | undefined;

  const { isLoading, error } = useAppSelector(
    (state) => state.auth
  );

  const [otp, setOtp] = useState("");
  const [isResending, setIsResending] = useState(false);

  if (!email) {
    navigate("/forgot-password", { replace: true });
    return null;
  }

  const handleVerify = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (otp.length !== 6) {
      toast.error("Please enter the six-digit OTP.");
      return;
    }

    dispatch(clearAuthError());

    const result = await dispatch(
      verifyResetOtpThunk({ email, otp })
    );

    if (verifyResetOtpThunk.fulfilled.match(result)) {
      toast.success(result.payload);

      navigate("/reset-password", {
        state: { email, otp },
      });
    }
  };

  const handleResend = async () => {
    dispatch(clearAuthError());
    setIsResending(true);

    const result = await dispatch(resendResetOtpThunk(email));

    setIsResending(false);

    if (resendResetOtpThunk.fulfilled.match(result)) {
      toast.success(result.payload);
      setOtp("");
    }
  };

  return (
    <div className="w-full max-w-md rounded-2xl border border-cyan-400/10 bg-[#0b2730]/90 p-6 shadow-2xl shadow-black/20 sm:p-8">
      <div className="mb-7">
        <p className="mb-2 text-sm font-medium text-cyan-400">
          PASSWORD RECOVERY
        </p>

        <h1 className="text-2xl font-bold text-white">
          Verify your OTP
        </h1>

        <p className="mt-2 text-sm leading-6 text-slate-400">
          Enter the six-digit verification code sent to:
        </p>

        <p className="mt-1 break-all text-sm font-semibold text-cyan-300">
          {email}
        </p>
      </div>

      <form onSubmit={handleVerify} className="space-y-5">
        <div>
          <label
            htmlFor="otp"
            className="mb-2 block text-sm font-medium text-slate-200"
          >
            Verification code
          </label>

          <input
            id="otp"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={otp}
            onChange={(event) =>
              setOtp(event.target.value.replace(/\D/g, ""))
            }
            placeholder="000000"
            className="w-full rounded-lg border border-slate-700 bg-[#071d25] px-4 py-3 text-center text-xl font-semibold tracking-[0.5em] text-white outline-none transition focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20"
          />
        </div>

        {error && (
          <p className="text-sm text-red-400">{error}</p>
        )}

        <Button type="submit" isLoading={isLoading}>
          Verify OTP
        </Button>
      </form>

      <div className="mt-6 text-center">
        <p className="text-sm text-slate-400">
          Didn't receive the code?
        </p>

        <button
          type="button"
          onClick={handleResend}
          disabled={isLoading || isResending}
          className="mt-2 text-sm font-semibold text-cyan-400 transition hover:text-cyan-300 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isResending ? "Sending..." : "Resend OTP"}
        </button>
      </div>

      <div className="mt-6 border-t border-slate-700/70 pt-5 text-center">
        <Link
          to="/login"
          className="text-sm font-medium text-slate-400 transition hover:text-cyan-400"
        >
          Back to login
        </Link>
      </div>
    </div>
  );
}

export default VerifyResetOtpPage;
