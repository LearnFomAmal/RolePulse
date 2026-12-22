import { useLocation, Link, useNavigate } from "react-router";
import { useState } from "react";
import { MailCheck } from "lucide-react";
import toast from "react-hot-toast";

import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";

import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { clearAuthError } from "../../features/auth/auth.slice";
import {
  verifyEmailThunk,
  resendVerificationThunk,
} from "../../features/auth/auth.thunks";

function VerifyEmailPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();

  const email = location.state?.email ?? "";
  const [otp, setOtp] = useState("");

  const { isLoading, error } = useAppSelector((state) => state.auth);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!email) {
      toast.error("Please register again to verify your email.");
      navigate("/register");
      return;
    }

    dispatch(clearAuthError());

    const result = await dispatch(verifyEmailThunk({ email, otp }));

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
    <div className="rounded-2xl border border-[#E2E8E9] bg-[#FAF9F]/95 p-7 text-[#042129] shadow-2xl shadow-black/30 sm:p-9">
      <div className="mb-7 flex justify-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-[#006D77]/15 bg-[#006D77]/10">
          <MailCheck className="h-8 w-8 text-[#006D77]" />
        </div>
      </div>

      <div className="mb-8 text-center">
        <h2 className="text-2xl font-bold tracking-tight text-[#042129]">
          Verify your email
        </h2>

        <p className="mt-3 text-sm leading-relaxed text-[#64748B]">
          We&apos;ve sent a verification code to
        </p>

        <p className="mt-1 break-all text-sm font-semibold text-[#006D77]">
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
          onChange={(event) => setOtp(event.target.value.replace(/\D/g, ""))}
        />

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-500/25 bg-red-500/10 px-4 py-3 text-sm text-red-600"
          >
            {error}
          </div>
        )}

        <Button type="submit" disabled={otp.length !== 6} isLoading={isLoading}>
          Verify email
        </Button>

        <button
          type="button"
          onClick={handleResendOtp}
          disabled={isLoading}
          className="w-full text-sm font-semibold text-[#006D77] transition-colors hover:text-[#005860] disabled:opacity-50"
        >
          Resend verification code
        </button>
      </form>

      <div className="mt-8 border-t border-[#E2E8E9] pt-6 text-center">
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

export default VerifyEmailPage;