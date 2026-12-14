/**
 * Pastoral counselling: days with no appointments ("fermetures"), e.g. a
 * Friday when the pastor is travelling. Stored as a small JSON list in
 * app_settings (no table needed). Shared by the public form, the booking
 * server action and the dashboard.
 */

export type Closure = {
  id: string
  /** First closed day, YYYY-MM-DD */
  from: string
  /** Last closed day (inclusive), YYYY-MM-DD; equals `from` for a single day */
  to: string
  /** null = no counselling at all; otherwise only this pastor is unavailable */
  pastor_id: string | null
  /** Internal note, never shown to the public */
  note: string
}

/** What the public site receives: no internal note. */
export type PublicClosure = Pick<Closure, "from" | "to" | "pastor_id">

export const CLOSURES_SETTING_KEY = "counselling_closures"

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

/** Local Date → "YYYY-MM-DD". Never use toISOString(): it converts to UTC and shifts the day in Morocco (UTC+1). */
export function toLocalDateStr(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

export function parseClosures(raw: string | null | undefined): Closure[] {
  if (!raw) return []
  try {
    const list = JSON.parse(raw)
    if (!Array.isArray(list)) return []
    return list
      .filter(
        (c): c is Closure =>
          c && typeof c.id === "string" && DATE_RE.test(c.from) && DATE_RE.test(c.to) && c.from <= c.to
      )
      .map((c) => ({ id: c.id, from: c.from, to: c.to, pastor_id: c.pastor_id || null, note: String(c.note ?? "") }))
  } catch {
    return []
  }
}

/**
 * Is `date` closed for this booking?
 * - A closure for everyone always applies.
 * - A closure for one pastor applies when that pastor was chosen; with
 *   "Indifférent" another pastor can still receive the person.
 */
export function isDateClosed(date: string, pastorId: string | null | undefined, closures: PublicClosure[]) {
  return closures.some(
    (c) => date >= c.from && date <= c.to && (c.pastor_id === null || (!!pastorId && c.pastor_id === pastorId))
  )
}

/** Closures that still matter (end today or later), soonest first. */
export function upcomingClosures<T extends PublicClosure>(closures: T[], today = toLocalDateStr(new Date())): T[] {
  return closures.filter((c) => c.to >= today).sort((a, b) => a.from.localeCompare(b.from))
}

/** "ven. 19 déc." or "ven. 19 déc. → lun. 22 déc." */
export function formatClosureRange(c: Pick<Closure, "from" | "to">) {
  const fmt = (s: string) =>
    new Date(s + "T00:00:00").toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" })
  return c.from === c.to ? fmt(c.from) : `${fmt(c.from)} → ${fmt(c.to)}`
}
