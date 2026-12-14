"use client"

import { useEffect, useMemo, useState } from "react"
import { CheckCircle2, Circle, Loader2, Plus, Save, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { getSundaySheet, saveSundaySheet, type BudgetOverview } from "@/app/dashboard/finances/actions"
import { formatMAD, groupLines, lastSunday, longDay, parseDay, type BudgetLine } from "@/lib/finance/budget"

const inputCls =
  "w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-950 px-3 py-2 text-sm text-gray-900 dark:text-gray-100 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20"

type Expense = { key: string; code: string; montant: string; description: string }

const num = (v: string) => {
  const n = Number(String(v).replace(/\s/g, "").replace(",", "."))
  return Number.isFinite(n) ? n : 0
}
const newKey = () => Math.random().toString(36).slice(2)

/** Hints under some income lines */
const HINTS: Record<string, string> = {
  rec_offrandes_cultes_du_vendredi: "Culte du vendredi de cette semaine",
  rec_enveloppes_speciales: "Total des enveloppes de ce dimanche",
}

export default function SundaySheet({ overview, onSaved }: { overview: BudgetOverview; onSaved: () => void }) {
  const sundays = overview.sundays
  const defaultSunday = useMemo(() => {
    const last = lastSunday()
    return sundays.find((s) => s.date <= last)?.date ?? sundays[0]?.date ?? ""
  }, [sundays])

  const [date, setDate] = useState(defaultSunday)
  const [lines, setLines] = useState<BudgetLine[]>([])
  const [recettes, setRecettes] = useState<Record<string, string>>({})
  const [depenses, setDepenses] = useState<Expense[]>([])
  const [snapshot, setSnapshot] = useState("")
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)

  const current = JSON.stringify({ recettes, depenses: depenses.map(({ key, ...d }) => d) })
  const dirty = !!snapshot && current !== snapshot

  useEffect(() => {
    if (!date) return
    let cancelled = false
    setLoading(true)
    getSundaySheet(date).then((result) => {
      if (cancelled) return
      setLoading(false)
      if (!result.ok) return void toast.error(result.error)
      const r: Record<string, string> = {}
      for (const [code, v] of Object.entries(result.data.recettes)) r[code] = String(v)
      const d = result.data.depenses.map((x) => ({ key: newKey(), code: x.code, montant: String(x.montant), description: x.description }))
      setLines(result.data.lines)
      setRecettes(r)
      setDepenses(d)
      setSnapshot(JSON.stringify({ recettes: r, depenses: d.map(({ key, ...x }) => x) }))
    })
    return () => {
      cancelled = true
    }
  }, [date])

  const incomeLines = lines.filter((l) => l.sens === "recette").sort((a, b) => a.ordre - b.ordre)
  const expenseGroups = groupLines(lines, "depense")
  const totalRec = Object.values(recettes).reduce((s, v) => s + num(v), 0)
  const totalDep = depenses.reduce((s, d) => s + num(d.montant), 0)

  function chooseSunday(d: string) {
    if (d === date) return
    if (dirty) {
      toast(`Les montants de ${longDay(date)} ne sont pas enregistrés.`, {
        action: { label: "Changer quand même", onClick: () => setDate(d) },
        cancel: { label: "Rester", onClick: () => {} },
      })
      return
    }
    setDate(d)
  }

  async function save() {
    setSaving(true)
    const result = await saveSundaySheet(
      date,
      recettes,
      depenses.map(({ code, montant, description }) => ({ code, montant, description }))
    )
    setSaving(false)
    if (!result.ok) return void toast.error(result.error)
    setSnapshot(current)
    toast.success(`Dimanche ${parseDay(date).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })} enregistré : ${formatMAD(result.data.recettes)} de recettes.`)
    onSaved()
  }

  if (!sundays.length) {
    return <p className="text-sm text-gray-500 dark:text-gray-400">Aucun dimanche à saisir pour l&apos;année en cours.</p>
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
      {/* Sundays of the year */}
      <aside className="rounded-2xl border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-sm overflow-hidden lg:self-start lg:sticky lg:top-4">
        <p className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400 border-b border-gray-100 dark:border-gray-800">
          Dimanches {overview.year?.annee}
        </p>
        <ul className="flex lg:block overflow-x-auto lg:overflow-y-auto lg:max-h-[60vh] gap-2 p-2 lg:p-1.5">
          {sundays.map((s) => {
            const done = s.recettes > 0 || s.depenses > 0
            const active = s.date === date
            return (
              <li key={s.date} className="shrink-0">
                <button
                  type="button"
                  onClick={() => chooseSunday(s.date)}
                  aria-current={active ? "date" : undefined}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left transition-colors ${
                    active ? "bg-[#edfbfd] dark:bg-[#0d2d30]/60 ring-1 ring-[#4ec2cd]" : "hover:bg-gray-50 dark:hover:bg-gray-800"
                  }`}
                >
                  {done ? <CheckCircle2 size={16} className="shrink-0 text-emerald-500" /> : <Circle size={16} className="shrink-0 text-amber-400" />}
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-gray-900 dark:text-gray-100 whitespace-nowrap">
                      {parseDay(s.date).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}
                    </span>
                    <span className={`block text-xs whitespace-nowrap ${done ? "text-gray-500 dark:text-gray-400" : "text-amber-600 dark:text-amber-400"}`}>
                      {done ? formatMAD(s.recettes) : "À saisir"}
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </aside>

      {/* Sheet of the selected Sunday */}
      <div className={`space-y-5 transition-opacity ${loading ? "opacity-50 pointer-events-none" : ""}`}>
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white first-letter:uppercase">{longDay(date)}</h3>
          {loading && <Loader2 size={16} className="animate-spin text-gray-400" />}
        </div>

        <section className="rounded-2xl border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-sm">
          <header className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-gray-100 dark:border-gray-800">
            <h4 className="text-sm font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">Recettes</h4>
            <span className="text-sm font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">{formatMAD(totalRec)}</span>
          </header>
          <div className="grid gap-x-5 gap-y-3 p-4 sm:p-5 sm:grid-cols-2">
            {incomeLines.map((l) => (
              <label key={l.code} className="block">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{l.libelle}</span>
                <div className="relative mt-1">
                  <input
                    inputMode="decimal"
                    placeholder="0"
                    value={recettes[l.code] ?? ""}
                    onChange={(e) => setRecettes((r) => ({ ...r, [l.code]: e.target.value }))}
                    className={`${inputCls} pr-14 text-right tabular-nums`}
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-400">MAD</span>
                </div>
                {HINTS[l.code] && <span className="mt-0.5 block text-xs text-gray-400">{HINTS[l.code]}</span>}
              </label>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-sm">
          <header className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-gray-100 dark:border-gray-800">
            <h4 className="text-sm font-bold uppercase tracking-wide text-[#b72736] dark:text-[#de6370]">Dépenses de la semaine</h4>
            <span className="text-sm font-semibold tabular-nums text-[#b72736] dark:text-[#de6370]">{formatMAD(totalDep)}</span>
          </header>
          <div className="p-4 sm:p-5 space-y-3">
            {depenses.length === 0 && <p className="text-sm text-gray-500 dark:text-gray-400">Aucune dépense cette semaine.</p>}
            {depenses.map((d) => (
              <div key={d.key} className="grid gap-2 sm:grid-cols-[minmax(0,1.3fr)_140px_minmax(0,1fr)_auto] items-start rounded-lg sm:rounded-none bg-gray-50 sm:bg-transparent dark:bg-gray-800/40 sm:dark:bg-transparent p-2.5 sm:p-0">
                <select
                  aria-label="Poste de dépense"
                  value={d.code}
                  onChange={(e) => setDepenses((list) => list.map((x) => (x.key === d.key ? { ...x, code: e.target.value } : x)))}
                  className={inputCls}
                >
                  <option value="">Choisir le poste…</option>
                  {expenseGroups.map((g, i) =>
                    g.groupe ? (
                      <optgroup key={`${g.groupe}-${i}`} label={g.groupe}>
                        {g.lines.map((l) => <option key={l.code} value={l.code}>{l.libelle}</option>)}
                      </optgroup>
                    ) : (
                      g.lines.map((l) => <option key={l.code} value={l.code}>{l.libelle}</option>)
                    )
                  )}
                </select>
                <div className="relative">
                  <input
                    aria-label="Montant"
                    inputMode="decimal"
                    placeholder="0"
                    value={d.montant}
                    onChange={(e) => setDepenses((list) => list.map((x) => (x.key === d.key ? { ...x, montant: e.target.value } : x)))}
                    className={`${inputCls} pr-12 text-right tabular-nums`}
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-400">MAD</span>
                </div>
                <input
                  aria-label="Description"
                  placeholder="Description (facultatif)"
                  maxLength={200}
                  value={d.description}
                  onChange={(e) => setDepenses((list) => list.map((x) => (x.key === d.key ? { ...x, description: e.target.value } : x)))}
                  className={inputCls}
                />
                <button
                  type="button"
                  onClick={() => setDepenses((list) => list.filter((x) => x.key !== d.key))}
                  aria-label="Retirer cette dépense"
                  className="justify-self-end rounded-lg p-2 text-gray-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-900/20"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setDepenses((list) => [...list, { key: newKey(), code: "", montant: "", description: "" }])}
              className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-gray-300 dark:border-gray-700 px-3 py-2 text-sm font-medium text-gray-600 dark:text-gray-300 hover:border-[#4ec2cd] hover:text-[#227077]"
            >
              <Plus size={15} /> Ajouter une dépense
            </button>
          </div>
        </section>

        <div className="sticky bottom-20 md:bottom-4 z-10 flex flex-col sm:flex-row sm:items-center justify-end gap-3 rounded-xl border border-gray-100 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 backdrop-blur px-4 py-3 shadow-lg">
          <p className="text-sm text-gray-600 dark:text-gray-400 sm:mr-auto">
            Solde du dimanche : <strong className="tabular-nums text-gray-900 dark:text-white">{formatMAD(totalRec - totalDep)}</strong>
            {dirty && <span className="ml-2 text-amber-600 dark:text-amber-400">· non enregistré</span>}
          </p>
          <button
            type="button"
            onClick={() => void save()}
            disabled={saving || loading || !dirty}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#227077] hover:bg-[#1b5a5f] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
          >
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            {dirty ? "Enregistrer ce dimanche" : "Enregistré"}
          </button>
        </div>
      </div>
    </div>
  )
}
