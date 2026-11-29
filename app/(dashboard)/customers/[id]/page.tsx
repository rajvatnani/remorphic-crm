import { plural } from '@/lib/labels'
import { getBusinessContext } from '@/lib/get-business-context'
import { ACTIVITY_SELECT, lastSeen, activeSince, type ActivityRows } from '@/lib/activity'
import { enabledModules } from '@/lib/modules'
import { loadOrderData } from '@/lib/orders-data'
import OrderList from '@/components/orders/order-list'
import { notFound } from 'next/navigation'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import Link from 'next/link'
import { ArrowLeft, Phone, Calendar, Hash } from 'lucide-react'

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export default async function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const ctx = await getBusinessContext()
  if (!ctx) return null
  const { supabase, business } = ctx

  const { data: customer } = await supabase
    .from('customers')
    .select('*')
    .eq('id', id)
    .eq('business_id', business.id)
    .single()

  if (!customer) notFound()

  const { data: visits } = await supabase
    .from('visits')
    .select('*')
    .eq('customer_id', id)
    .eq('business_id', business.id)
    .order('visited_at', { ascending: false })

  const modules = enabledModules(business)
  const orderData = modules.orders ? await loadOrderData(supabase, business.id, id) : null

  const threshold = business.inactive_threshold_days
  const label = business.customer_label ?? 'Customer'

  const thresholdStr = activeSince(threshold)

  // Last seen: a visit, an order or an appointment
  const { data: activity } = await supabase
    .from('customers')
    .select(ACTIVITY_SELECT)
    .eq('id', id)
    .eq('business_id', business.id)
    .maybeSingle()
  const lastVisit = activity ? lastSeen(activity as ActivityRows) : null
  const isActive = lastVisit ? lastVisit >= thresholdStr : false

  return (
    <div className="p-6 max-w-4xl">
      <Link
        href="/customers"
        className="inline-flex items-center gap-2 text-sm text-gray-500 hover:text-fest-ink mb-6"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to {plural(label)}
      </Link>

      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="font-heading font-heading text-4xl font-extrabold text-fest-ink tracking-tight tracking-tight">{customer.name}</h1>
          <div className="flex items-center gap-4 mt-2 text-sm text-gray-500">
            <span className="flex items-center gap-1.5">
              <Phone className="h-3.5 w-3.5" />
              {customer.phone}
            </span>
            <span className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" />
              Since {formatDate(customer.created_at)}
            </span>
          </div>
        </div>
        <Badge
          className={
            isActive
              ? 'bg-[#C81E5B]/10 text-[#C81E5B] border-0 text-sm'
              : 'bg-amber-50 text-amber-700 border-0 text-sm'
          }
        >
          {isActive ? 'Active' : 'Inactive'}
        </Badge>
      </div>

      <div className="grid grid-cols-3 gap-4 mb-6">
        <Card className="shadow-none border-0">
          <CardHeader className="pb-1 pt-4">
            <CardTitle className="text-xs text-gray-500 font-medium">Total Visits</CardTitle>
          </CardHeader>
          <CardContent className="pb-4">
            <div className="flex items-center gap-2">
              <Hash className="h-4 w-4 text-gray-400" />
              <span className="text-2xl font-bold text-fest-ink">{visits?.length ?? 0}</span>
            </div>
          </CardContent>
        </Card>
        <Card className="shadow-none border-0">
          <CardHeader className="pb-1 pt-4">
            <CardTitle className="text-xs text-gray-500 font-medium">Last Seen</CardTitle>
          </CardHeader>
          <CardContent className="pb-4">
            <p className="text-sm font-semibold text-fest-ink">
              {lastVisit ? formatDate(lastVisit) : '—'}
            </p>
          </CardContent>
        </Card>
        <Card className="shadow-none border-0">
          <CardHeader className="pb-1 pt-4">
            <CardTitle className="text-xs text-gray-500 font-medium">Status</CardTitle>
          </CardHeader>
          <CardContent className="pb-4">
            <p className="text-sm font-semibold text-fest-ink">
              {isActive ? `Within ${threshold} days` : `${threshold}+ days ago`}
            </p>
          </CardContent>
        </Card>
      </div>

      {orderData && (
        <div className="mb-6">
          <h2 className="font-semibold text-fest-ink mb-3">Orders</h2>
          <OrderList
            compact
            orders={orderData.orders}
            items={orderData.items}
            categories={orderData.categories}
            customers={[{ id: customer.id, name: customer.name, phone: customer.phone }]}
            customerLabel={label}
            fixedCustomerId={customer.id}
          />
        </div>
      )}

      {modules.visits && (
      <div className="bg-white rounded-3xl border border-fest-line">
        <div className="px-4 py-3 border-b border-fest-line/70">
          <h2 className="font-semibold text-fest-ink">Visit History</h2>
        </div>
        {!visits?.length ? (
          <p className="text-center py-12 text-gray-400 text-sm">No visits recorded yet.</p>
        ) : (
          <div className="divide-y divide-fest-line/70">
            {(visits ?? []).map((visit: any) => (
              <div key={visit.id} className="px-4 py-4">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-medium text-fest-ink">{visit.service}</p>
                    {visit.notes && (
                      <p className="text-sm text-gray-500 mt-0.5">{visit.notes}</p>
                    )}
                  </div>
                  <span className="text-sm text-gray-400 flex-shrink-0 ml-4">
                    {formatDate(visit.visited_at)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      )}
    </div>
  )
}
