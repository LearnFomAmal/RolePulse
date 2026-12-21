import { Link } from "react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Mail } from "lucide-react";

import Input from "../../components/ui/Input";
import Button from "../../components/ui/Button";

import {
  forgotPasswordSchema,
  type ForgotPasswordFormValues,
} from "../../features/auth/auth.schemas";


import { useNavigate } from "react-router";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { clearAuthError } from "../../features/auth/auth.slice";
import { forgotPasswordThunk } from "../../features/auth/auth.thunks";
import { toast } from "react-hot-toast";


function ForgotPasswordPage() {

    const dispatch = useAppDispatch();
const navigate = useNavigate();

const { isLoading, error } = useAppSelector(
  (state) => state.auth
);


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

  const result = await dispatch(
    forgotPasswordThunk(values.email)
  );

  if (forgotPasswordThunk.fulfilled.match(result)) {
    toast.success(result.payload);

    navigate("/verify-reset-otp", {
      state: { email: values.email },
    });
  }
};

  return (
    <div className="rounded-2xl border border-[#23434c] bg-[#0b252e]/95 p-7 shadow-2xl shadow-black/30 sm:p-9">
      <div className="mb-7 flex justify-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-cyan-500/10">
          <Mail className="h-8 w-8 text-cyan-400" />
        </div>
      </div>

      <div className="mb-8 text-center">
        <h2 className="text-2xl font-bold tracking-tight text-white">
          Forgot password?
        </h2>

        <p className="mt-3 text-sm leading-relaxed text-gray-400">
          Enter your registered email address. We'll send you
          a password reset code.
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
    <p className="mt-2 text-sm text-red-400">
      {error}
    </p>
    )}
        <Button type="submit">
          Send OTP
        </Button>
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

export default ForgotPasswordPage;