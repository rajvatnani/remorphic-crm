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

// Every business has customers, visits and campaigns. The Settings switches
// add what a kind of business needs on top. 'visits' is always on and has no
// switch (visits_enabled is no longer used).
export const MODULES: { key: ModuleKey; column: keyof Business; label: string; description: string }[] = [
  { key: 'leads', column: 'leads_enabled', label: 'Leads', description: 'Enquiries and their interactions, e.g. for real estate agents' },
  { key: 'appointments', column: 'appointments_enabled', label: 'Appointments', description: 'Slots, online booking and approvals, e.g. for doctors, turfs and courts' },
  { key: 'orders', column: 'orders_enabled', label: 'Orders and items', description: 'What you sell, orders, stock and payments, e.g. for online shops' },
]

/** How each switch is set. Columns are missing until orders_migration.sql has
 *  run: everything is on except orders then. */
export function moduleSwitches(business: Partial<Business>): Record<ModuleKey, boolean> {
  return {
    leads: business.leads_enabled !== false,
    appointments: business.appointments_enabled !== false,
    visits: true,
    orders: business.orders_enabled === true,
  }
}

/** What is on for this business */
export function enabledModules(business: Partial<Business>): Record<ModuleKey, boolean> {
  return moduleSwitches(business)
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
