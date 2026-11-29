import { enabledModules } from '@/lib/modules'
import { labelsOf } from '@/lib/labels'
import ModuleOff from '@/components/orders/module-off'
import { getBusinessContext } from '@/lib/get-business-context'
import Link from 'next/link'
import { BellRing } from 'lucide-react'
import AddLeadDialog from './add-lead-dialog'
import LeadList from './lead-list'
import type { InteractionRow } from './interaction-log'
import ExportCsvButton from '@/components/export-csv-button'
import { LEAD_STATUSES, type LeadStatus } from '@/types'

const STATUS_LABELS: Record<LeadStatus, string> = Object.fromEntries(
  LEAD_STATUSES.map(s => [s.value, s.label])
) as Record<LeadStatus, string>

function localDateStr(d: Date) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export default async function LeadsPage({
  searchParams,
}: {
  searchParams: Promise<{ open?: string }>
}) {
  const { open } = await searchParams
  const ctx = await getBusinessContext()
  if (!ctx) return null
  const { supabase, business } = ctx
  if (!enabledModules(business).leads) return <ModuleOff title={labelsOf(business).leads} feature="Leads" />

  const today = localDateStr(new Date())

  const [{ data: leads }, { count: dueCount }, { data: interactions }] = await Promise.all([
    supabase
      .from('leads')
      .select('id, name, phone, interest, status, created_at')
      .eq('business_id', business.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('lead_interactions')
      .select('id', { count: 'exact', head: true })
      .eq('business_id', business.id)
      .eq('follow_up_date', today),
    supabase
      .from('lead_interactions')
      .select('id, lead_id, type, notes, occurred_at, duration_minutes, location, amount, follow_up_date')
      .eq('business_id', business.id)
      .order('occurred_at', { ascending: false }),
  ])

  const interactionsByLead: Record<string, InteractionRow[]> = {}
  for (const i of interactions ?? []) {
    ;(interactionsByLead[i.lead_id] ??= []).push({
      id: i.id,
      type: i.type,
      notes: i.notes,
      occurredAt: i.occurred_at,
      durationMinutes: i.duration_minutes,
      location: i.location,
      amount: i.amount,
      followUpDate: i.follow_up_date,
    })
  }

  const csvRows = (leads ?? []).map((l: any) => [
    l.name,
    l.phone,
    l.interest ?? '',
    l.created_at.split('T')[0],
    STATUS_LABELS[l.status as LeadStatus],
  ])

  return (
    <div className="p-6 max-w-6xl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6">
        <div>
          <h1 className="font-heading font-heading text-4xl font-extrabold text-fest-ink tracking-tight tracking-tight">{labelsOf(business).leads}</h1>
          <p className="text-sm text-gray-500 mt-1">{leads?.length ?? 0} total</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <ExportCsvButton
            filenamePrefix="leads"
            headers={['Name', 'Phone', 'Interested In', 'Added Date', 'Status']}
            rows={csvRows}
          />
          <Link
            href="/leads/due"
            title="Due Today"
            className="inline-flex items-center gap-2 h-9 px-2.5 sm:px-3.5 rounded-lg border border-fest-line text-sm font-medium text-gray-700 hover:bg-fest-cream transition-colors"
          >
            <BellRing className="h-4 w-4" />
            <span className="hidden sm:inline">Due Today</span>
            {!!dueCount && (
              <span className="inline-flex items-center justify-center min-w-5 h-5 px-1 rounded-full bg-[#C81E5B] text-white text-xs font-semibold">
                {dueCount}
              </span>
            )}
          </Link>
          <AddLeadDialog />
        </div>
      </div>

      <LeadList leads={leads ?? []} interactionsByLead={interactionsByLead} initialOpen={open} />
    </div>
  )
}
