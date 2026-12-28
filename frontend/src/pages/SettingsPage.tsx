
import { useEffect, useState } from "react";
import { useAppSelector } from "../app/hooks";

import ProfileSection from "../components/settings/ProfileSection";
import SkillsSection from "../components/settings/SkillsSection";
import AppearanceSection, {
  type Theme,
} from "../components/settings/AppearanceSection";
import EmailRemindersSection from "../components/settings/NotificationsSection";
import ChangePasswordSection from "../components/settings/SecuritySection";
import BillingSection from "../components/settings/BillingSection";

import { toast } from "react-hot-toast";
import { useAppDispatch } from "../app/hooks";
import { updateSettingsThunk } from "../features/settings/settings.thunks";
import { updateSettingsSchema } from "../features/settings/settings.schemas";



function SettingsPage() {
  const user = useAppSelector((state) => state.auth.user);


   const dispatch = useAppDispatch();

const isSaving = useAppSelector(
  (state) => state.settings.isLoading
);


  // General settings state
  const [name, setName] = useState("");
  const [timezone, setTimezone] = useState("UTC");
  const [skills, setSkills] = useState<string[]>([]);
  const [theme, setTheme] = useState<Theme>("system");
  const [emailReminders, setEmailReminders] = useState(true);

  // Initialize settings when authenticated user data loads
  useEffect(() => {
    if (!user) return;

    setName(user.name);
    setTimezone(user.timezone ?? "UTC");
    setSkills(user.skills ?? []);
    setTheme(user.settings?.theme ?? "system");
    setEmailReminders(user.settings?.emailReminders ?? true);
  }, [user]);

  const handleSaveChanges = async () => {
  const payload = {
    name,
    timezone,
    skills,
    settings: {
      theme,
      emailReminders,
    },
  };

  // Validate before sending the API request
  const result = updateSettingsSchema.safeParse(payload);

  if (!result.success) {
    toast.error(result.error.issues[0]?.message ?? "Invalid settings.");
    return;
  }

  try {
    await dispatch(updateSettingsThunk(result.data)).unwrap();

    toast.success("Settings updated successfully.");
  } catch (error) {
    toast.error(
      typeof error === "string"
        ? error
        : "Failed to update settings."
    );
  }
};

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-10">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">
          Settings
        </h1>

        <p className="mt-2 text-sm text-gray-500">
          Manage your account, preferences and security.
        </p>
      </div>

      <ProfileSection
        name={name}
        timezone={timezone}
        onNameChange={setName}
        onTimezoneChange={setTimezone}
      />

      <SkillsSection
        skills={skills}
        onSkillsChange={setSkills}
      />

      <AppearanceSection
        theme={theme}
        onThemeChange={setTheme}
      />

      <EmailRemindersSection
        enabled={emailReminders}
        onEnabledChange={setEmailReminders}
      />

     <div className="flex justify-end">
  <button
    type="button"
    onClick={handleSaveChanges}
    disabled={isSaving}
    className="rounded-lg bg-cyan-700 px-6 py-3 text-sm font-semibold text-white transition hover:bg-cyan-800 disabled:cursor-not-allowed disabled:opacity-60"
  >
    {isSaving ? "Saving..." : "Save Changes"}
  </button>
</div>

      <ChangePasswordSection />

      <BillingSection />
    </div>
  );
}

export default SettingsPage;
