import { useEffect, useState } from "react";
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

  const { isLoading, error } = useAppSelector((state) => state.auth);

  const [otp, setOtp] = useState("");
  const [isResending, setIsResending] = useState(false);

  useEffect(() => {
    if (!email) {
      navigate("/forgot-password", { replace: true });
    }
  }, [email, navigate]);

  if (!email) {
    return null;
  }

  const handleVerify = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (otp.length !== 6) {
      toast.error("Please enter the six-digit OTP.");
      return;
    }

    dispatch(clearAuthError());

    const result = await dispatch(verifyResetOtpThunk({ email, otp }));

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
    <div className="w-full max-w-md rounded-2xl border border-[#E2E8E9] bg-[#FAF9F]/95 p-6 text-[#042129] shadow-2xl shadow-black/30 sm:p-8">
      <div className="mb-7">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#006D77]">
          Password recovery
        </p>

        <h1 className="text-2xl font-bold tracking-tight text-[#042129]">
          Verify your OTP
        </h1>

        <p className="mt-2 text-sm leading-6 text-[#64748B]">
          Enter the six-digit verification code sent to:
        </p>

        <p className="mt-1 break-all text-sm font-semibold text-[#006D77]">
          {email}
        </p>
      </div>

      <form onSubmit={handleVerify} className="space-y-5">
        <div>
          <label
            htmlFor="otp"
            className="mb-2 block text-sm font-medium text-[#042129]"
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
            className="w-full rounded-lg border border-[#CBD5D7] bg-[#FAF9F6] px-4 py-3 text-center text-xl font-semibold tracking-[0.5em] text-[#042129] outline-none transition-all duration-200 placeholder:text-[#94A3B8] focus:border-[#006D77] focus:ring-2 focus:ring-[#006D77]/20"
          />
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-500/25 bg-red-500/10 px-4 py-3 text-sm text-red-600"
          >
            {error}
          </div>
        )}

        <Button type="submit" isLoading={isLoading}>
          Verify OTP
        </Button>
      </form>

      <div className="mt-6 text-center">
        <p className="text-sm text-[#64748B]">
          Didn&apos;t receive the code?
        </p>

        <button
          type="button"
          onClick={handleResend}
          disabled={isLoading || isResending}
          className="mt-2 text-sm font-semibold text-[#006D77] transition-colors hover:text-[#005860] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isResending ? "Sending..." : "Resend OTP"}
        </button>
      </div>

      <div className="mt-6 border-t border-[#E2E8E9] pt-5 text-center">
        <Link
          to="/login"
          className="text-sm font-semibold text-[#006D77] transition-colors hover:text-[#005860]"
        >
          Back to login
        </Link>
      </div>
    </div>
  );
}

export default VerifyResetOtpPage;