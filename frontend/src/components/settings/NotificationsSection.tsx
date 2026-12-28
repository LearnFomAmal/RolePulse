
import SettingsCard from "./SettingsCard";

interface EmailRemindersSectionProps {
  enabled: boolean;
  onEnabledChange: (enabled: boolean) => void;
}

function EmailRemindersSection({
  enabled,
  onEnabledChange,
}: EmailRemindersSectionProps) {
  return (
    <SettingsCard
      title="Email Reminders"
      description="Control whether RolePulse sends you email reminders."
    >
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-gray-900">
            Enable email reminders
          </p>

          <p className="mt-1 text-sm text-gray-500">
            Receive reminders about upcoming application deadlines
            and scheduled follow-ups.
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          onClick={() => onEnabledChange(!enabled)}
          className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
            enabled ? "bg-[#006D77]" : "bg-gray-300"
          }`}
        >
          <span
            className={`absolute top-1 h-4 w-4 rounded-full bg-white transition-transform ${
              enabled ? "translate-x-6" : "translate-x-1"
            }`}
          />
        </button>
      </div>

      <p className="mt-3 text-xs text-gray-400">
        {enabled
          ? "Email reminders are enabled."
          : "Email reminders are disabled."}
      </p>
    </SettingsCard>
  );
}

export default EmailRemindersSection;
