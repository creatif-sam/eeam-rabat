"use client"

import { useEffect, useState } from "react"
import { AlertTriangle, CalendarClock, CalendarOff, Loader2, Phone, Plus, Save, X } from "lucide-react"
import { toast } from "sonner"
import {
  addClosure,
  getCounsellingDashboard,
  removeClosure,
  saveCounsellingSchedule,
  savePastorDays,
  type CounsellingDashboard,
} from "@/app/actions/counselling"
import { formatClosureRange, toLocalDateStr } from "@/lib/counselling/closures"
import {
  HALF_HOURS,
  SLOT_MINUTES,
  WEEKDAYS,
  describeDays,
  describeSchedule,
  slotTimes,
  type CounsellingSchedule,
} from "@/lib/counselling/schedule"

const inputCls =
  "w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-800 dark:text-gray-200 outline-none focus:ring-2 focus:ring-cyan-500"

const cardCls = "rounded-2xl border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-sm overflow-hidden"

/** "06 12 34 56 78" / "+212 6…" → "2126…" for wa.me links */
function whatsappNumber(phone: string) {
  const digits = phone.replace(/\D/g, "")
  if (digits.startsWith("212")) return digits
  if (digits.startsWith("00212")) return digits.slice(2)
  if (digits.startsWith("0")) return `212${digits.slice(1)}`
  return digits
}

const sameDays = (a: number[], b: number[]) => a.length === b.length && a.every((d) => b.includes(d))

/** Seven toggle chips, Monday first. */
function DayToggles({
  value,
  onChange,
  size = "md",
  label,
}: {
  value: number[]
  onChange: (days: number[]) => void
  size?: "sm" | "md"
  label: string
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {WEEKDAYS.map((w) => {
        const on = value.includes(w.value)
        return (
          <button
            key={w.value}
            type="button"
            aria-pressed={on}
            title={w.long}
            onClick={() => onChange(on ? value.filter((d) => d !== w.value) : [...value, w.value])}
            className={`rounded-md border font-medium transition-colors ${size === "sm" ? "px-2 py-1 text-xs" : "px-3 py-1.5 text-sm"} ${
              on
                ? "border-cyan-600 bg-cyan-600 text-white"
                : "border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:border-cyan-400"
            }`}
          >
            {w.short}
          </button>
        )
      })}
    </div>
  )
}

/**
 * Counselling settings for pastors and admins: the usual schedule, each
 * pastor's own days, and days with no counselling (pastor travelling…).
 * The public booking form and the booking action both follow these.
 */
export default function CounsellingSettingsPanel() {
  const [state, setState] = useState<CounsellingDashboard | null>(null)

  useEffect(() => {
    getCounsellingDashboard().then(setState).catch(() => setState(null))
  }, [])

  if (!state?.canManage) return null
  return (
    <div className="space-y-4">
      <ScheduleCard state={state} onSaved={setState} />
      <ClosuresCard state={state} onSaved={setState} />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Usual schedule + each pastor's days                                 */
/* ------------------------------------------------------------------ */

function ScheduleCard({ state, onSaved }: { state: CounsellingDashboard; onSaved: (s: CounsellingDashboard) => void }) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<CounsellingSchedule>(state.schedule)
  const [saving, setSaving] = useState(false)
  const [pastorDrafts, setPastorDrafts] = useState<Record<string, number[]>>({})
  const [savingPastor, setSavingPastor] = useState<string | null>(null)

  const dirty = JSON.stringify(draft) !== JSON.stringify(state.schedule)
  const slots = slotTimes(draft).length

  async function saveSchedule() {
    setSaving(true)
    const result = await saveCounsellingSchedule(draft)
    setSaving(false)
    if (!result.ok) return void toast.error(result.error)
    onSaved(result.data)
    setDraft(result.data.schedule)
    toast.success("Horaire enregistré. Le site est déjà à jour.")
  }

  async function savePastor(id: string) {
    setSavingPastor(id)
    const result = await savePastorDays(id, pastorDrafts[id] ?? [])
    setSavingPastor(null)
    if (!result.ok) return void toast.error(result.error)
    onSaved(result.data)
    setPastorDrafts((d) => {
      const next = { ...d }
      delete next[id]
      return next
    })
    toast.success("Jours du pasteur enregistrés.")
  }

  return (
    <section className={cardCls}>
      <header className="flex flex-col sm:flex-row sm:items-center gap-3 px-4 sm:px-5 py-4">
        <div className="flex items-start gap-3 flex-1 min-w-0">
          <span className="shrink-0 rounded-lg bg-cyan-50 dark:bg-cyan-900/20 p-2 text-cyan-600 dark:text-cyan-400">
            <CalendarClock size={18} />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Horaire des entretiens</h3>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {describeSchedule(state.schedule)} {state.schedule.maxPerSlot} personne{state.schedule.maxPerSlot > 1 ? "s" : ""} par créneau de {SLOT_MINUTES} min.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="inline-flex items-center justify-center rounded-lg border border-gray-200 dark:border-gray-700 px-3.5 py-2 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 shrink-0"
        >
          {open ? "Fermer" : "Modifier"}
        </button>
      </header>

      {open && (
        <div className="border-t border-gray-100 dark:border-gray-800 px-4 sm:px-5 py-4 space-y-5">
          {/* General schedule */}
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Horaire général</p>
            <DayToggles label="Jours des entretiens" value={draft.days} onChange={(days) => setDraft((d) => ({ ...d, days }))} />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="block text-xs font-medium text-gray-600 dark:text-gray-400">
                Premier créneau
                <select value={draft.start} onChange={(e) => setDraft((d) => ({ ...d, start: e.target.value }))} className={`${inputCls} mt-1`}>
                  {HALF_HOURS.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </label>
              <label className="block text-xs font-medium text-gray-600 dark:text-gray-400">
                Dernier créneau
                <select value={draft.end} onChange={(e) => setDraft((d) => ({ ...d, end: e.target.value }))} className={`${inputCls} mt-1`}>
                  {HALF_HOURS.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </label>
              <label className="block text-xs font-medium text-gray-600 dark:text-gray-400">
                Personnes par créneau
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={draft.maxPerSlot}
                  onChange={(e) => setDraft((d) => ({ ...d, maxPerSlot: Number(e.target.value) }))}
                  className={`${inputCls} mt-1`}
                />
              </label>
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {draft.days.length && slots > 0
                ? `${describeSchedule(draft)} Soit ${slots} créneau${slots > 1 ? "x" : ""} de ${SLOT_MINUTES} min par jour.`
                : "Choisissez au moins un jour et une heure de fin après l'heure de début."}
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => void saveSchedule()}
                disabled={!dirty || saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 px-3.5 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                Enregistrer l&apos;horaire
              </button>
            </div>
          </div>

          {/* Each pastor's days */}
          {state.pastors.length > 0 && (
            <div className="space-y-3 border-t border-gray-100 dark:border-gray-800 pt-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Jours par pasteur</p>
                <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                  Aucun jour sélectionné : le pasteur suit l&apos;horaire général.
                </p>
              </div>
              {!state.pastorDaysSupported ? (
                <p className="rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 px-3 py-2.5 text-xs text-amber-800 dark:text-amber-300">
                  Pour régler les jours de chaque pasteur, ajoutez d&apos;abord la colonne dans Supabase (SQL Editor) :{" "}
                  <code className="font-mono">alter table pastors add column available_days smallint[];</code>
                </p>
              ) : (
                <ul className="divide-y divide-gray-100 dark:divide-gray-800">
                  {state.pastors.map((p) => {
                    const saved = p.available_days ?? []
                    const current = pastorDrafts[p.id] ?? saved
                    const changed = !sameDays(current, saved)
                    return (
                      <li key={p.id} className="flex flex-col lg:flex-row lg:items-center gap-2 py-3">
                        <div className="min-w-0 lg:w-48 shrink-0">
                          <p className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">{p.name}</p>
                          <p className="text-xs text-gray-500 dark:text-gray-400">
                            {current.length ? describeDays(current) : `Horaire général (${describeDays(state.schedule.days)})`}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 flex-1">
                          <DayToggles
                            size="sm"
                            label={`Jours de ${p.name}`}
                            value={current}
                            onChange={(days) => setPastorDrafts((d) => ({ ...d, [p.id]: days }))}
                          />
                          {changed && (
                            <button
                              type="button"
                              onClick={() => void savePastor(p.id)}
                              disabled={savingPastor === p.id}
                              className="inline-flex items-center gap-1 rounded-md bg-cyan-600 hover:bg-cyan-700 px-2.5 py-1 text-xs font-semibold text-white disabled:opacity-50"
                            >
                              {savingPastor === p.id ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
                              Enregistrer
                            </button>
                          )}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Days without counselling                                            */
/* ------------------------------------------------------------------ */

function ClosuresCard({ state, onSaved }: { state: CounsellingDashboard; onSaved: (s: CounsellingDashboard) => void }) {
  const [adding, setAdding] = useState(false)
  const [saving, setSaving] = useState(false)
  const [removingId, setRemovingId] = useState<string | null>(null)
  const today = toLocalDateStr(new Date())
  const [form, setForm] = useState({ from: "", to: "", pastor_id: "", note: "" })

  const pastorName = (id: string | null) =>
    id ? state.pastors.find((p) => p.id === id)?.name ?? "Pasteur" : "Tous les pasteurs"

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.from || saving) return
    setSaving(true)
    const result = await addClosure({ from: form.from, to: form.to || form.from, pastor_id: form.pastor_id || null, note: form.note })
    setSaving(false)
    if (!result.ok) return void toast.error(result.error)
    onSaved(result.data)
    setForm({ from: "", to: "", pastor_id: "", note: "" })
    setAdding(false)
    toast.success("Jour bloqué. Il n'est plus proposé sur le site.")
  }

  async function remove(id: string) {
    setRemovingId(id)
    const result = await removeClosure(id)
    setRemovingId(null)
    if (!result.ok) return void toast.error(result.error)
    onSaved(result.data)
    toast.success("Jour débloqué. Il est de nouveau proposé sur le site.")
  }

  return (
    <section className={cardCls}>
      <header className="flex flex-col sm:flex-row sm:items-center gap-3 px-4 sm:px-5 py-4 border-b border-gray-100 dark:border-gray-800">
        <div className="flex items-start gap-3 flex-1 min-w-0">
          <span className="shrink-0 rounded-lg bg-rose-50 dark:bg-rose-900/20 p-2 text-rose-600 dark:text-rose-400">
            <CalendarOff size={18} />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Jours sans entretiens</h3>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Voyage, conférence, jour férié… Les jours bloqués ne sont plus proposés sur le site.
            </p>
          </div>
        </div>
        {!adding && (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 px-3.5 py-2 text-sm font-medium text-white shrink-0"
          >
            <Plus size={15} /> Bloquer un jour
          </button>
        )}
      </header>

      {adding && (
        <form onSubmit={submit} className="px-4 sm:px-5 py-4 border-b border-gray-100 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-800/30 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="block text-xs font-medium text-gray-600 dark:text-gray-400">
              Du
              <input
                type="date"
                required
                min={today}
                value={form.from}
                onChange={(e) => setForm((f) => ({ ...f, from: e.target.value, to: f.to && f.to < e.target.value ? "" : f.to }))}
                className={`${inputCls} mt-1`}
              />
            </label>
            <label className="block text-xs font-medium text-gray-600 dark:text-gray-400">
              Au <span className="font-normal">(facultatif)</span>
              <input
                type="date"
                min={form.from || today}
                value={form.to}
                onChange={(e) => setForm((f) => ({ ...f, to: e.target.value }))}
                className={`${inputCls} mt-1`}
              />
            </label>
            <label className="block text-xs font-medium text-gray-600 dark:text-gray-400">
              Concerne
              <select
                value={form.pastor_id}
                onChange={(e) => setForm((f) => ({ ...f, pastor_id: e.target.value }))}
                className={`${inputCls} mt-1`}
              >
                <option value="">Tous les pasteurs</option>
                {state.pastors.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-medium text-gray-600 dark:text-gray-400">
              Note interne <span className="font-normal">(facultatif)</span>
              <input
                value={form.note}
                maxLength={140}
                placeholder="Ex. : pasteur en voyage"
                onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
                className={`${inputCls} mt-1`}
              />
            </label>
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            « Tous les pasteurs » : aucun entretien ce jour-là. Un seul pasteur : les visiteurs peuvent encore choisir « Indifférent ».
            La note n&apos;est jamais affichée sur le site.
          </p>
          <div className="flex flex-col-reverse sm:flex-row gap-2 sm:justify-end">
            <button
              type="button"
              onClick={() => setAdding(false)}
              disabled={saving}
              className="rounded-lg px-3.5 py-2 text-sm font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={!form.from || saving}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 px-3.5 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              {saving ? <Loader2 size={15} className="animate-spin" /> : <CalendarOff size={15} />}
              Bloquer
            </button>
          </div>
        </form>
      )}

      {state.affected.length > 0 && (
        <div className="mx-4 sm:mx-5 mt-4 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20 p-3.5">
          <p className="flex items-center gap-2 text-sm font-semibold text-amber-800 dark:text-amber-300">
            <AlertTriangle size={16} />
            {state.affected.length === 1
              ? "1 personne a déjà réservé un jour bloqué : prévenez-la."
              : `${state.affected.length} personnes ont déjà réservé un jour bloqué : prévenez-les.`}
          </p>
          <ul className="mt-2 divide-y divide-amber-200/70 dark:divide-amber-800/60">
            {state.affected.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
                <span className="font-medium text-gray-900 dark:text-gray-100">{b.full_name}</span>
                <span className="text-gray-600 dark:text-gray-400">
                  {formatClosureRange({ from: b.counselling_date, to: b.counselling_date })} · {b.counselling_time}
                </span>
                <span className="ml-auto flex items-center gap-2">
                  <a href={`tel:${b.phone}`} className="inline-flex items-center gap-1 text-cyan-700 dark:text-cyan-400 hover:underline">
                    <Phone size={13} /> {b.phone}
                  </a>
                  <a
                    href={`https://wa.me/${whatsappNumber(b.phone)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-md bg-[#25D366] px-2 py-0.5 text-xs font-semibold text-white"
                  >
                    WhatsApp
                  </a>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="px-4 sm:px-5 py-3">
        {state.closures.length === 0 ? (
          <p className="py-2 text-sm text-gray-500 dark:text-gray-400">
            Aucun jour bloqué. Les entretiens suivent l&apos;horaire habituel.
          </p>
        ) : (
          <ul className="divide-y divide-gray-100 dark:divide-gray-800">
            {state.closures.map((c) => (
              <li key={c.id} className="flex items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-gray-900 dark:text-gray-100 capitalize">{formatClosureRange(c)}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {pastorName(c.pastor_id)}
                    {c.note ? ` · ${c.note}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void remove(c.id)}
                  disabled={removingId === c.id}
                  title="Débloquer ce jour"
                  aria-label={`Débloquer ${formatClosureRange(c)}`}
                  className="shrink-0 rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-gray-800 dark:hover:text-gray-200 disabled:opacity-40"
                >
                  {removingId === c.id ? <Loader2 size={16} className="animate-spin" /> : <X size={16} />}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
