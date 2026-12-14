/**
 * Pastoral counselling: the usual weekly schedule, editable from the
 * dashboard and stored as JSON in app_settings. Each pastor can also have
 * their own weekdays (pastors.available_days); without them, a pastor
 * follows this schedule.
 */

export type CounsellingSchedule = {
  /** Weekdays (0 = Sunday … 6 = Saturday) */
  days: number[]
  /** First slot, "HH:MM" */
  start: string
  /** Last slot, "HH:MM" */
  end: string
  /** People per 30-minute slot */
  maxPerSlot: number
}

export const SCHEDULE_SETTING_KEY = "counselling_schedule"
export const SLOT_MINUTES = 30

export const DEFAULT_SCHEDULE: CounsellingSchedule = { days: [3, 5, 6], start: "16:30", end: "19:00", maxPerSlot: 5 }

export const WEEKDAYS: { value: number; short: string; long: string }[] = [
  { value: 1, short: "Lun", long: "lundi" },
  { value: 2, short: "Mar", long: "mardi" },
  { value: 3, short: "Mer", long: "mercredi" },
  { value: 4, short: "Jeu", long: "jeudi" },
  { value: 5, short: "Ven", long: "vendredi" },
  { value: 6, short: "Sam", long: "samedi" },
  { value: 0, short: "Dim", long: "dimanche" },
]

const TIME_RE = /^([01]\d|2[0-3]):(00|30)$/

const minutes = (t: string) => {
  const [h, m] = t.split(":").map(Number)
  return h * 60 + m
}

/** Keeps only valid, de-duplicated weekdays, Monday first. */
export function cleanDays(days: unknown): number[] {
  if (!Array.isArray(days)) return []
  const set = new Set(days.map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))
  return WEEKDAYS.map((w) => w.value).filter((d) => set.has(d))
}

/** Validates a schedule; returns an error message or null. */
export function scheduleProblem(s: CounsellingSchedule): string | null {
  if (!s.days.length) return "Choisissez au moins un jour."
  if (!TIME_RE.test(s.start) || !TIME_RE.test(s.end)) return "Heures invalides (par demi-heure)."
  if (minutes(s.end) < minutes(s.start)) return "L'heure de fin doit être après l'heure de début."
  if (!Number.isInteger(s.maxPerSlot) || s.maxPerSlot < 1 || s.maxPerSlot > 50) return "Le nombre de personnes par créneau doit être entre 1 et 50."
  return null
}

export function parseSchedule(raw: string | null | undefined): CounsellingSchedule {
  if (!raw) return DEFAULT_SCHEDULE
  try {
    const v = JSON.parse(raw)
    const s: CounsellingSchedule = {
      days: cleanDays(v.days),
      start: String(v.start ?? ""),
      end: String(v.end ?? ""),
      maxPerSlot: Number(v.maxPerSlot),
    }
    return scheduleProblem(s) ? DEFAULT_SCHEDULE : s
  } catch {
    return DEFAULT_SCHEDULE
  }
}

/** Every slot from start to end inclusive: ["16:30", "17:00", …] */
export function slotTimes(s: Pick<CounsellingSchedule, "start" | "end">): string[] {
  const out: string[] = []
  for (let m = minutes(s.start); m <= minutes(s.end); m += SLOT_MINUTES) {
    out.push(`${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`)
  }
  return out
}

/** All half-hours of the day, for the dashboard time pickers. */
export const HALF_HOURS = slotTimes({ start: "07:00", end: "22:00" })

/** A pastor's own days, or the general schedule when none are set. */
export function daysFor(pastorDays: number[] | null | undefined, schedule: CounsellingSchedule) {
  const own = cleanDays(pastorDays)
  return own.length ? own : schedule.days
}

/** "16:30" → "16h30" */
export const formatHour = (t: string) => `${Number(t.slice(0, 2))}h${t.slice(3, 5)}`

/** [3, 5, 6] → "mercredi, vendredi et samedi" */
export function describeDays(days: number[]) {
  const names = WEEKDAYS.filter((w) => days.includes(w.value)).map((w) => w.long)
  if (names.length <= 1) return names.join("")
  return `${names.slice(0, -1).join(", ")} et ${names[names.length - 1]}`
}

/** "Mercredi, vendredi et samedi de 16h30 à 19h00." */
export function describeSchedule(s: CounsellingSchedule) {
  const d = describeDays(s.days)
  return `${d.charAt(0).toUpperCase()}${d.slice(1)} de ${formatHour(s.start)} à ${formatHour(s.end)}.`
}
