// What a business calls its leads, customers and items (e.g. Prospect,
// Patient, Property). Stored singular; plural() makes the plural.

export interface Labels {
  lead: string
  leads: string
  customer: string
  customers: string
  item: string
  items: string
}

/** English plural for a name: Property → Properties, Patient → Patients, Class → Classes */
export function plural(word: string): string {
  const w = word.trim()
  if (!w) return w
  if (/[^aeiou]y$/i.test(w)) return w.slice(0, -1) + (w.endsWith('Y') ? 'IES' : 'ies')
  if (/(s|x|z|ch|sh)$/i.test(w)) return w + (w === w.toUpperCase() ? 'ES' : 'es')
  return w + (w === w.toUpperCase() && /[A-Z]/.test(w) ? 'S' : 's')
}

/** Tidies a name typed in Settings: one line, no extra spaces, capital first letter */
export function cleanLabel(value: string, fallback: string): string {
  const v = value.replace(/\s+/g, ' ').trim().slice(0, 30)
  return v ? v.charAt(0).toUpperCase() + v.slice(1) : fallback
}

export function labelsOf(b: { lead_label?: string | null; customer_label?: string | null; item_label?: string | null }): Labels {
  const lead = b.lead_label?.trim() || 'Lead'
  const customer = b.customer_label?.trim() || 'Customer'
  const item = b.item_label?.trim() || 'Item'
  return { lead, leads: plural(lead), customer, customers: plural(customer), item, items: plural(item) }
}
