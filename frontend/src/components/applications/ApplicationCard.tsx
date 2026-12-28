import { Banknote, BriefcaseBusiness, CalendarDays, MapPin } from "lucide-react";
import type { Application } from "../../features/applications/applications.types";

interface ApplicationCardProps {
  application: Application;
}

const formatDate = (value: string | null): string | null => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
};

const formatSalary = (application: Application): string | null => {
  const { salaryMin, salaryMax, salaryCurrency } = application;
  if (salaryMin === undefined && salaryMax === undefined) return null;

  const currency = salaryCurrency?.trim().toUpperCase();
  const formatAmount = (amount: number) => {
    if (currency && /^[A-Z]{3}$/.test(currency)) {
      try {
        return new Intl.NumberFormat(undefined, {
          style: "currency",
          currency,
          maximumFractionDigits: 0,
        }).format(amount);
      } catch {
        // Fall back to the stored amount if the currency code is unsupported.
      }
    }
    return `${currency ? `${currency} ` : ""}${new Intl.NumberFormat().format(amount)}`;
  };

  if (salaryMin !== undefined && salaryMax !== undefined) {
    return `${formatAmount(salaryMin)} – ${formatAmount(salaryMax)} / year`;
  }
  return `${formatAmount(salaryMin ?? salaryMax ?? 0)} / year`;
};

function ApplicationCard({ application }: ApplicationCardProps) {
  const appliedDate = formatDate(application.appliedAt);
  const salary = formatSalary(application);

  return (
    <article className="rounded-xl border border-gray-200 bg-white p-4 transition-colors hover:border-[#9BC7C9]">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#E6F1F1] text-[#006D77]">
          <BriefcaseBusiness size={17} aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold text-gray-900" title={application.company}>
            {application.company}
          </h3>
          <p className="mt-0.5 text-sm leading-5 text-gray-600">{application.jobTitle}</p>
        </div>
      </div>

      {(application.location || application.workType) && (
        <div className="mt-4 flex flex-wrap gap-x-3 gap-y-2 text-xs text-gray-500">
          {application.location && (
            <span className="inline-flex items-center gap-1.5">
              <MapPin size={14} aria-hidden="true" />
              {application.location}
            </span>
          )}
          {application.workType && (
            <span className="rounded-full bg-gray-100 px-2.5 py-1 capitalize text-gray-600">
              {application.workType}
            </span>
          )}
        </div>
      )}

      {(appliedDate || salary) && (
        <div className="mt-4 space-y-2 border-t border-gray-100 pt-3 text-xs text-gray-500">
          {appliedDate && (
            <p className="flex items-center gap-2">
              <CalendarDays size={14} aria-hidden="true" />
              Applied {appliedDate}
            </p>
          )}
          {salary && (
            <p className="flex items-center gap-2">
              <Banknote size={14} aria-hidden="true" />
              {salary}
            </p>
          )}
        </div>
      )}
    </article>
  );
}

export default ApplicationCard;
