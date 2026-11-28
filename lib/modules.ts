import type { Business } from '@/types'
import {
  LayoutDashboard,
  Users,
  UserPlus,
  ClipboardList,
  Megaphone,
  CalendarDays,
  ShoppingBag,
  Package,
  BarChart3,
  type LucideIcon,
} from 'lucide-react'

export type ModuleKey = 'leads' | 'appointments' | 'visits' | 'orders'

// The Settings switches. 'visits' is the Customers switch: customers, their
// visits and win-back campaigns (stored in visits_enabled).
export const MODULES: { key: ModuleKey; column: keyof Business; label: string; description: string }[] = [
  { key: 'leads', column: 'leads_enabled', label: 'Leads', description: 'Enquiries and their interactions' },
  { key: 'visits', column: 'visits_enabled', label: 'Customers', description: 'Customers, their visits and win-back campaigns' },
  { key: 'appointments', column: 'appointments_enabled', label: 'Appointments', description: 'Slots, online booking and approvals' },
  { key: 'orders', column: 'orders_enabled', label: 'Orders and items', description: 'What you sell, orders, stock and payments. Turns on Customers too.' },
]

/** How each switch is set. Columns are missing until orders_migration.sql has
 *  run: everything is on except orders then. */
export function moduleSwitches(business: Partial<Business>): Record<ModuleKey, boolean> {
  return {
    leads: business.leads_enabled !== false,
    appointments: business.appointments_enabled !== false,
    visits: business.visits_enabled !== false,
    orders: business.orders_enabled === true,
  }
}

/** What is actually on: orders are placed by customers, so Orders and items
 *  turns Customers on as well. */
export function enabledModules(business: Partial<Business>): Record<ModuleKey, boolean> {
  const s = moduleSwitches(business)
  return { ...s, visits: s.visits || s.orders }
}

export function navItems(business: Business, short = false): { href: string; label: string; icon: LucideIcon }[] {
  const on = enabledModules(business)
  const customerLabel = (business.customer_label ?? 'Customer') + 's'
  const items: { href: string; label: string; icon: LucideIcon; show: boolean }[] = [
    { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, show: true },
    { href: '/leads', label: 'Leads', icon: UserPlus, show: on.leads },
    { href: '/customers', label: customerLabel, icon: Users, show: on.visits },
    { href: '/appointments', label: short ? 'Appts' : 'Appointments', icon: CalendarDays, show: on.appointments },
    { href: '/visits', label: short ? 'Visits' : 'Visit Log', icon: ClipboardList, show: on.visits },
    { href: '/orders', label: 'Orders', icon: ShoppingBag, show: on.orders },
    { href: '/items', label: 'Items', icon: Package, show: on.orders },
    { href: '/reports', label: 'Reports', icon: BarChart3, show: on.orders },
    { href: '/campaigns', label: 'Campaigns', icon: Megaphone, show: on.visits },
  ]
  return items.filter(i => i.show).map(({ href, label, icon }) => ({ href, label, icon }))
}
