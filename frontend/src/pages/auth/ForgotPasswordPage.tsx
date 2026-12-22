import { Link, useNavigate } from "react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Mail } from "lucide-react";
import { toast } from "react-hot-toast";

import Input from "../../components/ui/Input";
import Button from "../../components/ui/Button";

import {
  forgotPasswordSchema,
  type ForgotPasswordFormValues,
} from "../../features/auth/auth.schemas";

import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { clearAuthError } from "../../features/auth/auth.slice";
import { forgotPasswordThunk } from "../../features/auth/auth.thunks";

function ForgotPasswordPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const { error, isLoading } = useAppSelector((state) => state.auth);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: {
      email: "",
    },
  });

  const onSubmit = async (values: ForgotPasswordFormValues) => {
    dispatch(clearAuthError());

    const result = await dispatch(forgotPasswordThunk(values.email));

    if (forgotPasswordThunk.fulfilled.match(result)) {
      toast.success(result.payload);

      navigate("/verify-reset-otp", {
        state: { email: values.email },
      });
    }
  };

  return (
    <div className="rounded-2xl border border-[#E2E8E9] bg-[#FAF9F]/95 p-7 text-[#042129] shadow-2xl shadow-black/30 sm:p-9">
      <div className="mb-7 flex justify-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-[#006D77]/15 bg-[#006D77]/10">
          <Mail className="h-8 w-8 text-[#006D77]" />
        </div>
      </div>

      <div className="mb-8 text-center">
        <h2 className="text-2xl font-bold tracking-tight text-[#042129]">
          Forgot password?
        </h2>

        <p className="mt-3 text-sm leading-relaxed text-[#64748B]">
          Enter your registered email address. We&apos;ll send you a password
          reset code.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <Input
          id="email"
          label="Email address"
          type="email"
          placeholder="Enter your email"
          autoComplete="email"
          {...register("email")}
          error={errors.email?.message}
        />

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-500/25 bg-red-500/10 px-4 py-3 text-sm text-red-600"
          >
            {error}
          </div>
        )}

        <Button type="submit" isLoading={isLoading}>
          Send OTP
        </Button>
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

export default ForgotPasswordPage;