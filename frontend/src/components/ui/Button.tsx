import type { ButtonHTMLAttributes, ReactNode } from "react";
import { LoaderCircle } from "lucide-react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  isLoading?: boolean;
}

function Button({
  children,
  isLoading = false,
  disabled,
  className,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      disabled={disabled || isLoading}
      className={`flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-3 text-sm font-semibold text-[#042129] shadow-lg shadow-cyan-500/10 transition-all duration-200 hover:bg-cyan-400 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 ${className ?? ""}`}
    >
      {isLoading ? (
        <>
          <LoaderCircle className="h-5 w-5 animate-spin" />
          Please wait...
        </>
      ) : (
        children
      )}
    </button>
  );
}

export default Button;