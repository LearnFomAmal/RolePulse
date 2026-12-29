interface WallClockDateTime {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  millisecond: number;
}

export class LocalDateTimeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LocalDateTimeError";
  }
}

const formatterCache = new Map<string, Intl.DateTimeFormat>();

export const getSafeTimeZone = (timeZone?: string | null): string => {
  if (!timeZone) return "UTC";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone }).format(0);
    return timeZone;
  } catch {
    return "UTC";
  }
};

const getFormatter = (timeZone: string): Intl.DateTimeFormat => {
  const safeTimeZone = getSafeTimeZone(timeZone);
  let formatter = formatterCache.get(safeTimeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US-u-ca-gregory-nu-latn", {
      timeZone: safeTimeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    formatterCache.set(safeTimeZone, formatter);
  }
  return formatter;
};

const wallClockPartsAt = (timestamp: number, timeZone: string): WallClockDateTime => {
  const parts = getFormatter(timeZone).formatToParts(new Date(timestamp));
  const value = (type: Intl.DateTimeFormatPartTypes): number =>
    Number(parts.find((part) => part.type === type)?.value ?? "NaN");
  return {
    year: value("year"),
    month: value("month"),
    day: value("day"),
    hour: value("hour"),
    minute: value("minute"),
    second: value("second"),
    millisecond: ((timestamp % 1_000) + 1_000) % 1_000,
  };
};

const parseWallClockDateTime = (date: string, time: string): WallClockDateTime => {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const timeMatch = /^(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/.exec(time);
  if (!dateMatch || !timeMatch) {
    throw new LocalDateTimeError("Enter a valid date and time.");
  }

  const [year, month, day] = dateMatch.slice(1).map(Number);
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);
  const second = Number(timeMatch[3] ?? 0);
  const millisecond = Number((timeMatch[4] ?? "").padEnd(3, "0") || 0);
  const probe = new Date(0);
  probe.setUTCFullYear(year, month - 1, day);
  probe.setUTCHours(hour, minute, second, millisecond);
  if (
    probe.getUTCFullYear() !== year || probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day || hour > 23 || minute > 59 || second > 59
  ) {
    throw new LocalDateTimeError("Enter a valid date and time.");
  }
  return { year, month, day, hour, minute, second, millisecond };
};

const sameWallClock = (left: WallClockDateTime, right: WallClockDateTime): boolean =>
  left.year === right.year && left.month === right.month && left.day === right.day &&
  left.hour === right.hour && left.minute === right.minute && left.second === right.second &&
  left.millisecond === right.millisecond;

/**
 * Converts a wall-clock date/time in an IANA timezone to an ISO UTC instant.
 * Repeated times choose the earlier occurrence. Nonexistent DST-gap times throw.
 */
export const localDateTimeToIso = (date: string, time: string, timeZone?: string | null): string => {
  const wallClock = parseWallClockDateTime(date, time);
  const safeTimeZone = getSafeTimeZone(timeZone);
  const wallClockAsUtc = Date.UTC(
    wallClock.year, wallClock.month - 1, wallClock.day,
    wallClock.hour, wallClock.minute, wallClock.second, wallClock.millisecond
  );
  const offsets = new Set<number>();
  const sampleWindow = 48 * 60 * 60 * 1_000;
  const sampleStep = 3 * 60 * 60 * 1_000;

  for (let delta = -sampleWindow; delta <= sampleWindow; delta += sampleStep) {
    const sample = wallClockAsUtc + delta;
    const local = wallClockPartsAt(sample, safeTimeZone);
    const representedAsUtc = Date.UTC(local.year, local.month - 1, local.day, local.hour, local.minute, local.second);
    offsets.add(representedAsUtc - Math.floor(sample / 1_000) * 1_000);
  }

  const matches = [...offsets]
    .map((offset) => wallClockAsUtc - offset)
    .filter((candidate) => sameWallClock(wallClockPartsAt(candidate, safeTimeZone), wallClock))
    .sort((left, right) => left - right);

  if (matches.length === 0) {
    throw new LocalDateTimeError("This local time does not exist in the selected timezone because of a daylight-saving change.");
  }
  // The earliest matching instant is the first occurrence of an ambiguous wall time.
  return new Date(matches[0]).toISOString();
};

export const localDateTimeInputToIso = (value: string, timeZone?: string | null): string => {
  const [date, time] = value.split("T");
  if (!date || !time) throw new LocalDateTimeError("Enter a valid date and time.");
  return localDateTimeToIso(date, time, timeZone);
};

export const formatDate = (value: string | Date | null | undefined, timeZone?: string | null): string | null => {
  if (value === null || value === undefined || value === "") return null;
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  return new Intl.DateTimeFormat(undefined, {
    timeZone: getSafeTimeZone(timeZone), month: "short", day: "numeric", year: "numeric",
  }).format(date);
};

export const formatTime = (value: string | Date | null | undefined, timeZone?: string | null): string | null => {
  if (value === null || value === undefined || value === "") return null;
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  return new Intl.DateTimeFormat(undefined, {
    timeZone: getSafeTimeZone(timeZone), hour: "numeric", minute: "2-digit",
  }).format(date);
};

export const formatDateTime = (value: string | Date | null | undefined, timeZone?: string | null): string | null => {
  if (value === null || value === undefined || value === "") return null;
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  return new Intl.DateTimeFormat(undefined, {
    timeZone: getSafeTimeZone(timeZone), month: "short", day: "numeric", year: "numeric",
    hour: "numeric", minute: "2-digit",
  }).format(date);
};

export const formatDateTimeInput = (value: string | Date | null | undefined, timeZone?: string | null): string | null => {
  if (value === null || value === undefined || value === "") return null;
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat("en-US-u-ca-gregory-nu-latn", {
    timeZone: getSafeTimeZone(timeZone), year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}`;
};

export const getCalendarDateKey = (value: string | Date | null | undefined, timeZone?: string | null): string | null => {
  if (value === null || value === undefined || value === "") return null;
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat("en-US-u-ca-gregory-nu-latn", {
    timeZone: getSafeTimeZone(timeZone), year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
};

export const isSameCalendarDate = (
  left: string | Date | null | undefined,
  right: string | Date | null | undefined,
  timeZone?: string | null
): boolean => {
  const leftKey = getCalendarDateKey(left, timeZone);
  return leftKey !== null && leftKey === getCalendarDateKey(right, timeZone);
};

