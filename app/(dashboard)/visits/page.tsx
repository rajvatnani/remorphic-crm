import { enabledModules } from '@/lib/modules'
import ModuleOff from '@/components/orders/module-off'
import { getBusinessContext } from '@/lib/get-business-context'
import VisitLog from './visit-log'

export default async function VisitsPage() {
  const ctx = await getBusinessContext()
  if (!ctx) return null
  const { supabase, business } = ctx
  if (!enabledModules(business).visits) return <ModuleOff title="Visit Log" feature="Customers" />

  const label = business.customer_label ?? 'Customer'

  const { data: visits } = await supabase
    .from('visits')
    .select('id, service, visited_at, notes, customers(id, name, phone)')
    .eq('business_id', business.id)
    .order('visited_at', { ascending: false })

  const rows = (visits ?? [])
    .filter((v: any) => v.customers)
    .map((v: any) => {
      const customer = v.customers as unknown as { id: string; name: string; phone: string }
      return {
        id: v.id,
        service: v.service,
        visitedAt: v.visited_at,
        notes: v.notes,
        customerId: customer.id,
        customerName: customer.name,
        customerPhone: customer.phone,
      }
    })

  return (
    <div className="p-6 max-w-6xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-heading text-4xl font-extrabold text-fest-ink tracking-tight">Visit Log</h1>
          <p className="text-sm text-gray-500 mt-1">{rows.length} total</p>
        </div>
      </div>

      <VisitLog visits={rows} label={label} />
    </div>
  )
}
