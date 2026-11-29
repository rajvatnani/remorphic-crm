'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { updateBusiness } from '@/app/actions/settings'
import { parseFields, FIELDS_EXAMPLE, type ItemField } from '@/lib/item-fields'

/** The key attributes every item has, typed as JSON */
export default function ItemFieldsEditor({ initial }: { initial: ItemField[] }) {
  const router = useRouter()
  const [text, setText] = useState(initial.length ? JSON.stringify(initial, null, 2) : '')
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [pending, startTransition] = useTransition()

  function save(e: React.FormEvent) {
    e.preventDefault()
    const res = parseFields(text)
    if (!res.ok) { setError(res.error); return }
    setError(null)
    startTransition(async () => {
      const out = await updateBusiness({ item_fields: res.fields })
      if (!out.ok) {
        setError(out.error.includes('column') ? 'Item fields can be saved once the database update for them has been run.' : out.error)
        return
      }
      setText(res.fields.length ? JSON.stringify(res.fields, null, 2) : '')
      setSaved(true)
      router.refresh()
    })
  }

  return (
    <form onSubmit={save} className="space-y-2 pt-2">
      <span className="block text-sm font-medium text-fest-ink">Key attributes</span>
      <span className="block text-xs text-gray-500">
        Fields every item has, shown on the item form and the catalogue, with filters. Types: &quot;text&quot;, &quot;number&quot; (with an
        optional &quot;unit&quot;), &quot;choice&quot; (with &quot;options&quot;) or &quot;link&quot; (with an optional button
        &quot;label&quot;, e.g. a Google Maps link). Leave empty for none.
      </span>
      <textarea
        value={text}
        onChange={e => { setText(e.target.value); setSaved(false); setError(null) }}
        rows={Math.min(14, Math.max(6, text.split('\n').length + 1))}
        spellCheck={false}
        placeholder={FIELDS_EXAMPLE}
        className="w-full rounded-lg border border-input px-2.5 py-2 font-mono text-xs leading-relaxed outline-none focus:border-fest-rani"
      />
      {!text.trim() && (
        <button type="button" onClick={() => setText(FIELDS_EXAMPLE)} className="text-xs font-medium text-fest-rani hover:underline">
          Start from the example
        </button>
      )}
      <p className="text-[11px] text-gray-400">
        Items keep their values when you change these. A renamed field starts blank; the old value stays on the item and shows on its form.
      </p>
      {error && <p className="text-xs text-red-600 bg-red-50 rounded-lg px-2.5 py-1.5">{error}</p>}
      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending} className="h-8 px-3 rounded-lg text-sm font-medium text-white disabled:opacity-50" style={{ backgroundColor: '#C81E5B' }}>
          Save key attributes
        </button>
        {saved && <span className="text-xs text-green-600">Saved</span>}
      </div>
    </form>
  )
}
