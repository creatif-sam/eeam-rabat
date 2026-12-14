"use client"

import { useState, useTransition } from "react"
import { CalendarCheck2, FileSpreadsheet, ListOrdered } from "lucide-react"
import { toast } from "sonner"
import { getBudgetOverview, type BudgetOverview, type FinanceData } from "@/app/dashboard/finances/actions"
import BilanView from "@/components/finances/BilanView"
import SundaySheet from "@/components/finances/SundaySheet"
import FinancesClient from "@/components/finances/FinancesClient"

type Tab = "bilan" | "dimanche" | "transactions"

/**
 * Finances: the church-year bilan (as in the spreadsheet), the treasurer's
 * weekly Sunday sheet, and the detailed list of transactions.
 */
export default function FinanceHub({
  canEdit,
  initialOverview,
  overviewError,
  initialRange,
  initialData,
  initialError,
}: {
  canEdit: boolean
  initialOverview: BudgetOverview | null
  overviewError: string | null
  initialRange: { start: string; end: string }
  initialData: FinanceData | null
  initialError: string | null
}) {
  const [overview, setOverview] = useState(initialOverview)
  const [tab, setTab] = useState<Tab>("bilan")
  const [loading, startLoading] = useTransition()

  function reload(annee?: string) {
    startLoading(async () => {
      const result = await getBudgetOverview(annee ?? overview?.year?.annee)
      if (!result.ok) return void toast.error(result.error)
      setOverview(result.data)
    })
  }

  const ready = overview && !overview.setupMissing && overview.year
  const openYear = overview?.years.find((y) => !y.cloturee)

  const tabs: { id: Tab; label: string; icon: typeof FileSpreadsheet }[] = [
    { id: "bilan", label: "Bilan", icon: FileSpreadsheet },
    ...(canEdit ? [{ id: "dimanche" as const, label: "Saisie du dimanche", icon: CalendarCheck2 }] : []),
    { id: "transactions", label: "Transactions", icon: ListOrdered },
  ]

  function selectTab(next: Tab) {
    setTab(next)
    // The Sunday sheet always works on the year in progress
    if (next === "dimanche" && openYear && overview?.year?.annee !== openYear.annee) reload(openYear.annee)
    if (next === "bilan") reload()
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white">Finances</h1>
        <p className="text-sm text-gray-600 dark:text-gray-400">
          Budget et bilan par année ecclésiale (1er octobre → 30 septembre).
        </p>
      </div>

      <div role="tablist" aria-label="Finances" className="flex gap-1 overflow-x-auto border-b border-gray-200 dark:border-gray-800">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => selectTab(id)}
            className={`-mb-px inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              tab === id
                ? "border-[#227077] text-[#227077] dark:border-[#4ec2cd] dark:text-[#90d9e0]"
                : "border-transparent text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200"
            }`}
          >
            <Icon size={16} />
            {label}
          </button>
        ))}
      </div>

      {tab !== "transactions" && !ready && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20 p-4 text-sm text-amber-900 dark:text-amber-200">
          {overviewError ? (
            overviewError
          ) : (
            <>
              <p className="font-semibold">Le budget par année ecclésiale n&apos;est pas encore installé.</p>
              <p className="mt-1">
                Les tables <code className="font-mono">finance_annees</code> et <code className="font-mono">finance_lignes</code> sont introuvables dans
                Supabase. Contactez l&apos;administrateur technique.
              </p>
            </>
          )}
        </div>
      )}

      {tab === "bilan" && ready && <BilanView data={overview} onYearChange={(a) => reload(a)} loading={loading} />}

      {tab === "dimanche" && ready && canEdit && (
        openYear && overview.year?.annee === openYear.annee ? (
          <SundaySheet key={overview.year.annee} overview={overview} onSaved={() => reload(openYear.annee)} />
        ) : (
          <p className="text-sm text-gray-500 dark:text-gray-400">{loading ? "Chargement…" : "Aucune année ecclésiale ouverte."}</p>
        )
      )}

      {tab === "transactions" && (
        <FinancesClient
          canEdit={canEdit}
          initialRange={initialRange}
          initialData={initialData}
          initialError={initialError}
          embedded
        />
      )}
    </div>
  )
}
