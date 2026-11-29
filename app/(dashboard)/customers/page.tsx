import { plural } from '@/lib/labels'
import { getBusinessContext } from '@/lib/get-business-context'
import AddCustomerDialog from './add-customer-dialog'
import CustomerList from './customer-list'
import ExportCsvButton from '@/components/export-csv-button'
import { ACTIVITY_SELECT, lastSeen, activeSince } from '@/lib/activity'

export default async function CustomersPage() {
  const ctx = await getBusinessContext()
  if (!ctx) return null
  const { supabase, business } = ctx

  const threshold = business.inactive_threshold_days
  const label = business.customer_label ?? 'Customer'

  const thresholdStr = activeSince(threshold)

  const { data: customers } = await supabase
    .from('customers')
    .select(`id, name, phone, gender, dob, created_at, nudge_sent_at, ${ACTIVITY_SELECT}`)
    .eq('business_id', business.id)
    .order('created_at', { ascending: false })

  const rows = (customers ?? []).map((c: any) => {
    const customerVisits = c.visits as { visited_at: string }[]
    // Last seen: a visit, an order or an appointment
    const lastVisit = lastSeen(c)
    const isActive = lastVisit ? lastVisit >= thresholdStr : false
    return {
      id: c.id,
      name: c.name,
      phone: c.phone,
      gender: c.gender as 'male' | 'female' | 'other' | null,
      dob: c.dob as string | null,
      lastVisit,
      isActive,
      totalVisits: customerVisits.length,
      nudgeSentAt: (c.nudge_sent_at as string | null) ?? null,
    }
  })

  const csvRows = rows.map((c: any) => [
    c.name,
    c.phone,
    c.gender ? c.gender.charAt(0).toUpperCase() + c.gender.slice(1) : '',
    c.dob ?? '',
    c.isActive ? 'Active' : 'Inactive',
    c.totalVisits,
  ])

  return (
    <div className="p-6 max-w-6xl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6">
        <div>
          <h1 className="font-heading font-heading text-4xl font-extrabold text-fest-ink tracking-tight tracking-tight">{plural(label)}</h1>
          <p className="text-sm text-gray-500 mt-1">{rows.length} total</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <ExportCsvButton
            filenamePrefix={`${plural(label).toLowerCase()}`}
            headers={['Name', 'Phone', 'Gender', 'Date of Birth', 'Status', 'Visits']}
            rows={csvRows}
          />
          <AddCustomerDialog label={label} />
        </div>
      </div>

      <CustomerList label={label} customers={rows} />
    </div>
  )
}
