import { istDay } from '@/lib/reports'

// A customer is "seen" when they visit, place an order or have an
// appointment. Active/inactive and win-back campaigns go by the latest of these.

/** The related rows to select with a customer to work out when they were last seen */
export const ACTIVITY_SELECT = 'visits(visited_at), orders(created_at, status), appointments(appointment_date, status)'

export interface ActivityRows {
  visits?: { visited_at: string }[] | null
  orders?: { created_at: string; status: string }[] | null
  appointments?: { appointment_date: string; status: string }[] | null
}

/** The latest day (YYYY-MM-DD, India time) the customer was seen, or null */
export function lastSeen(c: ActivityRows, today = istDay(new Date())): string | null {
  let last = ''
  for (const v of c.visits ?? []) if (v.visited_at > last) last = v.visited_at.slice(0, 10)
  for (const o of c.orders ?? []) {
    if (o.status === 'cancelled') continue
    const day = istDay(o.created_at)
    if (day > last) last = day
  }
  // Appointments count once their day has come, unless cancelled
  for (const a of c.appointments ?? []) {
    if (a.status === 'cancelled' || a.appointment_date > today) continue
    if (a.appointment_date > last) last = a.appointment_date
  }
  return last || null
}

/** The first day that still counts as active, for a threshold in days */
export function activeSince(thresholdDays: number): string {
  const d = new Date()
  d.setDate(d.getDate() - thresholdDays)
  return istDay(d)
}
