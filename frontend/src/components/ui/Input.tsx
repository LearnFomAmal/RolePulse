import type { InputHTMLAttributes, Ref } from "react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  ref?: Ref<HTMLInputElement>;
}

function Input({ label, error, id, className, ...props }: InputProps) {
  return (
    <div className="w-full space-y-2">
      <label
        htmlFor={id}
        className="block text-sm font-medium text-[#042129]"
      >
        {label}
      </label>

      <input
        id={id}
        {...props}
        className={`w-full rounded-lg border bg-[#FAF9F] px-4 py-3 text-sm text-[#042129] outline-none transition-all duration-200 placeholder:text-[#64748B] focus:ring-2 ${
          error
            ? "border-red-500 focus:border-red-500 focus:ring-red-500/20"
            : "border-[#CBD5D7] focus:border-[#006D77] focus:ring-[#006D77]/20"
        } ${className ?? ""}`}
      />

      {error && (
        <p className="text-xs font-medium text-red-500">
          {error}
        </p>
      )}
    </div>
  );
}

export default Input;