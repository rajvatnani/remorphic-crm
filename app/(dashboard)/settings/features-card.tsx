'use client'

import { Fragment, useEffect, useState, useTransition, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { getSettings, updateBusiness } from '@/app/actions/settings'
import { cleanLabel, plural } from '@/lib/labels'
import { fieldsOf, type ItemField } from '@/lib/item-fields'
import ItemFieldsEditor from './item-fields-editor'
import { MODULES, moduleSwitches, type ModuleKey } from '@/lib/modules'
import { canSendEmail } from '@/app/actions/orders'
import ShopSettings from './shop-settings'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'

/** Switches each part of the app on or off for this business. Saves on each change. */
export default function FeaturesCard({
  extras = {},
  onModulesChange,
}: {
  /** Settings shown under a feature's switch while it is on */
  extras?: Partial<Record<ModuleKey, ReactNode>>
  onModulesChange?: (on: Record<ModuleKey, boolean>) => void
}) {
  const router = useRouter()
  const [businessId, setBusinessId] = useState<string | null>(null)
  const [switches, setSwitches] = useState<Record<ModuleKey, boolean> | null>(null)
  // Items also counts as on while Orders is on
  const on = switches && { ...switches, items: switches.items || switches.orders }
  const onKey = on && JSON.stringify(on)

  // Let the page show or hide fields that belong to a feature
  useEffect(() => {
    if (onKey) onModulesChange?.(JSON.parse(onKey))
  }, [onKey, onModulesChange])
  const [shopOn, setShopOn] = useState(false)
  const [slug, setSlug] = useState('')
  const [copied, setCopied] = useState(false)
  const [gstin, setGstin] = useState('')
  const [invoiceNote, setInvoiceNote] = useState('')
  const [invoiceSaved, setInvoiceSaved] = useState(false)
  const [alertEmail, setAlertEmail] = useState('')
  const [loginEmail, setLoginEmail] = useState('')
  const [emailReady, setEmailReady] = useState(true)
  const [alertSaved, setAlertSaved] = useState(false)
  const [codePrefix, setCodePrefix] = useState('IT')
  const [defaultLow, setDefaultLow] = useState('2')
  const [itemSaved, setItemSaved] = useState(false)
  const [aiText, setAiText] = useState('')
  const [aiSaved, setAiSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  // What this business calls its leads, customers and items
  const [names, setNames] = useState<{ lead_label: string; customer_label: string; item_label: string } | null>(null)
  const [itemFields, setItemFields] = useState<ItemField[] | null>(null)

  useEffect(() => {
    getSettings().then(res => {
      if (!res) { setError('Your business could not be loaded. Please refresh the page.'); return }
      const data = res.business
      setLoginEmail(res.loginEmail)
      setBusinessId(data.id)
      setSwitches(moduleSwitches(data))
      setItemFields(fieldsOf(data))
      setNames({ lead_label: data.lead_label ?? 'Lead', customer_label: data.customer_label ?? 'Customer', item_label: data.item_label ?? 'Item' })
      setShopOn(data.shop_enabled === true)
      setSlug(data.slug ?? '')
      setGstin(data.gstin ?? '')
      setInvoiceNote(data.invoice_note ?? '')
      setAlertEmail(data.order_alert_email ?? '')
      if (data.item_code_prefix) setCodePrefix(data.item_code_prefix)
      if (data.default_low_stock != null) setDefaultLow(String(data.default_low_stock))
      setAiText(data.ai_instructions ?? '')
    })
    canSendEmail().then(setEmailReady)
  }, [])

  function toggle(key: ModuleKey, column: string, value: boolean) {
    if (!businessId || !switches) return
    const before = switches
    setSwitches({ ...switches, [key]: value })
    setError(null)
    startTransition(async () => {
      const res = await updateBusiness({ [column]: value })
      const error = res.ok ? null : { message: res.error }
      if (error) {
        setSwitches(before)
        setError(error.message.includes('column')
          ? 'Features cannot be saved until the database update for orders has been run.'
          : error.message)
        return
      }
      router.refresh()
    })
  }

  function toggleShop(value: boolean) {
    if (!businessId) return
    setShopOn(value)
    setError(null)
    startTransition(async () => {
      const res = await updateBusiness({ shop_enabled: value })
      const error = res.ok ? null : { message: res.error }
      if (error) {
        setShopOn(!value)
        setError(error.message.includes('column')
          ? 'The shop link cannot be switched on until the database update for the shop has been run.'
          : error.message)
      }
    })
  }

  function saveInvoiceDetails(e: React.FormEvent) {
    e.preventDefault()
    if (!businessId) return
    setError(null)
    setInvoiceSaved(false)
    startTransition(async () => {
      const res = await updateBusiness({ gstin: gstin.trim().toUpperCase() || null, invoice_note: invoiceNote.trim() || null })
      const error = res.ok ? null : { message: res.error }
      if (error) {
        setError(error.message.includes('column')
          ? 'Invoice details cannot be saved until the database update for invoices has been run.'
          : error.message)
        return
      }
      setInvoiceSaved(true)
    })
  }

  function saveItemSettings(e: React.FormEvent) {
    e.preventDefault()
    if (!businessId) return
    const prefix = codePrefix.trim().toUpperCase()
    const low = Number.parseInt(defaultLow, 10)
    if (!/^[A-Z0-9]{1,6}$/.test(prefix)) { setError('The code prefix must be 1 to 6 letters or numbers, e.g. GS.'); return }
    if (!Number.isFinite(low) || low < 0) { setError('The low-stock alert must be 0 or more.'); return }
    setError(null)
    setItemSaved(false)
    startTransition(async () => {
      const res = await updateBusiness({ item_code_prefix: prefix, default_low_stock: low })
      const error = res.ok ? null : { message: res.error }
      if (error) {
        setError(error.message.includes('column')
          ? 'Item settings cannot be saved until the database update for item details has been run.'
          : error.message)
        return
      }
      setCodePrefix(prefix)
      setItemSaved(true)
      router.refresh()
    })
  }

  function saveAiInstructions(e: React.FormEvent) {
    e.preventDefault()
    if (!businessId) return
    setError(null)
    setAiSaved(false)
    startTransition(async () => {
      const res = await updateBusiness({ ai_instructions: aiText.trim().slice(0, 2000) || null })
      const error = res.ok ? null : { message: res.error }
      if (error) {
        setError(error.message.includes('column')
          ? 'AI instructions cannot be saved until the database update for them has been run.'
          : error.message)
        return
      }
      setAiSaved(true)
    })
  }

  function saveAlertEmail(e: React.FormEvent) {
    e.preventDefault()
    if (!businessId) return
    const value = alertEmail.trim()
    if (value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) { setError('Enter a valid email address, or leave it blank.'); return }
    setError(null)
    setAlertSaved(false)
    startTransition(async () => {
      const res = await updateBusiness({ order_alert_email: value || null })
      const error = res.ok ? null : { message: res.error }
      if (error) {
        setError(error.message.includes('column')
          ? 'Order emails cannot be saved until the database update for them has been run.'
          : error.message)
        return
      }
      setAlertSaved(true)
    })
  }

  const shopUrl = typeof window !== 'undefined' && slug ? `${window.location.origin}/shop/${slug}` : ''

  return (
    <Card className="shadow-none border-0">
      <CardHeader>
        <CardTitle className="text-base font-semibold">Features</CardTitle>
        <CardDescription>Customers and their visits are always on. Add what your business needs.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {!on && <p className="text-sm text-gray-400">Loading…</p>}
        {on && names && (
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-4">
              <span>
                <span className="block text-sm font-medium text-fest-ink">Customers</span>
                <span className="block text-xs text-gray-500">Always on: your customers, their visits and win-back campaigns</span>
              </span>
              <input type="checkbox" role="switch" checked disabled className="mt-1 h-4 w-4 accent-[#C81E5B]" aria-label="Customers, always on" />
            </div>
            <div className="ml-4 pl-4 border-l-2 border-fest-line pb-2">
              <NameField column="customer_label" initial={names.customer_label} fallback="Customer" example="Patient, Client, Member" onSaved={() => router.refresh()} />
            </div>
          </div>
        )}
        {on && MODULES.map(m => {
          // Items stays on while Orders is on
          const locked = m.key === 'items' && on.orders
          return (
          <Fragment key={m.key}>
          <label className={`flex items-start justify-between gap-4 ${locked ? 'cursor-default' : 'cursor-pointer'}`}>
            <span>
              <span className="block text-sm font-medium text-fest-ink">{m.label}</span>
              <span className="block text-xs text-gray-500">{locked ? 'On because Orders is on: orders are for your items' : m.description}</span>
            </span>
            <input
              type="checkbox"
              role="switch"
              checked={on[m.key]}
              disabled={pending || locked}
              onChange={e => toggle(m.key, m.column, e.target.checked)}
              className="mt-1 h-4 w-4 accent-[#C81E5B]"
            />
          </label>
          {/* Leads and Items can be renamed, e.g. Prospects or Properties */}
          {on[m.key] && names && (m.key === 'leads' || m.key === 'items') && (
            <div className="ml-4 pl-4 border-l-2 border-fest-line pb-2">
              {m.key === 'leads' ? (
                <NameField column="lead_label" initial={names.lead_label} fallback="Lead" example="Prospect, Enquiry" onSaved={() => router.refresh()} />
              ) : (
                <NameField column="item_label" initial={names.item_label} fallback="Item" example="Property, Product, Piece" onSaved={() => router.refresh()} />
              )}
            </div>
          )}
          {on[m.key] && extras[m.key] && (
            <div className="ml-4 pl-4 border-l-2 border-fest-line space-y-6 pb-2">
              {extras[m.key]}
            </div>
          )}
          </Fragment>
          )
        })}
        {on?.items && (
          <div className="ml-4 pl-4 border-l-2 border-fest-line space-y-2">
            <label className="flex items-start justify-between gap-4 cursor-pointer">
              <span>
                <span className="block text-sm font-medium text-fest-ink">Shop link</span>
                <span className="block text-xs text-gray-500">
                  {on.orders
                    ? 'A page where customers see your items and order, with no login'
                    : 'A catalogue page where people see your items and contact you on WhatsApp. Turn on Orders to let them order.'}
                </span>
              </span>
              <input
                type="checkbox"
                role="switch"
                checked={shopOn}
                disabled={pending}
                onChange={e => toggleShop(e.target.checked)}
                className="mt-1 h-4 w-4 accent-[#C81E5B]"
              />
            </label>
            {shopOn && shopUrl && (
              <div className="flex items-center gap-2">
                <code className="flex-1 min-w-0 truncate text-xs bg-fest-cream border border-fest-line rounded-lg px-2 py-1.5">{shopUrl}</code>
                <button
                  type="button"
                  onClick={() => { navigator.clipboard?.writeText(shopUrl); setCopied(true); setTimeout(() => setCopied(false), 2000) }}
                  className="text-xs font-medium text-[#C81E5B] hover:underline whitespace-nowrap"
                >
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <a href={shopUrl} target="_blank" rel="noopener noreferrer" className="text-xs font-medium text-gray-600 hover:underline whitespace-nowrap">Open</a>
              </div>
            )}
            {shopOn && businessId && <ShopSettings businessId={businessId} canOrder={on.orders} />}
            {itemFields && <ItemFieldsEditor initial={itemFields} />}
            <form onSubmit={saveItemSettings} className="space-y-2 pt-2">
              <span className="block text-sm font-medium text-fest-ink">Items</span>
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="block text-xs text-gray-500">Code prefix for new items</span>
                  <input
                    value={codePrefix}
                    onChange={e => { setCodePrefix(e.target.value.toUpperCase()); setItemSaved(false) }}
                    maxLength={6}
                    className="w-full h-8 rounded-lg border border-input px-2.5 text-sm outline-none uppercase"
                  />
                </label>
                <label className="space-y-1">
                  <span className="block text-xs text-gray-500">Default low-stock alert</span>
                  <input
                    value={defaultLow}
                    onChange={e => { setDefaultLow(e.target.value); setItemSaved(false) }}
                    inputMode="numeric"
                    className="w-full h-8 rounded-lg border border-input px-2.5 text-sm outline-none"
                  />
                </label>
              </div>
              <p className="text-[11px] text-gray-400">New items get codes like {codePrefix || 'IT'}-001. An item&apos;s own low-stock alert overrides the default.</p>
              <div className="flex items-center gap-3">
                <button type="submit" disabled={pending} className="h-8 px-3 rounded-lg text-sm font-medium text-white disabled:opacity-50" style={{ backgroundColor: '#C81E5B' }}>
                  Save item settings
                </button>
                {itemSaved && <span className="text-xs text-green-600">Saved</span>}
              </div>
            </form>
            <form onSubmit={saveAiInstructions} className="space-y-2 pt-2">
              <span className="block text-sm font-medium text-fest-ink">AI writing instructions</span>
              <span className="block text-xs text-gray-500">Used each time you tap &ldquo;Fill details from photo with AI&rdquo; on an item.</span>
              <textarea
                value={aiText}
                onChange={e => { setAiText(e.target.value); setAiSaved(false) }}
                rows={4}
                maxLength={2000}
                placeholder={'Examples:\n- Write in Hinglish, warm and short.\n- Always mention "German silver, anti-tarnish coated".\n- Put the size in the name, like "Lakshmi Ji Idol – Small".\n- End with a gifting idea for weddings or Diwali.'}
                className="w-full rounded-lg border border-input px-2.5 py-1.5 text-sm outline-none"
              />
              <div className="flex items-center gap-3">
                <button type="submit" disabled={pending} className="h-8 px-3 rounded-lg text-sm font-medium text-white disabled:opacity-50" style={{ backgroundColor: '#C81E5B' }}>
                  Save AI instructions
                </button>
                {aiSaved && <span className="text-xs text-green-600">Saved</span>}
              </div>
            </form>
            {on.orders && (
            <>
            <form onSubmit={saveAlertEmail} className="space-y-2 pt-2">
              <span className="block text-sm font-medium text-fest-ink">Email new shop orders to</span>
              <div className="flex gap-2">
                <input
                  type="email"
                  value={alertEmail}
                  onChange={e => { setAlertEmail(e.target.value); setAlertSaved(false) }}
                  placeholder="Leave blank for no emails"
                  className="flex-1 min-w-0 h-8 rounded-lg border border-input px-2.5 text-sm outline-none"
                />
                <button type="submit" disabled={pending} className="h-8 px-3 rounded-lg text-sm font-medium text-white disabled:opacity-50" style={{ backgroundColor: '#C81E5B' }}>
                  Save
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs">
                {loginEmail && alertEmail.trim() !== loginEmail && (
                  <button type="button" onClick={() => { setAlertEmail(loginEmail); setAlertSaved(false) }} className="text-[#C81E5B] hover:underline">
                    Use {loginEmail}
                  </button>
                )}
                {alertSaved && <span className="text-green-600">Saved</span>}
              </div>
              {!emailReady && alertEmail.trim() && (
                <p className="text-xs text-amber-700 bg-amber-50 rounded-lg px-2.5 py-1.5">
                  Saved, but emails will start only once email sending is set up for Custozo. WhatsApp alerts carry on meanwhile.
                </p>
              )}
            </form>
            <form onSubmit={saveInvoiceDetails} className="space-y-2 pt-2">
              <span className="block text-sm font-medium text-fest-ink">Invoice details</span>
              <input
                value={gstin}
                onChange={e => { setGstin(e.target.value); setInvoiceSaved(false) }}
                placeholder="GSTIN (optional)"
                maxLength={15}
                className="w-full h-8 rounded-lg border border-input px-2.5 text-sm outline-none uppercase placeholder:normal-case"
              />
              <textarea
                value={invoiceNote}
                onChange={e => { setInvoiceNote(e.target.value); setInvoiceSaved(false) }}
                placeholder="Note at the bottom of every invoice, e.g. exchange within 7 days"
                rows={2}
                className="w-full rounded-lg border border-input px-2.5 py-1.5 text-sm outline-none"
              />
              <div className="flex items-center gap-3">
                <button type="submit" disabled={pending} className="h-8 px-3 rounded-lg text-sm font-medium text-white disabled:opacity-50" style={{ backgroundColor: '#C81E5B' }}>
                  Save invoice details
                </button>
                {invoiceSaved && <span className="text-xs text-green-600">Saved</span>}
              </div>
            </form>
            </>
            )}
          </div>
        )}
        {error && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-md">{error}</p>}
      </CardContent>
    </Card>
  )
}

/** "Call them": what this business names its leads, customers or items */
function NameField({
  column,
  initial,
  fallback,
  example,
  onSaved,
}: {
  column: 'lead_label' | 'customer_label' | 'item_label'
  initial: string
  fallback: string
  example: string
  onSaved: () => void
}) {
  const [value, setValue] = useState(initial)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const name = cleanLabel(value, fallback)

  function save(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    startTransition(async () => {
      const res = await updateBusiness({ [column]: name })
      if (!res.ok) {
        setError(res.error.includes('column') ? 'Names can be saved once the database update for names has been run.' : res.error)
        return
      }
      setValue(name)
      setSaved(true)
      onSaved()
    })
  }

  return (
    <form onSubmit={save} className="space-y-1">
      <span className="block text-xs text-gray-500">Call them (one, e.g. {example})</span>
      <div className="flex items-center gap-2">
        <input
          value={value}
          onChange={e => { setValue(e.target.value); setSaved(false) }}
          maxLength={30}
          placeholder={fallback}
          className="h-8 w-40 rounded-lg border border-input px-2.5 text-sm outline-none"
        />
        <button type="submit" disabled={pending} className="h-8 px-3 rounded-lg text-sm font-medium text-white disabled:opacity-50" style={{ backgroundColor: '#C81E5B' }}>
          Save
        </button>
        {saved && <span className="text-xs text-green-600">Saved</span>}
      </div>
      <span className="block text-[11px] text-gray-400">Shown as &quot;{plural(name)}&quot; in the menu and pages</span>
      {error && <p className="text-xs text-red-600 bg-red-50 rounded-lg px-2.5 py-1.5">{error}</p>}
    </form>
  )
}
