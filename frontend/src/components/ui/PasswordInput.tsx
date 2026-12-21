import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

import Input from "./Input";

interface PasswordInputProps {
  label: string;
  id: string;
  placeholder?: string;
  error?: string;
  name?: string;
  autoComplete?: string;
  onChange?: React.ChangeEventHandler<HTMLInputElement>;
  onBlur?: React.FocusEventHandler<HTMLInputElement>;
  ref?: React.Ref<HTMLInputElement>;
}

function PasswordInput({
  label,
  id,
  placeholder,
  error,
  name,
  autoComplete,
  onChange,
  onBlur,
  ref,
}: PasswordInputProps) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="relative">
      <Input
        ref={ref}
        id={id}
        label={label}
        name={name}
        type={showPassword ? "text" : "password"}
        placeholder={placeholder}
        autoComplete={autoComplete}
        error={error}
        onChange={onChange}
        onBlur={onBlur}
        className="pr-12"
      />

      <button
        type="button"
        onClick={() => setShowPassword((previous) => !previous)}
        className="absolute right-4 top-[38px] text-gray-400 hover:text-white"
        aria-label={showPassword ? "Hide password" : "Show password"}
      >
        {showPassword ? (
          <EyeOff size={20} />
        ) : (
          <Eye size={20} />
        )}
      </button>
    </div>
  );
}

export default PasswordInput;