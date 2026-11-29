'use server'

import { revalidatePath } from 'next/cache'
import { actingBusiness } from '@/lib/acting-business'
import { createClient } from '@/lib/supabase/server'
import { checkFields } from '@/lib/item-fields'

// Settings load and save here, on the server, so they act for the business an
// admin is viewing as well as for an owner's own business.

type Result<T = undefined> = { ok: true; data?: T } | { ok: false; error: string }

// The business columns the Settings page may change
const EDITABLE = new Set([
  'name', 'type', 'customer_label', 'phone', 'inactive_threshold_days', 'address', 'maps_url',
  'photo', 'price_per_slot', 'services_offered', 'payment_qr',
  'leads_enabled', 'appointments_enabled', 'visits_enabled', 'items_enabled', 'orders_enabled', 'shop_enabled',
  'gstin', 'invoice_note', 'order_alert_email', 'item_code_prefix', 'default_low_stock', 'ai_instructions',
  'shop_description', 'upi_id', 'delivery_flat_paise', 'free_delivery_above_paise', 'show_sold_out',
  'lead_label', 'item_label', 'item_fields',
])

export interface StaffMember {
  id: string
  user_id: string
  email: string
  created_at: string
}

async function staffOf(businessId: string) {
  const { supabase } = await actingBusiness()
  const { data, error } = await supabase
    .from('business_users')
    .select('id, user_id, email, created_at')
    .eq('business_id', businessId)
    .order('created_at')
  return error ? null : (data as StaffMember[])
}

/** Everything the Settings page shows */
export async function getSettings() {
  const { supabase, business, isAdminViewing } = await actingBusiness()
  if (!business) return null
  const { data: { user } } = await (await createClient()).auth.getUser()
  const [types, gallery, config, staff] = await Promise.all([
    supabase.from('business_types').select('*').order('label'),
    supabase.from('business_gallery').select('id, url').eq('business_id', business.id).order('created_at'),
    supabase.from('appointment_config').select('*').eq('business_id', business.id).maybeSingle(),
    staffOf(business.id),
  ])
  return {
    business,
    isAdminViewing,
    currentUserId: user?.id ?? null,
    loginEmail: user?.email ?? '',
    businessTypes: types.data ?? [],
    gallery: (gallery.data ?? []) as { id: string; url: string }[],
    config: config.data,
    staff,
  }
}

export async function getStaff(): Promise<StaffMember[] | null> {
  const { business } = await actingBusiness()
  return business ? staffOf(business.id) : null
}

/** Saves some of the business's own columns */
export async function updateBusiness(fields: Record<string, unknown>): Promise<Result> {
  const bad = Object.keys(fields).find(k => !EDITABLE.has(k))
  if (bad) return { ok: false, error: `${bad} cannot be changed here.` }
  // Key attributes are checked here too, not only in the browser
  if ('item_fields' in fields) {
    const checked = checkFields(fields.item_fields)
    if (!checked.ok) return { ok: false, error: checked.error }
    fields = { ...fields, item_fields: checked.fields }
  }
  const { supabase, business } = await actingBusiness()
  if (!business) return { ok: false, error: 'Your business could not be found. Please refresh the page.' }
  const { data, error } = await supabase.from('businesses').update(fields).eq('id', business.id).select('id')
  if (error) return { ok: false, error: error.message }
  // Access rules skip rows silently, so check that one was saved
  if (!data?.length) return { ok: false, error: 'Nothing was saved. You may no longer have access to this business.' }
  revalidatePath('/', 'layout')
  return { ok: true }
}

const IMAGE_TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }

/**
 * Uploads a business image. `kind` decides where it goes: the profile photo,
 * the payment QR, a gallery photo (also listed in the gallery) or an item photo.
 */
export async function uploadBusinessImage(
  kind: 'photo' | 'qr' | 'gallery' | 'item',
  form: FormData
): Promise<Result<{ url: string; id?: string }>> {
  const file = form.get('file')
  if (!(file instanceof File)) return { ok: false, error: 'No image was sent.' }
  const ext = IMAGE_TYPES[file.type]
  if (!ext) return { ok: false, error: 'Images must be JPG, PNG or WebP.' }
  if (file.size > 3.5 * 1024 * 1024) return { ok: false, error: 'Images must be smaller than 3.5 MB.' }

  const { supabase, business } = await actingBusiness()
  if (!business) return { ok: false, error: 'Your business could not be found. Please refresh the page.' }

  const path =
    kind === 'photo' ? `${business.id}/photo-${Date.now()}.${ext}` :
    kind === 'qr' ? `${business.id}/payment-qr-${Date.now()}.${ext}` :
    kind === 'gallery' ? `${business.id}/gallery/${Date.now()}.${ext}` :
    `${business.id}/items/${crypto.randomUUID()}.${ext}`

  const { error } = await supabase.storage.from('business-photos').upload(path, file, { contentType: file.type })
  if (error) return { ok: false, error: error.message }
  const url = supabase.storage.from('business-photos').getPublicUrl(path).data.publicUrl as string

  if (kind === 'gallery') {
    const { data: row, error: rowErr } = await supabase
      .from('business_gallery')
      .insert({ business_id: business.id, url })
      .select('id')
      .single()
    if (rowErr) return { ok: false, error: rowErr.message }
    return { ok: true, data: { url, id: row.id } }
  }
  return { ok: true, data: { url } }
}

export async function deleteGalleryPhoto(photoId: string): Promise<Result> {
  const { supabase, business } = await actingBusiness()
  if (!business) return { ok: false, error: 'Your business could not be found. Please refresh the page.' }
  const { error } = await supabase.from('business_gallery').delete().eq('id', photoId).eq('business_id', business.id)
  if (error) return { ok: false, error: error.message }
  return { ok: true }
}
