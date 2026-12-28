
import { CreditCard } from "lucide-react";
import SettingsCard from "./SettingsCard";

function BillingSection() {
  return (
    <SettingsCard
      title="Billing"
      description="Manage your RolePulse subscription."
    >
      <div className="flex flex-col gap-4 rounded-xl border border-gray-200 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-[#E6F1F1] p-3 text-[#006D77]">
            <CreditCard size={22} />
          </div>

          <div>
            <p className="text-sm font-semibold text-gray-900">
              Free Plan
            </p>
            <p className="mt-1 text-xs text-gray-500">
              You're currently using the free plan.
            </p>
          </div>
        </div>

        <button
          type="button"
          className="rounded-lg border border-[#006D77] px-4 py-2 text-sm font-medium text-[#006D77] transition hover:bg-[#E6F1F1]"
        >
          Upgrade to Pro
        </button>
      </div>

      <p className="mt-3 text-xs text-gray-400">
        Subscription management will be available when billing is implemented.
      </p>
    </SettingsCard>
  );
}

export default BillingSection;
