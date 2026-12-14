"use server"

import { createSupabaseServerClient } from "@/lib/supabase/server"
import { createSupabaseAdminClient } from "@/lib/supabase/admin"
import { EXPENSE_VALUES, REVENUE_VALUES, type Transaction, type TxType } from "@/lib/finance/categories"
import {
  SUNDAY_SOURCE,
  churchYearOf,
  isSunday,
  isoDay,
  mapLegacy,
  parseDay,
  previousChurchYear,
  sundaysBetween,
  type BudgetLine,
  type FinanceYear,
} from "@/lib/finance/budget"

/**
 * Finance data access. Everything runs on the server:
 * - the logged-in user's role is checked on every call;
 * - only the requested period is read (paged, so there is no 1,000-row cap);
 * - totals are computed here, not in the browser.
 */

const VIEW_ROLES = ["admin", "pastor", "corps_pastoral", "treasurer"]
const EDIT_ROLES = ["admin", "treasurer"]
const PAGE = 1000
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

type Fail = { ok: false; error: string }
const fail = (error: string): Fail => ({ ok: false, error })

async function access(edit: boolean) {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: "Session expirée. Reconnectez-vous." } as const

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle()
  const role = (profile?.role ?? "").trim().toLowerCase()
  if (!(edit ? EDIT_ROLES : VIEW_ROLES).includes(role)) {
    return { error: edit ? "Seuls le trésorier et les administrateurs peuvent modifier les finances." : "Accès réservé." } as const
  }
  // Role verified above; the service-role client avoids depending on table RLS
  // being configured for each finance role.
  const db = createSupabaseAdminClient() ?? supabase
  return { db, user, role } as const
}

function nextDay(iso: string) {
  const [y, m, d] = iso.split("-").map(Number)
  const n = new Date(Date.UTC(y, m - 1, d + 1))
  return n.toISOString().slice(0, 10)
}

export type FinanceData = {
  transactions: Transaction[]
  totals: { revenus: number; depenses: number; solde: number }
  byCategory: Record<string, number>
  overallBalance: number | null
}

export async function getFinanceData(start: string, end: string): Promise<{ ok: true; data: FinanceData } | Fail> {
  if (!DATE_RE.test(start) || !DATE_RE.test(end) || start > end) return fail("Période invalide.")
  const a = await access(false)
  if ("error" in a) return fail(a.error!)

  const rows: Transaction[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await a.db
      .from("transactions_financieres")
      .select("id, date_transaction, description, categorie, montant, type, source, vendeur")
      .gte("date_transaction", start)
      .lt("date_transaction", nextDay(end)) // works for date and timestamp columns
      .order("date_transaction", { ascending: false })
      .order("id", { ascending: false })
      .range(from, from + PAGE - 1)
    if (error) {
      console.error("[finance] load:", error.message)
      return fail("Impossible de charger les transactions.")
    }
    rows.push(...((data ?? []) as Transaction[]))
    if (!data || data.length < PAGE) break
  }

  const totals = { revenus: 0, depenses: 0, solde: 0 }
  const byCategory: Record<string, number> = {}
  for (const t of rows) {
    const amount = Number(t.montant) || 0
    t.montant = amount
    if (t.type === "revenu") totals.revenus += amount
    else totals.depenses += amount
    byCategory[t.categorie] = (byCategory[t.categorie] ?? 0) + amount
  }
  totals.solde = totals.revenus - totals.depenses

  // All-time balance from the summary view, when it exists
  let overallBalance: number | null = null
  const { data: resume, error: resumeError } = await a.db.from("vue_finance_resume").select("solde_net").maybeSingle()
  if (!resumeError && resume && resume.solde_net != null) overallBalance = Number(resume.solde_net)

  return { ok: true, data: { transactions: rows, totals, byCategory, overallBalance } }
}

export type TransactionInput = {
  type: TxType
  date_transaction: string
  montant: number | string
  categorie: string
  description: string
  source?: string | null
  vendeur?: string | null
}

export async function saveTransaction(input: TransactionInput, id?: string): Promise<{ ok: true } | Fail> {
  const a = await access(true)
  if ("error" in a) return fail(a.error!)

  const type: TxType = input.type === "depense" ? "depense" : "revenu"
  const montant = Math.round(Number(input.montant) * 100) / 100
  const date = String(input.date_transaction ?? "")
  const categorie = String(input.categorie ?? "")
  const description = String(input.description ?? "").trim().slice(0, 200)

  if (!DATE_RE.test(date)) return fail("Veuillez choisir une date valide.")
  if (!Number.isFinite(montant) || montant <= 0) return fail("Veuillez saisir un montant valide.")
  if (montant > 10_000_000) return fail("Montant trop élevé.")
  // A budget line of that church year, or one of the former generic categories
  const legacyOk = type === "revenu" ? REVENUE_VALUES.includes(categorie) : EXPENSE_VALUES.includes(categorie)
  if (!legacyOk) {
    const { data: line } = await a.db
      .from("finance_lignes")
      .select("sens")
      .eq("annee", churchYearOf(date))
      .eq("code", categorie)
      .maybeSingle()
    if (!line || line.sens !== (type === "revenu" ? "recette" : "depense")) {
      return fail(type === "revenu" ? "Poste de recette invalide." : "Poste de dépense invalide.")
    }
  }
  if (type === "depense" && !description) return fail("Veuillez décrire la dépense.")

  const payload = {
    type,
    date_transaction: date,
    montant,
    categorie,
    description: description || "Revenu",
    source: input.source ? String(input.source).trim().slice(0, 120) : null,
    vendeur: input.vendeur ? String(input.vendeur).trim().slice(0, 120) : null,
  }

  const { error } = id
    ? await a.db.from("transactions_financieres").update(payload).eq("id", id)
    : await a.db.from("transactions_financieres").insert({ ...payload, creator_id: a.user.id, creator_email: a.user.email })

  if (error) {
    console.error("[finance] save:", error.message)
    return fail("Impossible d'enregistrer la transaction.")
  }
  return { ok: true }
}

export async function deleteTransaction(id: string): Promise<{ ok: true } | Fail> {
  const a = await access(true)
  if ("error" in a) return fail(a.error!)
  const { error } = await a.db.from("transactions_financieres").delete().eq("id", id)
  if (error) {
    console.error("[finance] delete:", error.message)
    return fail("Impossible de supprimer la transaction.")
  }
  return { ok: true }
}

/* ===================================================================== */
/* Church-year budget (bilan) and the weekly Sunday sheet                 */
/* ===================================================================== */

const LINE_COLUMNS = "id, annee, sens, groupe, code, libelle, prevu, realise_bilan, ordre"

function isMissingTable(error: { code?: string; message?: string } | null) {
  return !!error && (error.code === "42P01" || error.code === "PGRST205" || /does not exist|schema cache/i.test(error.message ?? ""))
}

async function readYears(db: NonNullable<Awaited<ReturnType<typeof access>>["db"]>) {
  const { data, error } = await db.from("finance_annees").select("annee, debut, fin, cloturee").order("annee")
  return { years: (data ?? []) as FinanceYear[], error }
}

async function readLines(db: NonNullable<Awaited<ReturnType<typeof access>>["db"]>, annee: string) {
  const { data, error } = await db.from("finance_lignes").select(LINE_COLUMNS).eq("annee", annee).order("ordre")
  return {
    lines: ((data ?? []) as BudgetLine[]).map((l) => ({
      ...l,
      prevu: Number(l.prevu) || 0,
      realise_bilan: l.realise_bilan === null ? null : Number(l.realise_bilan),
    })),
    error,
  }
}

/** All transactions of a period, paged. */
async function readTransactions(db: NonNullable<Awaited<ReturnType<typeof access>>["db"]>, start: string, end: string) {
  const rows: (Transaction & { source: string | null })[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db
      .from("transactions_financieres")
      .select("id, date_transaction, description, categorie, montant, type, source, vendeur")
      .gte("date_transaction", start)
      .lt("date_transaction", nextDay(end))
      .order("date_transaction")
      .range(from, from + PAGE - 1)
    if (error) return { rows, error }
    rows.push(...((data ?? []) as Transaction[]))
    if (!data || data.length < PAGE) break
  }
  return { rows, error: null }
}

export type SundayStatus = { date: string; recettes: number; depenses: number }

export type BudgetOverview = {
  setupMissing: boolean
  canEdit: boolean
  years: FinanceYear[]
  year: FinanceYear | null
  lines: BudgetLine[]
  /** Actual per line code: official bilan for a closed year, sum of transactions otherwise */
  realise: Record<string, number>
  /** Previous year's actual per line code (the "chiffre bilan" column) */
  previous: Record<string, number>
  previousYear: string | null
  /** Transactions of the year whose category is not a budget line */
  nonClasse: { recette: number; depense: number }
  /** Sundays of the year (up to today) with what was entered on the weekly sheet */
  sundays: SundayStatus[]
}

export async function getBudgetOverview(annee?: string): Promise<{ ok: true; data: BudgetOverview } | Fail> {
  const a = await access(false)
  if ("error" in a) return fail(a.error!)
  const canEdit = EDIT_ROLES.includes(a.role)
  const empty: BudgetOverview = {
    setupMissing: false, canEdit, years: [], year: null, lines: [], realise: {}, previous: {},
    previousYear: null, nonClasse: { recette: 0, depense: 0 }, sundays: [],
  }

  const { years, error } = await readYears(a.db)
  if (isMissingTable(error)) return { ok: true, data: { ...empty, setupMissing: true } }
  if (error) return fail("Impossible de charger le budget.")
  if (!years.length) return { ok: true, data: { ...empty, setupMissing: true } }

  const todayIso = isoDay(new Date(new Date().toLocaleString("en-US", { timeZone: "Africa/Casablanca" })))
  const year =
    years.find((y) => y.annee === annee) ??
    years.find((y) => y.debut <= todayIso && todayIso <= y.fin) ??
    years[years.length - 1]

  const { lines, error: linesError } = await readLines(a.db, year.annee)
  if (linesError) return fail("Impossible de charger les postes du budget.")
  const codes = new Set(lines.map((l) => l.code))

  const realise: Record<string, number> = {}
  const nonClasse = { recette: 0, depense: 0 }
  const sundayMap = new Map<string, SundayStatus>()

  if (year.cloturee) {
    for (const l of lines) realise[l.code] = l.realise_bilan ?? 0
  } else {
    const { rows, error: txError } = await readTransactions(a.db, year.debut, year.fin)
    if (txError) return fail("Impossible de charger les transactions de l'année.")
    for (const t of rows) {
      const amount = Number(t.montant) || 0
      const code = mapLegacy(t.categorie)
      if (codes.has(code)) realise[code] = (realise[code] ?? 0) + amount
      else nonClasse[t.type === "revenu" ? "recette" : "depense"] += amount
      if (t.source === SUNDAY_SOURCE) {
        const day = String(t.date_transaction).slice(0, 10)
        const s = sundayMap.get(day) ?? { date: day, recettes: 0, depenses: 0 }
        if (t.type === "revenu") s.recettes += amount
        else s.depenses += amount
        sundayMap.set(day, s)
      }
    }
  }

  // Previous year, for comparison
  const prevName = previousChurchYear(year.annee)
  const prev = years.find((y) => y.annee === prevName)
  const previous: Record<string, number> = {}
  if (prev) {
    const { lines: prevLines } = await readLines(a.db, prev.annee)
    if (prev.cloturee) {
      for (const l of prevLines) previous[l.code] = l.realise_bilan ?? 0
    } else {
      const { rows } = await readTransactions(a.db, prev.debut, prev.fin)
      for (const t of rows) {
        const code = mapLegacy(t.categorie)
        previous[code] = (previous[code] ?? 0) + (Number(t.montant) || 0)
      }
    }
  }

  const sundays = year.cloturee
    ? []
    : sundaysBetween(year.debut, todayIso < year.fin ? todayIso : year.fin)
        .reverse()
        .map((d) => sundayMap.get(d) ?? { date: d, recettes: 0, depenses: 0 })

  return {
    ok: true,
    data: { setupMissing: false, canEdit, years, year, lines, realise, previous, previousYear: prev ? prev.annee : null, nonClasse, sundays },
  }
}

export type SundayEntry = { code: string; montant: number; description: string }

export type SundaySheet = {
  date: string
  year: FinanceYear
  lines: BudgetLine[]
  recettes: Record<string, number>
  depenses: SundayEntry[]
}

async function openYearFor(db: NonNullable<Awaited<ReturnType<typeof access>>["db"]>, date: string) {
  const { data } = await db
    .from("finance_annees")
    .select("annee, debut, fin, cloturee")
    .lte("debut", date)
    .gte("fin", date)
    .maybeSingle()
  return (data as FinanceYear | null) ?? null
}

export async function getSundaySheet(date: string): Promise<{ ok: true; data: SundaySheet } | Fail> {
  const a = await access(true)
  if ("error" in a) return fail(a.error!)
  if (!isSunday(date)) return fail("Choisissez un dimanche.")
  const year = await openYearFor(a.db, date)
  if (!year) return fail("Aucune année ecclésiale ne couvre cette date.")

  const [{ lines }, { data, error }] = await Promise.all([
    readLines(a.db, year.annee),
    a.db
      .from("transactions_financieres")
      .select("categorie, montant, type, description")
      .eq("source", SUNDAY_SOURCE)
      .gte("date_transaction", date)
      .lt("date_transaction", nextDay(date)),
  ])
  if (error) return fail("Impossible de charger la saisie de ce dimanche.")

  const recettes: Record<string, number> = {}
  const depenses: SundayEntry[] = []
  for (const t of data ?? []) {
    const montant = Number(t.montant) || 0
    if (t.type === "revenu") recettes[t.categorie] = (recettes[t.categorie] ?? 0) + montant
    else depenses.push({ code: t.categorie, montant, description: t.description ?? "" })
  }
  return { ok: true, data: { date, year, lines, recettes, depenses } }
}

/** Saves the weekly sheet of one Sunday: replaces whatever was entered for that Sunday before. */
export async function saveSundaySheet(
  date: string,
  recettes: Record<string, number | string>,
  depenses: { code: string; montant: number | string; description: string }[]
): Promise<{ ok: true; data: { recettes: number; depenses: number } } | Fail> {
  const a = await access(true)
  if ("error" in a) return fail(a.error!)
  if (!isSunday(date)) return fail("Choisissez un dimanche.")
  const year = await openYearFor(a.db, date)
  if (!year) return fail("Aucune année ecclésiale ne couvre cette date.")
  if (year.cloturee) return fail(`L'année ${year.annee} est clôturée : ses chiffres viennent du bilan officiel.`)

  const { lines } = await readLines(a.db, year.annee)
  const byCode = new Map(lines.map((l) => [l.code, l]))
  const money = (v: unknown) => Math.round(Number(String(v ?? "").replace(",", ".")) * 100) / 100
  const shortDate = parseDay(date).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" })
  const stamp = { creator_id: a.user.id, creator_email: a.user.email, source: SUNDAY_SOURCE, date_transaction: date }

  const rows: Record<string, unknown>[] = []
  for (const [code, raw] of Object.entries(recettes ?? {})) {
    if (raw === "" || raw === null || raw === undefined) continue
    const montant = money(raw)
    if (!Number.isFinite(montant) || montant < 0 || montant > 10_000_000) return fail("Un montant de recette est invalide.")
    if (montant === 0) continue
    const line = byCode.get(code)
    if (!line || line.sens !== "recette") return fail("Poste de recette inconnu.")
    rows.push({ ...stamp, type: "revenu", categorie: code, montant, description: `${line.libelle} – dimanche ${shortDate}` })
  }
  for (const d of (depenses ?? []).slice(0, 50)) {
    const montant = money(d.montant)
    if (!d.code && !montant) continue
    const line = byCode.get(String(d.code))
    if (!line || line.sens !== "depense") return fail("Choisissez le poste de chaque dépense.")
    if (!Number.isFinite(montant) || montant <= 0 || montant > 10_000_000) return fail(`Montant invalide pour « ${line.libelle} ».`)
    const description = String(d.description ?? "").trim().slice(0, 200) || line.libelle
    rows.push({ ...stamp, type: "depense", categorie: line.code, montant, description })
  }

  // Replace this Sunday's previous sheet (other transactions of the day are untouched)
  const { error: delError } = await a.db
    .from("transactions_financieres")
    .delete()
    .eq("source", SUNDAY_SOURCE)
    .gte("date_transaction", date)
    .lt("date_transaction", nextDay(date))
  if (delError) {
    console.error("[finance] sunday replace:", delError.message)
    return fail("Impossible d'enregistrer la saisie.")
  }
  if (rows.length) {
    const { error } = await a.db.from("transactions_financieres").insert(rows)
    if (error) {
      console.error("[finance] sunday save:", error.message)
      return fail("Impossible d'enregistrer la saisie. Réessayez : rien n'a été perdu de votre côté.")
    }
  }
  const sum = (type: string) => rows.filter((r) => r.type === type).reduce((s, r) => s + (r.montant as number), 0)
  return { ok: true, data: { recettes: sum("revenu"), depenses: sum("depense") } }
}

/** Updates the planned amount of a budget line (open years only). */
export async function updateBudgetLine(id: string, prevu: number | string): Promise<{ ok: true } | Fail> {
  const a = await access(true)
  if ("error" in a) return fail(a.error!)
  const value = Math.round(Number(String(prevu).replace(",", ".")) * 100) / 100
  if (!Number.isFinite(value) || value < 0 || value > 100_000_000) return fail("Montant invalide.")
  const { data: line } = await a.db.from("finance_lignes").select("annee").eq("id", String(id)).maybeSingle()
  if (!line) return fail("Poste introuvable.")
  const { data: year } = await a.db.from("finance_annees").select("cloturee").eq("annee", line.annee).maybeSingle()
  if (year?.cloturee) return fail("Cette année est clôturée.")
  const { error } = await a.db.from("finance_lignes").update({ prevu: value, updated_at: new Date().toISOString() }).eq("id", String(id))
  if (error) return fail("Impossible d'enregistrer le montant prévu.")
  return { ok: true }
}

/** Budget lines of the church year containing `date`, for the transaction form. */
export async function getLinesForDate(date: string): Promise<{ ok: true; data: BudgetLine[] } | Fail> {
  const a = await access(false)
  if ("error" in a) return fail(a.error!)
  if (!DATE_RE.test(date)) return fail("Date invalide.")
  const { lines, error } = await readLines(a.db, churchYearOf(date))
  if (isMissingTable(error)) return { ok: true, data: [] }
  return { ok: true, data: lines }
}
