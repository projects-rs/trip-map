// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The Trip Map authors
//
// Tests of opening hours (src/opening-hours.ts, plan PR 12), called directly in Node: open, closing soon,
// and closed at the trip's place, periods past midnight, closed dates, the weekly lines, the timer's wait,
// and hours or time zones a trip should not hold. Times are fixed moments, so the tests never depend on now.
import { test, expect } from "playwright/test";
import type { Hours } from "../src/format/trip.ts";
import { CLOSING_SOON_MINUTES, hoursStatus, msUntilChange, weeklyHours } from "../src/opening-hours.ts";

/** The test trip's place: Madrid is one hour ahead of UTC in January. */
const MADRID = "Europe/Madrid";

/** A moment given as Madrid's time on a January 2027 day: the 4th is a Monday, the 9th a Saturday. */
function madrid(day: number, time: string): Date {
  const [hours, minutes] = time.split(":");
  return new Date(Date.UTC(2027, 0, day, Number(hours) - 1, Number(minutes)));
}

/** Hours open on Mondays, 09:00 to 18:00. */
const MONDAYS: Hours = { mon: "09:00-18:00" };

/**
 * What: Open, closing soon, and closed, each with the card's words and the minutes until the status changes.
 * How: Monday 09:00-18:00 and Tuesday 10:00-14:00; ask at 12:00, 17:40, 08:00, and 19:00 on Monday.
 * Interface: opening-hours.hoursStatus (used by site-card and pins)
 * Specifics: Fixed moments in Madrid's time zone.
 */
test("open, closing soon, and closed, in the card's words", () => {
  const hours: Hours = { mon: "09:00-18:00", tue: "10:00-14:00" };
  const open = hoursStatus(hours, madrid(4, "12:00"), MADRID);
  expect(open).toEqual({ kind: "open", text: "Open now, closes 18:00", minutesToChange: 360 - CLOSING_SOON_MINUTES });
  const closing = hoursStatus(hours, madrid(4, "17:40"), MADRID);
  expect(closing).toEqual({ kind: "closing", text: "Closing soon, closes in 20 min", minutesToChange: 20 });
  const early = hoursStatus(hours, madrid(4, "08:00"), MADRID);
  expect(early).toEqual({ kind: "closed", text: "Closed, opens 09:00", minutesToChange: 60 });
  const late = hoursStatus(hours, madrid(4, "19:00"), MADRID);
  expect(late).toEqual({ kind: "closed", text: "Closed, opens Tue 10:00", minutesToChange: 5 * 60 + 10 * 60 });
});

/**
 * What: Two periods in a day, a period past midnight, and a closed date.
 * How: "09:00-13:00, 16:00-20:00" at 14:00; Friday "19:00-02:00" asked on Saturday at 01:00 and 01:45; a Monday
 *      closed by date. Expect closed until 16:00; open, then closing soon, after midnight; closed until next Monday.
 * Interface: opening-hours.hoursStatus
 * Specifics: Fixed moments in Madrid's time zone.
 */
test("two periods, past midnight, and closed dates", () => {
  const split = hoursStatus({ mon: "09:00-13:00, 16:00-20:00" }, madrid(4, "14:00"), MADRID);
  expect(split?.text).toBe("Closed, opens 16:00");
  const night: Hours = { fri: "19:00-02:00" };
  expect(hoursStatus(night, madrid(9, "01:00"), MADRID)?.text).toBe("Open now, closes 02:00");
  expect(hoursStatus(night, madrid(9, "01:45"), MADRID)?.kind).toBe("closing");
  expect(hoursStatus(night, madrid(9, "02:00"), MADRID)?.text).toBe("Closed, opens Fri 19:00");
  const holiday: Hours = { mon: "09:00-18:00", closedDates: ["2027-01-04"] };
  expect(hoursStatus(holiday, madrid(4, "12:00"), MADRID)?.text).toBe("Closed, opens Mon 09:00");
});

/**
 * What: The status is worked out at the trip's place, not in the phone's time zone (DESIGN.md section 6).
 * How: One moment, 08:30 UTC on a Monday, with Monday 09:00-18:00: open in Madrid (09:30) and Jerusalem (10:30),
 *      closed in New York (03:30).
 * Interface: opening-hours.hoursStatus
 */
test("open or closed at the trip's place", () => {
  const moment = new Date(Date.UTC(2027, 0, 4, 8, 30));
  expect(hoursStatus(MONDAYS, moment, MADRID)?.kind).toBe("open");
  expect(hoursStatus(MONDAYS, moment, "Asia/Jerusalem")?.kind).toBe("open");
  expect(hoursStatus(MONDAYS, moment, "America/New_York")?.text).toBe("Closed, opens 09:00");
});

/**
 * What: Always open, unknown hours, and the weekly lines of the full card.
 * How: "always" gives "Always open" that never changes; no hours give no status; Monday-only hours give seven
 *      lines, Monday first, the other days "Closed".
 * Interface: opening-hours.hoursStatus, weeklyHours
 */
test("always open, unknown hours, and the weekly lines", () => {
  expect(hoursStatus("always", madrid(4, "03:00"), MADRID)).toEqual({
    kind: "always",
    text: "Always open",
    minutesToChange: null,
  });
  expect(hoursStatus(undefined, madrid(4, "12:00"), MADRID)).toBeNull();
  const lines = weeklyHours(MONDAYS);
  expect(lines).toHaveLength(7);
  expect(lines[0]).toEqual({ day: "Mon", hours: "09:00-18:00" });
  expect(lines[6]).toEqual({ day: "Sun", hours: "Closed" });
  expect(weeklyHours("always")).toEqual([{ day: "Every day", hours: "Always open" }]);
});

/**
 * What: Bad inputs give a safe answer, never a crash or a wrong "open".
 * How: An unknown time zone; hours with no day; a period that is not a time; a site closed every day by dates.
 *      Expect no status for the zone, and "Closed" with no change for the others.
 * Interface: opening-hours.hoursStatus
 * Specifics: Such hours never pass the trip checker; the function still must not break on them.
 */
test("bad hours and time zones give a safe answer", () => {
  expect(hoursStatus(MONDAYS, madrid(4, "12:00"), "Mars/Olympus_Mons")).toBeNull();
  const closed = { kind: "closed", text: "Closed", minutesToChange: null };
  expect(hoursStatus({}, madrid(4, "12:00"), MADRID)).toEqual(closed);
  expect(hoursStatus({ mon: "9-18" }, madrid(4, "12:00"), MADRID)).toEqual(closed);
  const dates: string[] = [];
  for (let day = 4; day <= 12; day++) dates.push(`2027-01-${String(day).padStart(2, "0")}`);
  expect(hoursStatus({ mon: "09:00-18:00", closedDates: dates }, madrid(4, "12:00"), MADRID)).toEqual(closed);
});

/**
 * What: The timer waits until the start of the minute the status changes in, never a negative time.
 * How: 2 minutes, 15 seconds into the current minute: expect 105 seconds. 0 minutes: expect 0.
 * Interface: opening-hours.msUntilChange (used by pins for its one timer)
 */
test("the wait until the next change", () => {
  const now = new Date(Date.UTC(2027, 0, 4, 10, 0, 15));
  expect(msUntilChange(2, now)).toBe(105_000);
  expect(msUntilChange(0, now)).toBe(0);
});
