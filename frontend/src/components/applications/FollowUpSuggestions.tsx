import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, Clock3, MessageCircleMore } from "lucide-react";
import type { Application, ApplicationStage } from "../../features/applications/applications.types";

const ELIGIBILITY_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const activeStages = new Set<ApplicationStage>(["wishlist", "applied", "oa", "interview", "offer"]);

const suggestionByStage: Record<Extract<ApplicationStage, "wishlist" | "applied" | "oa" | "interview" | "offer">, string> = {
  wishlist: "Consider reviewing this opportunity and deciding whether to apply.",
  applied: "Consider checking whether your application has been reviewed.",
  oa: "Consider following up on your assessment status.",
  interview: "Consider asking for an update on the interview process.",
  offer: "Consider checking whether there are any updates on your offer.",
};

const stageLabel = (stage: ApplicationStage) => stage === "oa" ? "Online assessment" : stage.charAt(0).toUpperCase() + stage.slice(1);

const elapsedLabel = (elapsedMs: number): string => {
  const days = Math.floor(elapsedMs / (24 * 60 * 60 * 1000));
  if (days >= 14) {
    const weeks = Math.floor(days / 7);
    return `${weeks} ${weeks === 1 ? "week" : "weeks"}`;
  }
  return `${days} ${days === 1 ? "day" : "days"}`;
};

interface FollowUpSuggestionsProps {
  applications: Application[];
  onSelectApplication: (applicationId: string) => void;
  maxItems?: number;
}

function FollowUpSuggestions({ applications, onSelectApplication, maxItems }: FollowUpSuggestionsProps) {
  const [now, setNow] = useState(() => Date.now());
  const suggestions = useMemo(() => applications
    .flatMap((application) => {
      if (application.archivedAt || !activeStages.has(application.stage)) return [];
      const stageChangedAt = Date.parse(application.stageChangedAt);
      if (!Number.isFinite(stageChangedAt) || stageChangedAt > now) return [];
      const elapsedMs = now - stageChangedAt;
      if (elapsedMs < ELIGIBILITY_AGE_MS) return [];
      return [{ application, stageChangedAt, elapsedMs }];
    })
    .sort((left, right) => left.stageChangedAt - right.stageChangedAt), [applications, now]);
  const visibleSuggestions = maxItems === undefined ? suggestions : suggestions.slice(0, maxItems);

  const nextEligibilityAt = useMemo(() => {
    let next = Number.POSITIVE_INFINITY;
    for (const application of applications) {
      if (application.archivedAt || !activeStages.has(application.stage)) continue;
      const stageChangedAt = Date.parse(application.stageChangedAt);
      if (!Number.isFinite(stageChangedAt)) continue;
      const eligibleAt = stageChangedAt + ELIGIBILITY_AGE_MS;
      if (eligibleAt > now && eligibleAt < next) next = eligibleAt;
    }
    return Number.isFinite(next) ? next : null;
  }, [applications, now]);

  useEffect(() => {
    if (nextEligibilityAt === null) return;
    const delay = Math.max(1, Math.min(nextEligibilityAt - now, 2_147_000_000));
    const timer = window.setTimeout(() => setNow(Date.now()), delay);
    return () => window.clearTimeout(timer);
  }, [nextEligibilityAt, now]);

  return (
    <section className="rounded-2xl border border-[#D5E8E8] bg-[#F4FAFA] p-4 sm:p-5" aria-labelledby="follow-up-suggestions-heading">
      <div className="mb-4 flex items-center gap-2">
        <MessageCircleMore size={18} className="text-[#006D77]" aria-hidden="true" />
        <h2 id="follow-up-suggestions-heading" className="text-base font-bold text-gray-900">Follow-up Suggestions</h2>
        {suggestions.length > 0 && <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-[#006D77]">{suggestions.length}</span>}
      </div>

      {suggestions.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[#C9DEDF] bg-white px-4 py-5 text-center text-sm text-gray-500">No applications are ready for a follow-up yet.</p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
          {visibleSuggestions.map(({ application, elapsedMs }) => (
            <li key={application._id} className="flex min-w-0 flex-col rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-gray-900" title={application.jobTitle}>{application.jobTitle}</p>
                <p className="mt-0.5 truncate text-sm text-gray-600" title={application.company}>{application.company}</p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#E6F1F1] px-2.5 py-1 text-xs font-semibold text-[#006D77]">{stageLabel(application.stage)}</span>
                  <span className="inline-flex items-center gap-1 text-xs text-gray-500"><Clock3 size={13} aria-hidden="true" />{elapsedLabel(elapsedMs)}</span>
                </div>
                <p className="mt-3 text-sm leading-5 text-gray-600">{suggestionByStage[application.stage as keyof typeof suggestionByStage]}</p>
              </div>
              <button type="button" onClick={() => onSelectApplication(application._id)} className="mt-4 inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-[#006D77] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#006D77]">
                Open application <ArrowUpRight size={15} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {maxItems !== undefined && suggestions.length > maxItems && <p className="mt-3 text-xs text-gray-500">Showing the {maxItems} oldest suggestions.</p>}
    </section>
  );
}

export default FollowUpSuggestions;
