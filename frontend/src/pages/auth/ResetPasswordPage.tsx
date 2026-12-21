
import { useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "react-hot-toast";

import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { clearAuthError } from "../../features/auth/auth.slice";
import { resetPasswordThunk } from "../../features/auth/auth.thunks";
import {
  resetPasswordSchema,
  type ResetPasswordFormValues,
} from "../../features/auth/auth.schemas";

import Button from "../../components/ui/Button";
import PasswordInput from "../../components/ui/PasswordInput";

function ResetPasswordPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();

  const email = location.state?.email as string | undefined;
  const otp = location.state?.otp as string | undefined;

  const { isLoading, error } = useAppSelector(
    (state) => state.auth
  );

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
  });

  useEffect(() => {
    if (!email || !otp) {
      navigate("/forgot-password", { replace: true });
    }
  }, [email, otp, navigate]);

  const onSubmit = async (values: ResetPasswordFormValues) => {
    if (!email || !otp) return;

    dispatch(clearAuthError());

    const result = await dispatch(
      resetPasswordThunk({
        email,
        otp,
        newPassword: values.newPassword,
      })
    );

    if (resetPasswordThunk.fulfilled.match(result)) {
      toast.success(result.payload);
      navigate("/login", { replace: true });
    }
  };

  if (!email || !otp) {
    return null;
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-cyan-400/10 bg-[#0b2730]/90 p-6 shadow-2xl shadow-black/20 sm:p-8">
      <div className="mb-7">
        <p className="mb-2 text-sm font-medium text-cyan-400">
          PASSWORD RECOVERY
        </p>

        <h1 className="text-2xl font-bold text-white">
          Create new password
        </h1>

        <p className="mt-2 text-sm leading-6 text-slate-400">
          Choose a strong password for your RolePulse account.
        </p>

        <p className="mt-2 break-all text-sm font-medium text-cyan-300">
          {email}
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        <PasswordInput
         id="password"
          label="New password"
          placeholder="Enter your new password"
          error={errors.newPassword?.message}
          {...register("newPassword")}
        />

        <PasswordInput
         id="password"
          label="Confirm new password"
          placeholder="Re-enter your new password"
          error={errors.confirmPassword?.message}
          {...register("confirmPassword")}
        />

        {error && (
          <p className="text-sm text-red-400">{error}</p>
        )}

        <Button type="submit" isLoading={isLoading}>
          Reset Password
        </Button>
      </form>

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

export default ResetPasswordPage;
