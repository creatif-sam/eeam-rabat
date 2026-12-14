import { redirect } from "next/navigation"
import { createSupabaseServerClient } from "@/lib/supabase/server"
import { periodRange } from "@/lib/finance/categories"
import FinanceHub from "@/components/finances/FinanceHub"
import { getBudgetOverview, getFinanceData } from "./actions"

const VIEW_ROLES = ["admin", "pastor", "corps_pastoral", "treasurer"]
const EDIT_ROLES = ["admin", "treasurer"]

export default async function FinancesPage() {
  const supabase = await createSupabaseServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/auth/login")

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle()
  const role = (profile?.role ?? "").trim().toLowerCase()
  if (!VIEW_ROLES.includes(role)) redirect("/dashboard")

  // Current month in Morocco time, for the transactions list
  const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Africa/Casablanca" }))
  const { start, end } = periodRange("month", now)
  const [initial, overview] = await Promise.all([getFinanceData(start, end), getBudgetOverview()])

  return (
    <FinanceHub
      canEdit={EDIT_ROLES.includes(role)}
      initialOverview={overview.ok ? overview.data : null}
      overviewError={overview.ok ? null : overview.error}
      initialRange={{ start, end }}
      initialData={initial.ok ? initial.data : null}
      initialError={initial.ok ? null : initial.error}
    />
  )
}
