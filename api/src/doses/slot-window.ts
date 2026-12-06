export type SlotName = "MORNING" | "AFTERNOON" | "EVENING";
export type SlotState = "PENDING" | "DUE" | "MISSED" | "ADMINISTERED";

export const DEFAULT_TIME_ZONE = "Africa/Nairobi";

export const SLOT_ORDER: SlotName[] = ["MORNING", "AFTERNOON", "EVENING"];

// Hours on a 24 hour clock. The start is included and the end is not.
export const SLOT_WINDOWS: Record<SlotName, { startHour: number; endHour: number }> = {
  MORNING: { startHour: 6, endHour: 12 },
  AFTERNOON: { startHour: 12, endHour: 18 },
  EVENING: { startHour: 18, endHour: 24 },
};

/**
 * The calendar date and the hour of day in the hospital's time zone.
 * The date looks like 2026-12-02. The hour runs from 0 to 23.
 */
export function getLocalDateAndHour(
  now: Date,
  timeZone: string = DEFAULT_TIME_ZONE,
): { date: string; hour: number } {
  if (Number.isNaN(now.getTime())) {
    throw new RangeError("now must be a valid date");
  }

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);

  const read = (type: string) => parts.find((part) => part.type === type)?.value ?? "";

  return {
    date: `${read("year")}-${read("month")}-${read("day")}`,
    hour: Number(read("hour")),
  };
}

/** A clock time such as 08:15 in the hospital's time zone. */
export function formatLocalTime(moment: Date, timeZone: string = DEFAULT_TIME_ZONE): string {
  if (Number.isNaN(moment.getTime())) {
    throw new RangeError("moment must be a valid date");
  }
  return new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(moment);
}

/**
 * Decides the state of one dose. A pure function: the same inputs
 * always give the same answer, and nothing is read from the clock.
 */
export function getSlotState(input: {
  slot: SlotName;
  date: string;
  administered: boolean;
  now: Date;
  timeZone?: string;
}): SlotState {
  if (input.administered) return "ADMINISTERED";

  const local = getLocalDateAndHour(input.now, input.timeZone);

  // Plain text comparison works because dates look like 2026-12-02.
  if (input.date > local.date) return "PENDING";
  if (input.date < local.date) return "MISSED";

  const window = SLOT_WINDOWS[input.slot];
  if (local.hour < window.startHour) return "PENDING";
  if (local.hour < window.endHour) return "DUE";
  return "MISSED";
}
