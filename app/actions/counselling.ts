"use server"

import { randomUUID } from "node:crypto"
import { createSupabaseServerClient } from "@/lib/supabase/server"
import { createSupabaseAdminClient } from "@/lib/supabase/admin"
import {
  CLOSURES_SETTING_KEY,
  parseClosures,
  toLocalDateStr,
  upcomingClosures,
  type Closure,
  type PublicClosure,
} from "@/lib/counselling/closures"
import {
  SCHEDULE_SETTING_KEY,
  cleanDays,
  parseSchedule,
  scheduleProblem,
  type CounsellingSchedule,
} from "@/lib/counselling/schedule"

/**
 * Pastoral counselling settings: usual schedule, each pastor's days and
 * days without counselling. Public reads go through the service role
 * (app_settings is not readable by anonymous visitors); writes are limited
 * to the people who manage counselling.
 */

const MANAGER_ROLES = ["admin", "pastor", "corps_pastoral"]
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const MAX_RANGE_DAYS = 120

type Fail = { ok: false; error: string }

async function settingsDb() {
  return createSupabaseAdminClient() ?? (await createSupabaseServerClient())
}

async function readSetting(key: string) {
  const { data } = await (await settingsDb()).from("app_settings").select("value").eq("key", key).maybeSingle()
  return (data?.value as string | undefined) ?? null
}

async function writeSetting(key: string, value: string, userId: string): Promise<string | null> {
  const { error } = await (await settingsDb()).from("app_settings").upsert({ key, value }, { onConflict: "key" })
  if (error) {
    console.error(`[counselling] save ${key}:`, error.message, "by", userId)
    return "Impossible d'enregistrer. Réessayez."
  }
  return null
}

const readClosures = async () => parseClosures(await readSetting(CLOSURES_SETTING_KEY))
export const getCounsellingSchedule = async (): Promise<CounsellingSchedule> => parseSchedule(await readSetting(SCHEDULE_SETTING_KEY))

type PastorRow = { id: string; name: string; available_days: number[] | null }

/** Active pastors with their own days; `daysSupported` is false if the column doesn't exist yet. */
async function readPastors(): Promise<{ pastors: PastorRow[]; daysSupported: boolean }> {
  const db = await settingsDb()
  const withDays = await db.from("pastors").select("id, name, available_days").eq("active", true).order("name")
  if (!withDays.error) {
    return {
      pastors: (withDays.data ?? []).map((p) => ({ ...p, available_days: cleanDays(p.available_days) })),
      daysSupported: true,
    }
  }
  const base = await db.from("pastors").select("id, name").eq("active", true).order("name")
  return { pastors: (base.data ?? []).map((p) => ({ ...p, available_days: null })), daysSupported: false }
}

async function manager() {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null
  const { data: me } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle()
  return MANAGER_ROLES.includes((me?.role ?? "").trim().toLowerCase()) ? { supabase, user } : null
}

/* ---------------- Public ---------------- */

export type PublicCounsellingSetup = {
  schedule: CounsellingSchedule
  closures: PublicClosure[]
  /** `days` empty = follows the general schedule */
  pastors: { id: string; name: string; days: number[] }[]
}

/** Everything the public booking form needs, in one call (no internal notes). */
export async function getPublicCounsellingSetup(): Promise<PublicCounsellingSetup> {
  const [schedule, closures, { pastors }] = await Promise.all([getCounsellingSchedule(), readClosures(), readPastors()])
  return {
    schedule,
    closures: upcomingClosures(closures).map(({ from, to, pastor_id }) => ({ from, to, pastor_id })),
    pastors: pastors.map((p) => ({ id: p.id, name: p.name, days: p.available_days ?? [] })),
  }
}

/* ---------------- Dashboard ---------------- */

export type AffectedBooking = { id: string; full_name: string; phone: string; counselling_date: string; counselling_time: string }

export type CounsellingDashboard = {
  canManage: boolean
  schedule: CounsellingSchedule
  closures: Closure[]
  pastors: PastorRow[]
  pastorDaysSupported: boolean
  /** Bookings that fall on a blocked day (people to warn) */
  affected: AffectedBooking[]
}

async function bookingsOn(closures: Closure[]): Promise<AffectedBooking[]> {
  if (!closures.length) return []
  const from = closures.reduce((m, c) => (c.from < m ? c.from : m), closures[0].from)
  const to = closures.reduce((m, c) => (c.to > m ? c.to : m), closures[0].to)
  const { data } = await (await settingsDb())
    .from("pastoral_counselling")
    .select("id, full_name, phone, counselling_date, counselling_time, pastor_id")
    .gte("counselling_date", from)
    .lte("counselling_date", to)
    .order("counselling_date")
    .order("counselling_time")
  return (data ?? [])
    .filter((b) =>
      closures.some(
        (c) =>
          b.counselling_date >= c.from &&
          b.counselling_date <= c.to &&
          (c.pastor_id === null || c.pastor_id === b.pastor_id)
      )
    )
    .map(({ id, full_name, phone, counselling_date, counselling_time }) => ({
      id,
      full_name,
      phone,
      counselling_date,
      counselling_time: String(counselling_time ?? "").slice(0, 5),
    }))
}

const EMPTY_DASHBOARD = (schedule: CounsellingSchedule): CounsellingDashboard => ({
  canManage: false,
  schedule,
  closures: [],
  pastors: [],
  pastorDaysSupported: true,
  affected: [],
})

export async function getCounsellingDashboard(): Promise<CounsellingDashboard> {
  const auth = await manager()
  if (!auth) return EMPTY_DASHBOARD(await getCounsellingSchedule())
  const closures = upcomingClosures(await readClosures())
  const [schedule, { pastors, daysSupported }, affected] = await Promise.all([
    getCounsellingSchedule(),
    readPastors(),
    bookingsOn(closures),
  ])
  return { canManage: true, schedule, closures, pastors, pastorDaysSupported: daysSupported, affected }
}

type DashboardResult = { ok: true; data: CounsellingDashboard } | Fail
const NOT_ALLOWED: Fail = { ok: false, error: "Accès réservé aux pasteurs et administrateurs." }

export async function saveCounsellingSchedule(input: CounsellingSchedule): Promise<DashboardResult> {
  const auth = await manager()
  if (!auth) return NOT_ALLOWED
  const schedule: CounsellingSchedule = {
    days: cleanDays(input.days),
    start: String(input.start ?? ""),
    end: String(input.end ?? ""),
    maxPerSlot: Number(input.maxPerSlot),
  }
  const problem = scheduleProblem(schedule)
  if (problem) return { ok: false, error: problem }
  const error = await writeSetting(SCHEDULE_SETTING_KEY, JSON.stringify(schedule), auth.user.id)
  if (error) return { ok: false, error }
  return { ok: true, data: await getCounsellingDashboard() }
}

/** A pastor's own weekdays; an empty list means "follows the general schedule". */
export async function savePastorDays(pastorId: string, days: number[]): Promise<DashboardResult> {
  const auth = await manager()
  if (!auth) return NOT_ALLOWED
  const admin = createSupabaseAdminClient()
  if (!admin) return { ok: false, error: "Indisponible : la clé SUPABASE_SERVICE_ROLE_KEY n'est pas configurée." }
  const clean = cleanDays(days)
  const { error } = await admin
    .from("pastors")
    .update({ available_days: clean.length ? clean : null })
    .eq("id", String(pastorId).slice(0, 64))
  if (error) {
    console.error("[counselling] pastor days:", error.message)
    return {
      ok: false,
      error: /available_days/.test(error.message)
        ? "La colonne « available_days » n'existe pas encore dans la table pastors."
        : "Impossible d'enregistrer les jours de ce pasteur.",
    }
  }
  return { ok: true, data: await getCounsellingDashboard() }
}

export async function addClosure(input: {
  from: string
  to?: string
  pastor_id?: string | null
  note?: string
}): Promise<DashboardResult> {
  const auth = await manager()
  if (!auth) return NOT_ALLOWED

  const from = String(input.from ?? "")
  const to = String(input.to || input.from || "")
  if (!DATE_RE.test(from) || !DATE_RE.test(to)) return { ok: false, error: "Date invalide." }
  if (to < from) return { ok: false, error: "La date de fin doit être après la date de début." }
  if (to < toLocalDateStr(new Date())) return { ok: false, error: "Cette date est déjà passée." }
  const days = (new Date(to + "T00:00:00").getTime() - new Date(from + "T00:00:00").getTime()) / 86_400_000
  if (days > MAX_RANGE_DAYS) return { ok: false, error: `Période trop longue (${MAX_RANGE_DAYS} jours maximum).` }

  const closure: Closure = {
    id: randomUUID(),
    from,
    to,
    pastor_id: typeof input.pastor_id === "string" && input.pastor_id ? input.pastor_id.slice(0, 64) : null,
    note: String(input.note ?? "").trim().slice(0, 140),
  }
  const today = toLocalDateStr(new Date())
  // Past closures are dropped as we go, so the list stays small
  const list = [...(await readClosures()), closure].filter((c) => c.to >= today)
  const error = await writeSetting(CLOSURES_SETTING_KEY, JSON.stringify(list), auth.user.id)
  if (error) return { ok: false, error }
  return { ok: true, data: await getCounsellingDashboard() }
}

export async function removeClosure(id: string): Promise<DashboardResult> {
  const auth = await manager()
  if (!auth) return NOT_ALLOWED
  const today = toLocalDateStr(new Date())
  const list = (await readClosures()).filter((c) => c.id !== id && c.to >= today)
  const error = await writeSetting(CLOSURES_SETTING_KEY, JSON.stringify(list), auth.user.id)
  if (error) return { ok: false, error }
  return { ok: true, data: await getCounsellingDashboard() }
}
