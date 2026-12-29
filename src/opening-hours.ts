// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Opening hours (DESIGN.md sections 5.2, 6, and 10): whether a site is open now, at the trip's place, and
// the words the site card shows ("Open now, closes 19:00"). Plain functions with no memory, kept apart
// from the card because the pins show the same status as a mark (section 5.2), and so the Node tests run
// them without the browser. The phone's own Intl converts the time to the trip's time zone: no library.

import type { Hours } from "./format/trip.ts";

/** A site closing within this many minutes is "closing soon": a yellow mark (DESIGN.md section 5.2). */
export const CLOSING_SOON_MINUTES = 30;

/** Minutes in one day. */
const DAY_MINUTES = 24 * 60;

/** How many days ahead a closed site's next opening is looked for: a whole week, and the same day after it. */
const LOOK_AHEAD_DAYS = 7;

/** One of the trip format's day names. */
type DayKey = "sun" | "mon" | "tue" | "wed" | "thu" | "fri" | "sat";

/** The trip format's day names, in the order of Date's getUTCDay(): Sunday first. */
const DAYS: readonly DayKey[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

/** The days as the card shows them, Monday first. */
const WEEK: readonly DayKey[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

/** A day's name on the card. */
const DAY_NAMES: Record<DayKey, string> = {
  mon: "Mon",
  tue: "Tue",
  wed: "Wed",
  thu: "Thu",
  fri: "Fri",
  sat: "Sat",
  sun: "Sun",
};

/** What the status is: the card's color and the pin's mark follow it (DESIGN.md section 5.2). */
export type StatusKind = "open" | "closing" | "closed" | "always";

/**
 * A site's status now: its kind, the card's words, and in how many whole minutes it changes (a site opens,
 * closes, or starts closing soon); null when it never changes.
 */
export type HoursStatus = { kind: StatusKind; text: string; minutesToChange: number | null };

/** One line of the weekly hours: the day, and its periods or "Closed". */
export type DayLine = { day: string; hours: string };

/** One period of a day, in minutes from that day's midnight; an end past DAY_MINUTES runs past midnight. */
type Period = { start: number; end: number };

/** The time at the trip's place: the weekday (0 is Sunday), the date (YYYY-MM-DD), and minutes since midnight. */
type PlaceTime = { day: number; date: string; minute: number };

/**
 * One clock per time zone, made once: making one is slow, and the pins ask for every site. Each holds the
 * date and the time at the place, on the 24-hour clock.
 */
const clocks = new Map<string, Intl.DateTimeFormat>();

/** The clock of a time zone, or null when the browser does not know the zone. */
function clockFor(timeZone: string): Intl.DateTimeFormat | null {
  const known = clocks.get(timeZone);
  if (known !== undefined) return known;
  const options: Intl.DateTimeFormatOptions = {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  };
  try {
    const clock = new Intl.DateTimeFormat("en-US", options);
    clocks.set(timeZone, clock);
    return clock;
  } catch {
    return null; // an unknown time zone: no status rather than a wrong one
  }
}

/** The date and time now at the trip's place (DESIGN.md section 6), or null for an unknown time zone. */
function placeTime(now: Date, timeZone: string): PlaceTime | null {
  const clock = clockFor(timeZone);
  if (clock === null) return null;
  const parts = new Map<string, string>();
  for (const part of clock.formatToParts(now)) parts.set(part.type, part.value);
  const date = `${parts.get("year")}-${parts.get("month")}-${parts.get("day")}`;
  const minute = Number(parts.get("hour")) * 60 + Number(parts.get("minute"));
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return { day, date, minute };
}

/** The date some days after (or before, when negative) a date, both as YYYY-MM-DD. */
function dateAfter(date: string, days: number): string {
  const moment = new Date(`${date}T00:00:00Z`);
  moment.setUTCDate(moment.getUTCDate() + days);
  return moment.toISOString().slice(0, 10);
}

/** "09:30" as minutes since midnight; NaN when it is not a time. */
function minutesOf(time: string | undefined): number {
  const [hours, minutes] = (time ?? "").split(":");
  return Number(hours) * 60 + Number(minutes);
}

/** Minutes since midnight as "09:30"; a time past midnight as the next day's. */
function clockText(minutes: number): string {
  const inDay = minutes % DAY_MINUTES;
  const hours = String(Math.floor(inDay / 60)).padStart(2, "0");
  return `${hours}:${String(inDay % 60).padStart(2, "0")}`;
}

/**
 * A day's periods, earliest first, from text such as "09:00-13:00, 16:00-20:00" (the schema checked it). A
 * period ending at or before its start runs past midnight (DESIGN.md section 10). A day closed by date has none.
 */
function periodsOn(hours: Exclude<Hours, "always">, day: number, date: string): Period[] {
  const periods: Period[] = [];
  const text = hours[DAYS[day] ?? "sun"];
  const isClosedDate = hours.closedDates?.includes(date) ?? false;
  // prettier-ignore
  if ((text === undefined) || isClosedDate) return periods;
  for (const piece of text.split(", ")) {
    const [from, to] = piece.split("-");
    const start = minutesOf(from);
    let end = minutesOf(to);
    if (Number.isNaN(start) || Number.isNaN(end)) continue; // not a period: never from a checked trip
    if (end <= start) end += DAY_MINUTES;
    periods.push({ start, end });
  }
  periods.sort((a, b) => a.start - b.start);
  return periods;
}

/** The period the site is open in now, counted from today's midnight; yesterday's may run past midnight. */
function openPeriod(hours: Exclude<Hours, "always">, at: PlaceTime): Period | null {
  const yesterday = periodsOn(hours, (at.day + 6) % 7, dateAfter(at.date, -1));
  for (const period of yesterday) {
    const isStillOpen = at.minute + DAY_MINUTES < period.end;
    if (isStillOpen) return { start: period.start - DAY_MINUTES, end: period.end - DAY_MINUTES };
  }
  for (const period of periodsOn(hours, at.day, at.date)) {
    // prettier-ignore
    if ((period.start <= at.minute) && (at.minute < period.end)) return period;
  }
  return null;
}

/** When a closed site opens next: how many days ahead, and at what minute of that day; null within a week. */
function nextOpening(hours: Exclude<Hours, "always">, at: PlaceTime): { daysAhead: number; start: number } | null {
  for (let daysAhead = 0; daysAhead <= LOOK_AHEAD_DAYS; daysAhead++) {
    const periods = periodsOn(hours, (at.day + daysAhead) % 7, dateAfter(at.date, daysAhead));
    for (const period of periods) {
      // prettier-ignore
      const isLater = (daysAhead > 0) || (period.start > at.minute);
      if (isLater) return { daysAhead, start: period.start };
    }
  }
  return null;
}

/** An open site's status: open, or closing soon within CLOSING_SOON_MINUTES of its end. */
function openStatus(period: Period, minute: number): HoursStatus {
  const left = period.end - minute;
  if (left <= CLOSING_SOON_MINUTES) {
    return { kind: "closing", text: `Closing soon, closes in ${left} min`, minutesToChange: left };
  }
  return {
    kind: "open",
    text: `Open now, closes ${clockText(period.end)}`,
    minutesToChange: left - CLOSING_SOON_MINUTES,
  };
}

/** A closed site's status: when it opens next, with the day's name unless it is today. */
function closedStatus(hours: Exclude<Hours, "always">, at: PlaceTime): HoursStatus {
  const next = nextOpening(hours, at);
  if (next === null) return { kind: "closed", text: "Closed", minutesToChange: null };
  const dayKey = DAYS[(at.day + next.daysAhead) % 7] ?? "sun";
  const dayName = next.daysAhead === 0 ? "" : `${DAY_NAMES[dayKey]} `;
  const wait = next.daysAhead * DAY_MINUTES + next.start - at.minute;
  return { kind: "closed", text: `Closed, opens ${dayName}${clockText(next.start)}`, minutesToChange: wait };
}

/**
 * A site's status now, worked out at the trip's place, not in the phone's time zone (DESIGN.md section 6).
 * Null when the hours are unknown (no hours), or the time zone is one the browser does not know.
 *
 * @param timeZone  The trip's IANA time zone, such as "Europe/Madrid".
 */
export function hoursStatus(hours: Hours | undefined, now: Date, timeZone: string): HoursStatus | null {
  if (hours === undefined) return null;
  if (hours === "always") return { kind: "always", text: "Always open", minutesToChange: null };
  const at = placeTime(now, timeZone);
  if (at === null) return null;
  const period = openPeriod(hours, at);
  if (period !== null) return openStatus(period, at.minute);
  return closedStatus(hours, at);
}

/** The weekly hours on the full card, Monday first: each day's periods as written, or "Closed". */
export function weeklyHours(hours: Hours): DayLine[] {
  if (hours === "always") return [{ day: "Every day", hours: "Always open" }];
  const lines: DayLine[] = [];
  for (const key of WEEK) lines.push({ day: DAY_NAMES[key], hours: hours[key] ?? "Closed" });
  return lines;
}

/**
 * How long until a status changes, in milliseconds, for one timer (DESIGN.md section 13.8: no polling).
 * The minutes count whole minutes from the start of the current one, so the seconds already gone are taken off.
 */
export function msUntilChange(minutes: number, now: Date): number {
  const intoMinute = now.getSeconds() * 1000 + now.getMilliseconds();
  return Math.max(minutes * 60_000 - intoMinute, 0);
}
