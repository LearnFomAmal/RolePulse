import { Link, useNavigate } from "react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import Input from "../../components/ui/Input";
import PasswordInput from "../../components/ui/PasswordInput";
import Button from "../../components/ui/Button";

import {
  registerSchema,
  type RegisterFormValues,
} from "../../features/auth/auth.schemas";

import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { registerThunk } from "../../features/auth/auth.thunks";
import { clearAuthError } from "../../features/auth/auth.slice";

function RegisterPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const { isLoading, error } = useAppSelector((state) => state.auth);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  const onSubmit = async (values: RegisterFormValues) => {
    dispatch(clearAuthError());

    const result = await dispatch(
      registerThunk({
        name: values.name,
        email: values.email,
        password: values.password,
      })
    );

    if (registerThunk.fulfilled.match(result)) {
      navigate("/verify-email", {
        state: {
          email: result.payload.email,
        },
      });
    }
  };

  return (
    <div className="rounded-2xl border border-[#E2E8E9] bg-[#FAF9F]/95 p-7 text-[#042129] shadow-2xl shadow-black/30 sm:p-9">
      <div className="mb-7">
        <h2 className="text-2xl font-bold tracking-tight text-[#042129]">
          Create your account
        </h2>

        <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
          Start organizing your job search with RolePulse.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        <Input
          id="name"
          label="Full name"
          placeholder="Enter your full name"
          autoComplete="name"
          {...register("name")}
          error={errors.name?.message}
        />

        <Input
          id="email"
          label="Email address"
          type="email"
          placeholder="Enter your email"
          autoComplete="email"
          {...register("email")}
          error={errors.email?.message}
        />

        <PasswordInput
          id="password"
          label="Password"
          placeholder="Create a password"
          autoComplete="new-password"
          {...register("password")}
          error={errors.password?.message}
        />

        <PasswordInput
          id="confirmPassword"
          label="Confirm password"
          placeholder="Enter your password again"
          autoComplete="new-password"
          {...register("confirmPassword")}
          error={errors.confirmPassword?.message}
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
          Create account
        </Button>
      </form>

      <div className="mt-7 border-t border-[#E2E8E9] pt-6 text-center">
        <p className="text-sm text-[#64748B]">
          Already have an account?{" "}
          <Link
            to="/login"
            className="font-semibold text-[#006D77] transition-colors hover:text-[#005860]"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

export default RegisterPage;