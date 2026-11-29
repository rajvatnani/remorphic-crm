import { labelsOf } from '@/lib/labels'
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

export type ModuleKey = 'leads' | 'appointments' | 'visits' | 'items' | 'orders'

// Every business has customers, visits and campaigns. The Settings switches
// add what a kind of business needs on top. 'visits' is always on and has no
// switch (visits_enabled is no longer used).
export const MODULES: { key: ModuleKey; column: keyof Business; label: string; description: string }[] = [
  { key: 'leads', column: 'leads_enabled', label: 'Leads', description: 'Enquiries and their interactions, e.g. for real estate agents' },
  { key: 'appointments', column: 'appointments_enabled', label: 'Appointments', description: 'Slots, online booking and approvals, e.g. for doctors, turfs and courts' },
  { key: 'items', column: 'items_enabled', label: 'Items', description: 'What you sell or list, with photos and a catalogue link, e.g. for property agents' },
  { key: 'orders', column: 'orders_enabled', label: 'Orders', description: 'Orders, payments, stock and reports, and ordering from the shop link, e.g. for online shops. Turns on Items too.' },
]

/** How each switch is set. Columns are missing until orders_migration.sql has
 *  run: everything is on except orders then. */
export function moduleSwitches(business: Partial<Business>): Record<ModuleKey, boolean> {
  return {
    leads: business.leads_enabled !== false,
    appointments: business.appointments_enabled !== false,
    visits: true,
    // Before items_module_migration.sql has run, items went with orders
    items: business.items_enabled === undefined ? business.orders_enabled === true : business.items_enabled === true,
    orders: business.orders_enabled === true,
  }
}

/** What is on for this business: orders are for items, so Orders turns Items on too */
export function enabledModules(business: Partial<Business>): Record<ModuleKey, boolean> {
  const s = moduleSwitches(business)
  return { ...s, items: s.items || s.orders }
}

export function navItems(business: Business, short = false): { href: string; label: string; icon: LucideIcon }[] {
  const on = enabledModules(business)
  const names = labelsOf(business)
  const items: { href: string; label: string; icon: LucideIcon; show: boolean }[] = [
    { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, show: true },
    { href: '/leads', label: names.leads, icon: UserPlus, show: on.leads },
    { href: '/customers', label: names.customers, icon: Users, show: on.visits },
    { href: '/appointments', label: short ? 'Appts' : 'Appointments', icon: CalendarDays, show: on.appointments },
    { href: '/visits', label: short ? 'Visits' : 'Visit Log', icon: ClipboardList, show: on.visits },
    { href: '/orders', label: 'Orders', icon: ShoppingBag, show: on.orders },
    { href: '/items', label: names.items, icon: Package, show: on.items },
    { href: '/reports', label: 'Reports', icon: BarChart3, show: on.orders },
    { href: '/campaigns', label: 'Campaigns', icon: Megaphone, show: on.visits },
  ]
  return items.filter(i => i.show).map(({ href, label, icon }) => ({ href, label, icon }))
}
