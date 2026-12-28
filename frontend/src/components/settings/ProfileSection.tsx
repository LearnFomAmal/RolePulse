
import { useAppSelector } from "../../app/hooks";
import SettingsCard from "./SettingsCard";

interface ProfileSectionProps {
  name: string;
  timezone: string;
  onNameChange: (value: string) => void;
  onTimezoneChange: (value: string) => void;
}

function ProfileSection({
  name,
  timezone,
  onNameChange,
  onTimezoneChange,
}: ProfileSectionProps) {
  const user = useAppSelector((state) => state.auth.user);

  const detectedTimezone =
    Intl.DateTimeFormat().resolvedOptions().timeZone;

  const timezoneList = (
    Intl as typeof Intl & {
      supportedValuesOf?: (key: "timeZone") => string[];
    }
  ).supportedValuesOf?.("timeZone") ?? [
    "Asia/Kolkata",
    "Asia/Dubai",
    "Asia/Singapore",
    "Asia/Tokyo",
    "Europe/London",
    "Europe/Paris",
    "America/New_York",
    "America/Los_Angeles",
    "Australia/Sydney",
    "UTC",
  ];

  return (
    <SettingsCard
      title="Profile information"
      description="Manage your personal account information."
    >
      <div className="space-y-5">
        <div>
          <label
            htmlFor="name"
            className="mb-2 block text-sm font-medium text-gray-700"
          >
            Full name
          </label>

          <input
            id="name"
            type="text"
            value={name}
            onChange={(e) => onNameChange(e.target.value)}
            placeholder="Enter your full name"
            className="w-full rounded-lg border border-gray-200 px-4 py-3 text-sm outline-none transition focus:border-[#006D77] focus:ring-2 focus:ring-[#006D77]/10"
          />
        </div>

        <div>
          <label
            htmlFor="email"
            className="mb-2 block text-sm font-medium text-gray-700"
          >
            Email address
          </label>

          <input
            id="email"
            type="email"
            value={user?.email ?? ""}
            readOnly
            className="w-full cursor-not-allowed rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-500 outline-none"
          />

          <p className="mt-2 text-xs text-gray-400">
            Your email address cannot be changed.
          </p>
        </div>

        <div>
          <label
            htmlFor="timezone"
            className="mb-2 block text-sm font-medium text-gray-700"
          >
            Timezone
          </label>

          <select
            id="timezone"
            value={timezone}
            onChange={(e) => onTimezoneChange(e.target.value)}
            className="w-full rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-[#006D77] focus:ring-2 focus:ring-[#006D77]/10"
          >
            {!timezoneList.includes(timezone) && timezone && (
              <option value={timezone}>{timezone}</option>
            )}

            {timezoneList.map((zone) => (
              <option key={zone} value={zone}>
                {zone.replaceAll("_", " ")}
              </option>
            ))}
          </select>

          <div className="mt-2 flex items-center justify-between gap-3">
            <p className="text-xs text-gray-400">
              Detected: {detectedTimezone}
            </p>

            <button
              type="button"
              onClick={() => onTimezoneChange(detectedTimezone)}
              className="text-xs font-medium text-[#006D77] hover:underline"
            >
              Use device timezone
            </button>
          </div>
        </div>
      </div>
    </SettingsCard>
  );
}

export default ProfileSection;
