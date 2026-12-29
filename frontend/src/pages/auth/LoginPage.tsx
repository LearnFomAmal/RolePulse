import { Link } from "react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "react-hot-toast";
import { useNavigate } from "react-router";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { clearAuthError } from "../../features/auth/auth.slice";
import Input from "../../components/ui/Input";
import PasswordInput from "../../components/ui/PasswordInput";
import Button from "../../components/ui/Button";

import { loginSchema } from "../../features/auth/auth.schemas";
import type { LoginFormValues } from "../../features/auth/auth.schemas";
import { loginThunk } from "../../features/auth/auth.thunks";

function LoginPage() {
  const dispatch = useAppDispatch();
 const navigate = useNavigate();
  const { isLoading, error } = useAppSelector(
    (state) => state.auth
  );

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

 const onSubmit = async (values: LoginFormValues) => {
  dispatch(clearAuthError());

  const result = await dispatch(loginThunk(values));

  if (loginThunk.fulfilled.match(result)) {
    toast.success("Login successful.");
    navigate("/dashboard", { replace: true });
  }
};

  return (
    <div className="rounded-2xl border border-[#FAF9F6] bg-[#FAF9F]/95 p-7 shadow-2xl shadow-black/30 sm:p-9">

      {/* Heading */}
      <div className="mb-8">
        <h2 className="text-2xl font-bold tracking-tight">
          Welcome back
        </h2>

        <p className="mt-2 text-sm leading-relaxed text-gray-500">
          Sign in to continue to your RolePulse account.
        </p>
      </div>

      {/* Login form */}
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-6"
      >
        <Input
          id="email"
          label="Email address"
          type="email"
          placeholder="Enter your email"
          autoComplete="email"
          {...register("email")}
          error={errors.email?.message}
        />

        <div className="space-y-3">
          <PasswordInput
            id="password"
            label="Password"
            placeholder="Enter your password"
            autoComplete="current-password"
            {...register("password")}
            error={errors.password?.message}
          />

          <div className="flex justify-end">
            <Link
              to="/forgot-password"
              className="text-sm font-medium text-[#006D77] transition-colors hover:text-[#005860]"
            >
              Forgot password?
            </Link>
          </div>
        </div>

        {/* Backend error */}
        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400"
          >
            {error}
          </div>
        )}

        <Button type="submit" isLoading={isLoading}>
          Sign in
        </Button>
      </form>

      {/* Register link */}
      <div className="mt-8 border-t border-[#23434c] pt-6 text-center">
        <p className="text-sm text-gray-400">
          Don't have an account?{" "}
          <Link
            to="/register"
            className="font-semibold text-[#006D77] transition-colors hover:text-[#005860]"
          >
            Create account
          </Link>
        </p>
      </div>

    </div>
  );
}

export default LoginPage;
