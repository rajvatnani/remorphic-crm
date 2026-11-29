// Key attributes for items. A business defines its fields in Settings as JSON;
// each item stores its values as JSON, matched to fields by name.

export type FieldType = 'text' | 'number' | 'choice' | 'link'

export interface ItemField {
  name: string
  type: FieldType
  unit?: string
  options?: string[]
  /** For a link: the button text, e.g. "View on Google Maps" */
  label?: string
}

export type Attributes = Record<string, string | number>

export const FIELDS_EXAMPLE = `[
  { "name": "Type", "type": "choice", "options": ["Plot", "Farmland", "Villa"] },
  { "name": "Total land", "type": "text" },
  { "name": "Size", "type": "number", "unit": "bigha" },
  { "name": "Distance from Indore", "type": "number", "unit": "km" },
  { "name": "Unit price", "type": "number", "unit": "lacs" },
  { "name": "Map", "type": "link", "label": "View on Google Maps" }
]`

const MAX_FIELDS = 30

/** Checks the fields JSON typed in Settings. Blank means no fields. */
export function parseFields(text: string): { ok: true; fields: ItemField[] } | { ok: false; error: string } {
  if (!text.trim()) return { ok: true, fields: [] }
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch (e) {
    return { ok: false, error: `This is not valid JSON: ${e instanceof Error ? e.message : 'check the commas, quotes and brackets'}.` }
  }
  return checkFields(raw)
}

/** Checks a fields list, from Settings or from the database */
export function checkFields(raw: unknown): { ok: true; fields: ItemField[] } | { ok: false; error: string } {
  if (!Array.isArray(raw)) return { ok: false, error: 'The fields must be a list in square brackets: [ {...}, {...} ].' }
  if (raw.length > MAX_FIELDS) return { ok: false, error: `At most ${MAX_FIELDS} fields.` }
  const fields: ItemField[] = []
  const seen = new Set<string>()
  for (let i = 0; i < raw.length; i++) {
    const at = `Field ${i + 1}`
    const f = raw[i] as Record<string, unknown>
    if (!f || typeof f !== 'object' || Array.isArray(f)) return { ok: false, error: `${at} must be { "name": ..., "type": ... }.` }
    const name = typeof f.name === 'string' ? f.name.replace(/\s+/g, ' ').trim().slice(0, 40) : ''
    if (!name) return { ok: false, error: `${at} needs a "name".` }
    const key = name.toLowerCase()
    if (seen.has(key)) return { ok: false, error: `"${name}" is listed twice.` }
    seen.add(key)
    const type = f.type ?? 'text'
    if (type !== 'text' && type !== 'number' && type !== 'choice' && type !== 'link') {
      return { ok: false, error: `"${name}": type must be "text", "number", "choice" or "link".` }
    }
    const field: ItemField = { name, type }
    if (f.unit != null) {
      if (typeof f.unit !== 'string') return { ok: false, error: `"${name}": unit must be text, like "km".` }
      if (f.unit.trim()) field.unit = f.unit.trim().slice(0, 20)
    }
    if (f.label != null) {
      if (typeof f.label !== 'string') return { ok: false, error: `"${name}": label must be text, like "View on Google Maps".` }
      if (type === 'link' && f.label.trim()) field.label = f.label.trim().slice(0, 40)
    }
    if (type === 'choice') {
      const opts = Array.isArray(f.options) ? f.options.filter(o => typeof o === 'string').map(o => o.trim()).filter(Boolean) : []
      if (!opts.length) return { ok: false, error: `"${name}": a choice needs "options", like ["Plot", "Villa"].` }
      field.options = [...new Set(opts)].slice(0, 30).map(o => o.slice(0, 40))
    }
    fields.push(field)
  }
  return { ok: true, fields }
}

/** The fields saved on a business, or none if they are missing or broken */
export function fieldsOf(business: { item_fields?: unknown }): ItemField[] {
  const res = checkFields(business.item_fields ?? [])
  return res.ok ? res.fields : []
}

/** Tidies the values sent from the item form: flat text or number values only */
export function cleanAttributes(raw: unknown): Attributes {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const out: Attributes = {}
  for (const [k, v] of Object.entries(raw as Record<string, unknown>).slice(0, 60)) {
    const key = k.replace(/\s+/g, ' ').trim().slice(0, 40)
    if (!key) continue
    if (typeof v === 'number' && Number.isFinite(v)) out[key] = v
    else if (typeof v === 'string' && v.trim()) out[key] = v.trim().slice(0, 1000)
  }
  return out
}

/** The item's value for a field (names match ignoring case) */
export function valueFor(attrs: Attributes | null | undefined, field: ItemField): string | number | undefined {
  if (!attrs) return undefined
  if (field.name in attrs) return attrs[field.name]
  const key = Object.keys(attrs).find(k => k.toLowerCase() === field.name.toLowerCase())
  return key === undefined ? undefined : attrs[key]
}

/** A value as a number, if it is one */
export function numberOf(v: string | number | undefined): number | null {
  if (typeof v === 'number') return v
  if (typeof v === 'string' && v.trim() && !Number.isNaN(Number(v.trim()))) return Number(v.trim())
  return null
}

/** How a value reads on a page, e.g. "10 bigha" */
export function showValue(field: ItemField, v: string | number | undefined): string {
  if (v === undefined || v === '') return ''
  if (field.type === 'link') return safeLink(v) ? field.label || (isMapLink(String(v)) ? 'View on Google Maps' : 'Open link') : ''
  const n = field.type === 'number' ? numberOf(v) : null
  const text = n !== null ? n.toLocaleString('en-IN', { maximumFractionDigits: 2 }) : String(v)
  return field.unit && n !== null ? `${text} ${field.unit}` : text
}

/** Values stored on an item for fields that are no longer in Settings */
export function leftoverAttributes(attrs: Attributes | null | undefined, fields: ItemField[]): [string, string | number][] {
  if (!attrs) return []
  const names = new Set(fields.map(f => f.name.toLowerCase()))
  return Object.entries(attrs).filter(([k]) => !names.has(k.toLowerCase()))
}

/** A web link that is safe to open (http or https only), or null */
export function safeLink(v: string | number | undefined): string | null {
  if (typeof v !== 'string') return null
  try {
    const url = new URL(v.trim())
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null
  } catch {
    return null
  }
}

/** Google Maps links get a map pin on the catalogue */
export function isMapLink(url: string): boolean {
  try {
    const { hostname, pathname } = new URL(url)
    return hostname === 'maps.app.goo.gl' || hostname.startsWith('maps.google.') ||
      (hostname === 'goo.gl' && pathname.startsWith('/maps')) ||
      (/(^|\.)google\.[a-z.]+$/.test(hostname) && pathname.startsWith('/maps'))
  } catch {
    return false
  }
}
