/**
 * Public "Leadership" page: the Corps pastoral (shown first) and the
 * Conseil Presbytéral (CP). Edited from Site public → Leadership and stored
 * as one JSON list in site_settings (key "leadership"). Order in the list =
 * order on the page.
 */

/** "pasteurs" = Corps pastoral, "cp" = Conseil Presbytéral */
export type LeaderGroup = "pasteurs" | "cp"

export type Leader = {
  id: string
  group: LeaderGroup
  name: string
  /** e.g. "Pasteur principal", "Président du CP" */
  title: string
  /** Optional phone number, shown as a tap-to-call link */
  phone: string
  /** Public URL in the site-media bucket, or "" for initials */
  photo: string
}

export const LEADERSHIP_KEY = "leadership"

export const LEADER_GROUPS: { id: LeaderGroup; label: string; heading: string; intro: string }[] = [
  {
    id: "pasteurs",
    label: "Corps pastoral",
    heading: "Le Corps pastoral",
    intro: "Ils veillent sur la vie spirituelle de la paroisse, annoncent la Parole et accompagnent chacun.",
  },
  {
    id: "cp",
    label: "Conseil Presbytéral",
    heading: "Le Conseil Presbytéral",
    intro: "Ils servent aux côtés du Corps pastoral pour la conduite, l'organisation et la vie de la paroisse.",
  },
]

export const LEADER_LIMITS = { name: 80, title: 80, phone: 30, total: 60 } as const

const clean = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max)

/** Validates and normalises a list coming from the database or the dashboard. */
export function normalizeLeaders(list: unknown): Leader[] {
  if (!Array.isArray(list)) return []
  return list
    .filter((l) => l && typeof l === "object")
    .map((l) => ({
      id: clean(l.id, 64),
      group: (l.group === "cp" ? "cp" : "pasteurs") as LeaderGroup,
      name: clean(l.name, LEADER_LIMITS.name),
      title: clean(l.title, LEADER_LIMITS.title),
      phone: clean(l.phone, LEADER_LIMITS.phone).replace(/[^\d+\s().-]/g, ""),
      photo: /^https:\/\//.test(String(l.photo ?? "")) ? clean(l.photo, 500) : "",
    }))
    .filter((l) => l.id && l.name)
    .slice(0, LEADER_LIMITS.total)
}

export function parseLeadership(raw: string | null | undefined): Leader[] {
  if (!raw) return []
  try {
    return normalizeLeaders(JSON.parse(raw))
  } catch {
    return []
  }
}

/** "Jean-Paul Mbala" → "JM" */
export function initials(name: string) {
  const parts = name.replace(/^(pasteur|pastor|pst\.?|ap|rev\.?)\s+/i, "").split(/[\s-]+/).filter(Boolean)
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase()
}

/** "+212 6 12 34 56 78" → "+212612345678" for tel: links */
export function telHref(phone: string) {
  return `tel:${phone.replace(/[^\d+]/g, "")}`
}
