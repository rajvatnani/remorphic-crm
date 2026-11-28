import { createClient } from '@/lib/supabase/server'
import { getBusinessContext } from '@/lib/get-business-context'

/**
 * The business a server action acts for: the signed-in owner's or staff
 * member's own, or the one an admin is viewing (admin_biz_id cookie).
 *
 * For owners and staff, `supabase` is their own client, so the database's
 * access rules apply as before. In admin view it is the service-role client
 * (the admin is trusted with every business), so queries should filter by
 * `business.id`. Database functions that work out the business from the
 * signed-in user (orders, stock) cannot run in admin view.
 */
export async function actingBusiness() {
  const ctx = await getBusinessContext()
  if (ctx) return ctx
  return { supabase: await createClient(), business: null, isAdminViewing: false }
}
