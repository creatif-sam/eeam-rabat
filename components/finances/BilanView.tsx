"use client"

import { Fragment, useState } from "react"
import { Check, Download, Lock, Pencil, X } from "lucide-react"
import { toast } from "sonner"
import { updateBudgetLine, type BudgetOverview } from "@/app/dashboard/finances/actions"
import { formatMAD, groupLines, type BudgetLine, type Sens } from "@/lib/finance/budget"

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : part > 0 ? 100 : 0)

function Progress({ value, sens }: { value: number; sens: Sens }) {
  // Income: higher is better. Expenses: turns red above 100 %.
  const over = sens === "depense" && value > 100
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-full min-w-[60px] overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
        <div
          className={`h-full rounded-full ${over ? "bg-[#b72736]" : sens === "recette" ? "bg-emerald-500" : "bg-[#4ec2cd]"}`}
          style={{ width: `${Math.min(value, 100)}%` }}
        />
      </div>
      <span className={`w-10 shrink-0 text-right text-xs tabular-nums ${over ? "font-semibold text-[#b72736]" : "text-gray-500 dark:text-gray-400"}`}>
        {value}%
      </span>
    </div>
  )
}

function Kpi({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone: "green" | "red" | "teal" | "gray" }) {
  const colors = {
    green: "text-emerald-600 dark:text-emerald-400",
    red: "text-[#b72736] dark:text-[#de6370]",
    teal: "text-[#227077] dark:text-[#68cbd4]",
    gray: "text-gray-900 dark:text-white",
  }
  return (
    <div className="rounded-xl border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 p-4">
      <p className="text-xs font-medium text-gray-500 dark:text-gray-400">{label}</p>
      <p className={`mt-1 text-xl sm:text-2xl font-semibold tabular-nums ${colors[tone]}`}>{value}</p>
      {sub && <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">{sub}</p>}
    </div>
  )
}

/** Inline editor for a planned amount. */
function PrevuCell({ line, editable, onSaved }: { line: BudgetLine; editable: boolean; onSaved: (v: number) => void }) {
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState(String(line.prevu))
  const [saving, setSaving] = useState(false)

  if (!editing) {
    return (
      <span className="inline-flex items-center gap-1 tabular-nums">
        {formatMAD(line.prevu)}
        {editable && (
          <button type="button" onClick={() => setEditing(true)} aria-label={`Modifier le prévu de ${line.libelle}`} className="rounded p-0.5 text-gray-300 hover:text-[#227077] dark:text-gray-600">
            <Pencil size={12} />
          </button>
        )}
      </span>
    )
  }
  async function save() {
    setSaving(true)
    const result = await updateBudgetLine(line.id, value)
    setSaving(false)
    if (!result.ok) return void toast.error(result.error)
    onSaved(Math.round(Number(value.replace(",", ".")) * 100) / 100)
    setEditing(false)
  }
  return (
    <span className="inline-flex items-center gap-1">
      <input
        autoFocus
        inputMode="decimal"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") void save()
          if (e.key === "Escape") setEditing(false)
        }}
        className="w-24 rounded border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-950 px-1.5 py-0.5 text-right text-sm tabular-nums"
      />
      <button type="button" onClick={() => void save()} disabled={saving} aria-label="Valider" className="text-emerald-600"><Check size={14} /></button>
      <button type="button" onClick={() => setEditing(false)} aria-label="Annuler" className="text-gray-400"><X size={14} /></button>
    </span>
  )
}

function LinesTable({
  title,
  sens,
  data,
  lines,
  editable,
  onPrevuSaved,
}: {
  title: string
  sens: Sens
  data: BudgetOverview
  lines: BudgetLine[]
  editable: boolean
  onPrevuSaved: (id: string, v: number) => void
}) {
  const groups = groupLines(lines, sens)
  const showPrev = !!data.previousYear
  const totalPrevu = lines.filter((l) => l.sens === sens).reduce((s, l) => s + l.prevu, 0)
  const totalReal = lines.filter((l) => l.sens === sens).reduce((s, l) => s + (data.realise[l.code] ?? 0), 0)
  const totalPrev = lines.filter((l) => l.sens === sens).reduce((s, l) => s + (data.previous[l.code] ?? 0), 0)
  const cols = showPrev ? 5 : 4

  return (
    <section className="rounded-2xl border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-sm overflow-hidden">
      <h3 className={`px-4 sm:px-5 py-3 text-sm font-bold uppercase tracking-wide ${sens === "recette" ? "text-emerald-700 dark:text-emerald-400" : "text-[#b72736] dark:text-[#de6370]"}`}>
        {title}
      </h3>
      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-y border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50 text-xs text-gray-500 dark:text-gray-400">
              <th className="px-4 sm:px-5 py-2 text-left font-semibold">Poste</th>
              <th className="px-3 py-2 text-right font-semibold">Prévu</th>
              <th className="px-3 py-2 text-right font-semibold">Réalisé</th>
              <th className="px-3 py-2 text-left font-semibold w-40">Taux</th>
              {showPrev && <th className="px-4 sm:px-5 py-2 text-right font-semibold">Bilan {data.previousYear}</th>}
            </tr>
          </thead>
          <tbody>
            {groups.map(({ groupe, lines: gl }, gi) => {
              const gPrevu = gl.reduce((s, l) => s + l.prevu, 0)
              const gReal = gl.reduce((s, l) => s + (data.realise[l.code] ?? 0), 0)
              return (
                <Fragment key={`${groupe ?? "none"}-${gi}`}>
                  {groupe && (
                    <tr className="bg-gray-50/70 dark:bg-gray-800/30">
                      <td className="px-4 sm:px-5 pt-3 pb-1.5 text-xs font-bold uppercase tracking-wide text-gray-700 dark:text-gray-300">{groupe}</td>
                      <td className="px-3 pt-3 pb-1.5 text-right text-xs font-semibold tabular-nums text-gray-600 dark:text-gray-400">{formatMAD(gPrevu)}</td>
                      <td className="px-3 pt-3 pb-1.5 text-right text-xs font-semibold tabular-nums text-gray-600 dark:text-gray-400">{formatMAD(gReal)}</td>
                      <td colSpan={cols - 3} />
                    </tr>
                  )}
                  {gl.map((l) => {
                    const real = data.realise[l.code] ?? 0
                    return (
                      <tr key={l.id} className="border-t border-gray-50 dark:border-gray-800/60">
                        <td className={`px-4 sm:px-5 py-2 text-gray-800 dark:text-gray-200 ${groupe ? "pl-7 sm:pl-8" : ""}`}>{l.libelle}</td>
                        <td className="px-3 py-2 text-right text-gray-600 dark:text-gray-400 whitespace-nowrap">
                          <PrevuCell line={l} editable={editable} onSaved={(v) => onPrevuSaved(l.id, v)} />
                        </td>
                        <td className="px-3 py-2 text-right font-medium tabular-nums text-gray-900 dark:text-gray-100 whitespace-nowrap">{formatMAD(real)}</td>
                        <td className="px-3 py-2"><Progress value={pct(real, l.prevu)} sens={sens} /></td>
                        {showPrev && (
                          <td className="px-4 sm:px-5 py-2 text-right tabular-nums text-gray-400 dark:text-gray-500 whitespace-nowrap">
                            {l.code in data.previous ? formatMAD(data.previous[l.code]) : "nouveau"}
                          </td>
                        )}
                      </tr>
                    )
                  })}
                </Fragment>
              )
            })}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-gray-200 dark:border-gray-700 font-semibold">
              <td className="px-4 sm:px-5 py-3 uppercase text-xs tracking-wide text-gray-700 dark:text-gray-300">Total {title.toLowerCase()}</td>
              <td className="px-3 py-3 text-right tabular-nums whitespace-nowrap">{formatMAD(totalPrevu)}</td>
              <td className="px-3 py-3 text-right tabular-nums whitespace-nowrap">{formatMAD(totalReal)}</td>
              <td className="px-3 py-3"><Progress value={pct(totalReal, totalPrevu)} sens={sens} /></td>
              {showPrev && <td className="px-4 sm:px-5 py-3 text-right tabular-nums text-gray-500 whitespace-nowrap">{formatMAD(totalPrev)}</td>}
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  )
}

export default function BilanView({
  data,
  onYearChange,
  loading,
}: {
  data: BudgetOverview
  onYearChange: (annee: string) => void
  loading: boolean
}) {
  const [lines, setLines] = useState(data.lines)
  const [linesFor, setLinesFor] = useState(data.year?.annee)
  // Keep the local copy in step when another year is loaded
  if (linesFor !== data.year?.annee) {
    setLines(data.lines)
    setLinesFor(data.year?.annee)
  }
  const year = data.year!
  const editable = data.canEdit && !year.cloturee

  const sum = (sens: Sens, f: (l: BudgetLine) => number) => lines.filter((l) => l.sens === sens).reduce((s, l) => s + f(l), 0)
  const recPrevu = sum("recette", (l) => l.prevu)
  const depPrevu = sum("depense", (l) => l.prevu)
  const recReal = sum("recette", (l) => data.realise[l.code] ?? 0)
  const depReal = sum("depense", (l) => data.realise[l.code] ?? 0)

  // How far into the church year we are (open year only)
  const now = Date.now()
  const start = new Date(year.debut + "T00:00:00").getTime()
  const end = new Date(year.fin + "T23:59:59").getTime()
  const elapsed = year.cloturee ? 100 : Math.max(0, Math.min(100, Math.round(((now - start) / (end - start)) * 100)))

  async function exportExcel() {
    const XLSX = await import("xlsx")
    const rows = (sens: Sens) => {
      const out: (string | number)[][] = [["Groupe", "Poste", "Prévu", "Réalisé", "Écart", ...(data.previousYear ? [`Bilan ${data.previousYear}`] : [])]]
      for (const l of lines.filter((x) => x.sens === sens).sort((a, b) => a.ordre - b.ordre)) {
        const real = data.realise[l.code] ?? 0
        out.push([l.groupe ?? "", l.libelle, l.prevu, real, real - l.prevu, ...(data.previousYear ? [data.previous[l.code] ?? ""] : [])])
      }
      const p = sum(sens, (l) => l.prevu)
      const r = sum(sens, (l) => data.realise[l.code] ?? 0)
      out.push(["", `TOTAL ${sens === "recette" ? "RECETTES" : "DÉPENSES"}`, p, r, r - p])
      return out
    }
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([[`BILAN ${year.annee}`], [], ...rows("recette")]), "Recettes")
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([[`BILAN ${year.annee}`], [], ...rows("depense")]), "Dépenses")
    XLSX.writeFile(wb, `bilan_${year.annee}.xlsx`)
  }

  return (
    <div className={`space-y-5 transition-opacity ${loading ? "opacity-60" : ""}`}>
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
        <div role="tablist" aria-label="Année ecclésiale" className="flex flex-wrap gap-2">
          {data.years.map((y) => (
            <button
              key={y.annee}
              role="tab"
              aria-selected={y.annee === year.annee}
              onClick={() => onYearChange(y.annee)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors ${
                y.annee === year.annee
                  ? "border-[#227077] bg-[#227077] text-white"
                  : "border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:border-[#4ec2cd]"
              }`}
            >
              {y.cloturee && <Lock size={12} />} {y.annee}
              <span className="text-xs font-normal opacity-80">{y.cloturee ? "clôturée" : "en cours"}</span>
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => void exportExcel()}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 dark:border-gray-700 px-3 py-1.5 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800"
        >
          <Download size={15} /> Exporter le bilan (Excel)
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Kpi label="Recettes réalisées" value={formatMAD(recReal)} sub={`${pct(recReal, recPrevu)} % du prévu (${formatMAD(recPrevu)})`} tone="green" />
        <Kpi label="Dépenses réalisées" value={formatMAD(depReal)} sub={`${pct(depReal, depPrevu)} % du prévu (${formatMAD(depPrevu)})`} tone="red" />
        <Kpi label="Solde" value={formatMAD(recReal - depReal)} sub={year.cloturee ? "Recettes − dépenses de l'année" : "Depuis le 1er octobre"} tone={recReal - depReal >= 0 ? "teal" : "red"} />
        <Kpi
          label={year.cloturee ? "Année clôturée" : "Avancement de l'année"}
          value={year.cloturee ? "Bilan officiel" : `${elapsed} %`}
          sub={year.cloturee ? "Chiffres du bilan validé" : `Du ${new Date(year.debut + "T00:00:00").toLocaleDateString("fr-FR")} au ${new Date(year.fin + "T00:00:00").toLocaleDateString("fr-FR")}`}
          tone="gray"
        />
      </div>

      {(data.nonClasse.recette > 0 || data.nonClasse.depense > 0) && (
        <p className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20 px-3.5 py-2.5 text-sm text-amber-800 dark:text-amber-300">
          Hors budget cette année : {formatMAD(data.nonClasse.recette)} de recettes et {formatMAD(data.nonClasse.depense)} de dépenses
          enregistrées sans poste. Rattachez-les à un poste depuis l&apos;onglet « Transactions ».
        </p>
      )}

      <LinesTable title="Recettes" sens="recette" data={data} lines={lines} editable={editable} onPrevuSaved={(id, v) => setLines((ls) => ls.map((l) => (l.id === id ? { ...l, prevu: v } : l)))} />
      <LinesTable title="Dépenses" sens="depense" data={data} lines={lines} editable={editable} onPrevuSaved={(id, v) => setLines((ls) => ls.map((l) => (l.id === id ? { ...l, prevu: v } : l)))} />
    </div>
  )
}
