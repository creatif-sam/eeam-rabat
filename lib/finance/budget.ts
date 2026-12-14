/**
 * Church-year budget (année ecclésiale, 1 October → 30 September), as in
 * the "bilan" spreadsheet: income and expense lines (postes), grouped, each
 * with a planned amount. Transactions point to a line through its `code`
 * (transactions_financieres.categorie). Tables: finance_annees, finance_lignes.
 */

export type Sens = "recette" | "depense"

export type FinanceYear = {
  annee: string // "2026-2027"
  debut: string // "2026-10-01"
  fin: string // "2027-09-30"
  cloturee: boolean
}

export type BudgetLine = {
  id: string
  annee: string
  sens: Sens
  groupe: string | null
  code: string
  libelle: string
  prevu: number
  realise_bilan: number | null
  ordre: number
}

/** Transactions entered with the weekly sheet carry this source. */
export const SUNDAY_SOURCE = "saisie-dominicale"

/** Month the church year starts (October). */
export const YEAR_START_MONTH = 10

/** Categories used before the budget lines existed → their budget line today. */
export const LEGACY_CODE_MAP: Record<string, string> = {
  offrande: "rec_offrandes",
  dime: "rec_dimes",
  gifts: "rec_dons_divers",
  special_offering: "rec_enveloppes_speciales",
}

export const mapLegacy = (categorie: string) => LEGACY_CODE_MAP[categorie] ?? categorie

/** "YYYY-MM-DD" in local time (never toISOString, which shifts days in Morocco). */
export function isoDay(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

export const parseDay = (s: string) => {
  const [y, m, d] = s.split("-").map(Number)
  return new Date(y, m - 1, d)
}

/** Church year containing a date: 1 Oct 2026 → "2026-2027", 30 Sep 2026 → "2025-2026". */
export function churchYearOf(date: string | Date) {
  const d = typeof date === "string" ? parseDay(date) : date
  const y = d.getFullYear()
  const start = d.getMonth() + 1 >= YEAR_START_MONTH ? y : y - 1
  return `${start}-${start + 1}`
}

export function churchYearBounds(annee: string) {
  const start = Number(annee.slice(0, 4))
  return { debut: `${start}-10-01`, fin: `${start + 1}-09-30` }
}

export const previousChurchYear = (annee: string) => {
  const start = Number(annee.slice(0, 4))
  return `${start - 1}-${start}`
}

export const isSunday = (day: string) => /^\d{4}-\d{2}-\d{2}$/.test(day) && parseDay(day).getDay() === 0

/** Every Sunday from `from` to `to` (inclusive), as YYYY-MM-DD. */
export function sundaysBetween(from: string, to: string) {
  const out: string[] = []
  const d = parseDay(from)
  d.setDate(d.getDate() + ((7 - d.getDay()) % 7))
  const end = parseDay(to)
  while (d <= end) {
    out.push(isoDay(d))
    d.setDate(d.getDate() + 7)
  }
  return out
}

/** The most recent Sunday on or before `day`. */
export function lastSunday(day = new Date()) {
  const d = new Date(day.getFullYear(), day.getMonth(), day.getDate())
  d.setDate(d.getDate() - d.getDay())
  return isoDay(d)
}

/** Lines of one direction, grouped in sheet order: [{ groupe, lines }] (null group first). */
export function groupLines(lines: BudgetLine[], sens: Sens) {
  const out: { groupe: string | null; lines: BudgetLine[] }[] = []
  for (const l of lines.filter((x) => x.sens === sens).sort((a, b) => a.ordre - b.ordre)) {
    const last = out[out.length - 1]
    if (last && last.groupe === l.groupe) last.lines.push(l)
    else out.push({ groupe: l.groupe, lines: [l] })
  }
  return out
}

export const formatMAD = (amount: number) =>
  new Intl.NumberFormat("fr-MA", { style: "currency", currency: "MAD", maximumFractionDigits: 2 }).format(amount)

/** "dimanche 14 décembre 2026" */
export const longDay = (day: string) =>
  parseDay(day).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" })
