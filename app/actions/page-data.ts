'use server'

import { actingBusiness } from '@/lib/acting-business'
import { ACTIVITY_SELECT, type ActivityRows } from '@/lib/activity'

// Data for the pages that load in the browser (appointments, add visit,
// campaigns). Loading it here means it follows the business an admin is
// viewing, as well as an owner's own business.

export async function getBusinessAndCustomers() {
  const { supabase, business } = await actingBusiness()
  if (!business) return null
  const { data } = await supabase.from('customers').select('id, name, phone').eq('business_id', business.id).order('name')
  return { business, customers: (data ?? []) as { id: string; name: string; phone: string }[] }
}

export async function getAppointmentsBase() {
  const { supabase, business } = await actingBusiness()
  if (!business) return null
  const [{ data: config }, { data: customers }, { count }] = await Promise.all([
    supabase.from('appointment_config').select('*').eq('business_id', business.id).maybeSingle(),
    supabase.from('customers').select('id, name, phone').eq('business_id', business.id).order('name'),
    supabase.from('appointments').select('id', { count: 'exact', head: true }).eq('business_id', business.id).eq('status', 'pending'),
  ])
  return {
    business,
    config,
    customers: (customers ?? []) as { id: string; name: string; phone: string }[],
    pendingCount: count ?? 0,
  }
}

export async function getAppointmentsOn(date: string) {
  const { supabase, business } = await actingBusiness()
  if (!business) return []
  const { data } = await supabase
    .from('appointments')
    .select('*, customers(name, phone)')
    .eq('business_id', business.id)
    .eq('appointment_date', date)
    .order('slot_time')
  return data ?? []
}

/** Bookings per slot on a day, leaving out one appointment (the one being changed) */
export async function getSlotCounts(date: string, exceptId: string) {
  const { supabase, business } = await actingBusiness()
  if (!business) return {}
  const { data } = await supabase
    .from('appointments')
    .select('slot_time')
    .eq('business_id', business.id)
    .eq('appointment_date', date)
    .neq('status', 'cancelled')
    .neq('id', exceptId)
  const counts: Record<string, number> = {}
  for (const row of data ?? []) {
    const key = (row.slot_time as string).slice(0, 5)
    counts[key] = (counts[key] ?? 0) + 1
  }
  return counts
}

export async function getCampaignCustomers() {
  const { supabase, business } = await actingBusiness()
  if (!business) return null
  const { data } = await supabase
    .from('customers')
    .select(`id, name, phone, ${ACTIVITY_SELECT}`)
    .eq('business_id', business.id)
  return { business, customers: (data ?? []) as ({ id: string; name: string; phone: string } & ActivityRows)[] }
}
