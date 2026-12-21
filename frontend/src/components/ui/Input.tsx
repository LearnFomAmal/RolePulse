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
        className="block text-sm font-medium text-gray-200"
      >
        {label}
      </label>

      <input
        id={id}
        {...props}
        className={`w-full rounded-lg border bg-[#0b252e] px-4 py-3 text-sm text-white outline-none transition-all duration-200 placeholder:text-gray-500 focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/15 ${
          error
            ? "border-red-500 focus:border-red-500 focus:ring-red-500/15"
            : "border-[#25434b]"
        } ${className ?? ""}`}
      />

      {error && (
        <p className="text-xs font-medium text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}

export default Input;