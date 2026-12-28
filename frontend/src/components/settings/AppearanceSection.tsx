
import { Monitor, Sun, Moon } from "lucide-react";
import SettingsCard from "./SettingsCard";

export type Theme = "light" | "dark" | "system";

interface AppearanceSectionProps {
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
}

const themes: {
  value: Theme;
  label: string;
  description: string;
  icon: typeof Sun;
}[] = [
  {
    value: "light",
    label: "Light",
    description: "Use the light appearance.",
    icon: Sun,
  },
  {
    value: "dark",
    label: "Dark",
    description: "Use the dark appearance.",
    icon: Moon,
  },
  {
    value: "system",
    label: "System",
    description: "Follow your device settings.",
    icon: Monitor,
  },
];

function AppearanceSection({
  theme,
  onThemeChange,
}: AppearanceSectionProps) {
  return (
    <SettingsCard
      title="Appearance"
      description="Choose how RolePulse looks on your device."
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {themes.map((item) => {
          const Icon = item.icon;
          const isSelected = theme === item.value;

          return (
            <button
              key={item.value}
              type="button"
              onClick={() => onThemeChange(item.value)}
              className={`rounded-xl border p-4 text-left transition ${
                isSelected
                  ? "border-[#006D77] bg-[#E6F1F1]"
                  : "border-gray-200 hover:border-gray-300"
              }`}
            >
              <div className="mb-3 flex items-center justify-between">
                <Icon size={20} className="text-[#006D77}" />

                <span
                  className={`h-4 w-4 rounded-full border-2 ${
                    isSelected
                      ? "border-[#006D77] bg-[#006D77]"
                      : "border-gray-300"
                  }`}
                />
              </div>

              <p className="text-sm font-semibold text-gray-900">
                {item.label}
              </p>

              <p className="mt-1 text-xs text-gray-500">
                {item.description}
              </p>
            </button>
          );
        })}
      </div>
    </SettingsCard>
  );
}

export default AppearanceSection;
