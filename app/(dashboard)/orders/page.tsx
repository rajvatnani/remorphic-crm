import { getBusinessContext } from '@/lib/get-business-context'
import { enabledModules } from '@/lib/modules'
import { loadOrderData } from '@/lib/orders-data'
import { formatRupees } from '@/lib/money'
import { orderTotal } from '@/types'
import ModuleOff from '@/components/orders/module-off'
import OrderList from '@/components/orders/order-list'

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>
}) {
  const ctx = await getBusinessContext()
  if (!ctx) return null
  const { supabase, business } = ctx
  if (!enabledModules(business).orders) return <ModuleOff title="Orders" feature="Orders" />

  const { new: newFor } = await searchParams
  const { orders, items, customers, categories } = await loadOrderData(supabase, business.id)

  const live = orders.filter(o => o.status !== 'cancelled')
  const due = live.filter(o => o.payment_status !== 'refunded').reduce((s, o) => s + Math.max(orderTotal(o) - o.paid_paise, 0), 0)
  const open = live.filter(o => o.status !== 'delivered').length
  const unseen = orders.filter(o => o.source === 'shop' && !o.seen_at && o.status === 'new').length

  return (
    <div className="p-6 max-w-6xl">
      <div className="mb-6">
        <h1 className="font-heading text-4xl font-extrabold text-fest-ink tracking-tight">Orders</h1>
        <p className="text-sm text-gray-500 mt-1">
          {unseen > 0 && <span className="font-semibold text-[#C81E5B]">{unseen} new from your shop · </span>}
          {open} open · {formatRupees(due)} to collect
        </p>
      </div>
      <OrderList
        orders={orders}
        items={items}
        customers={customers}
        categories={categories}
        customerLabel={business.customer_label ?? 'Customer'}
        openNewFor={newFor && customers.some(c => c.id === newFor) ? newFor : undefined}
      />
    </div>
  )
}
