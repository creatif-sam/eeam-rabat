/** Attendance rules for the Baptêmes tab. Dates are plain "YYYY-MM-DD" strings. */
import type { Attendee, PresenceRecord } from "./bapteme.types";

export type Status = "present" | "absent" | null;

const day = (s: string) => s.slice(0, 10);

function shift(date: string, days: number) {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Weekly classes from start to end. Pure UTC, so a clock change (Ramadan) can't move a class by a day. */
export function sessionDatesOf(start?: string | null, end?: string | null): string[] {
  if (!start || !end) return [];
  const last = day(end);
  const out: string[] = [];
  for (let d = day(start); d <= last && out.length < 200; d = shift(d, 7)) out.push(d);
  return out;
}

export type Marks = Map<string, boolean>;
const key = (attendeeId: string, date: string) => `${attendeeId}|${date}`;

/**
 * Records indexed by person and class. Some were saved a day early (or late)
 * when the clock changed during a class: classes are a week apart, so a
 * record one day off belongs to the neighbouring class. An exact date wins.
 */
export function indexMarks(records: PresenceRecord[], dates: string[]): Marks {
  const known = new Set(dates);
  const marks: Marks = new Map();
  for (const exact of [false, true]) {
    for (const r of records) {
      const d = day(r.session_date);
      if (known.has(d) !== exact) continue;
      const target = exact ? d : [shift(d, 1), shift(d, -1)].find((x) => known.has(x));
      if (target) marks.set(key(r.attendee_id, target), r.present);
    }
  }
  return marks;
}

/**
 * - Marked: that's the status.
 * - Today or later, not marked yet: null.
 * - Past class where attendance was taken: not marked = absent (that is how
 *   the tab has always read it), unless the person was added afterwards.
 * - Past class where nobody was marked: attendance not taken, null for all.
 */
export function statusOf(a: Attendee, date: string, marks: Marks, taken: Set<string>, today: string): Status {
  const m = marks.get(key(a.id, date));
  if (m !== undefined) return m ? "present" : "absent";
  if (date >= today || !taken.has(date)) return null;
  return a.created_at && date < day(a.created_at) ? null : "absent";
}

export function takenDates(marks: Marks): Set<string> {
  return new Set([...marks.keys()].map((k) => k.split("|")[1]));
}

export type PersonStats = { present: number; counted: number; rate: number | null; missedInARow: number };

export function statsOf(statuses: Status[]): PersonStats {
  const counted = statuses.filter((s) => s !== null);
  const present = counted.filter((s) => s === "present").length;
  let missedInARow = 0;
  for (let i = counted.length - 1; i >= 0 && counted[i] === "absent"; i--) missedInARow++;
  return { present, counted: counted.length, rate: counted.length ? Math.round((present / counted.length) * 100) : null, missedInARow };
}

/** Class to open on: today's or the latest one held, else the first to come. */
export function defaultSession(dates: string[], today: string): string | null {
  return [...dates].reverse().find((d) => d <= today) ?? dates[0] ?? null;
}

/** What was actually recorded, before any "not marked = absent" reading. */
export const markOf = (marks: Marks, attendeeId: string, date: string) => marks.get(key(attendeeId, date));
