'use client'

import { useState, useEffect, useTransition } from 'react'
import { getSlotAvailability, createOnlineBooking } from '@/app/actions/online-booking'
import { ChevronLeft, ChevronRight, CheckCircle, CalendarDays, Clock, MapPin, Upload } from 'lucide-react'
import Toran from '@/components/toran'

// ── helpers ──────────────────────────────────────────────────────────────────

function localDateStr(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function addDays(dateStr: string, n: number) {
  const d = new Date(dateStr + 'T00:00:00')
  d.setDate(d.getDate() + n)
  return localDateStr(d)
}

function generateSlots(config: { start_time: string; end_time: string; slot_duration: number }) {
  const slots: string[] = []
  const [sh, sm] = config.start_time.split(':').map(Number)
  const [eh, em] = config.end_time.split(':').map(Number)
  let mins = sh * 60 + sm
  const end = eh * 60 + em
  while (mins < end) {
    slots.push(`${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`)
    mins += config.slot_duration
  }
  return slots
}

function fmtSlot(slot: string) {
  const [h, m] = slot.split(':').map(Number)
  const p = h >= 12 ? 'PM' : 'AM'
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${p}`
}

function fmtDate(dateStr: string, opts: Intl.DateTimeFormatOptions) {
  return new Date(dateStr + 'T00:00:00').toLocaleDateString('en-US', opts)
}

/** First letter of the business name, shown when there is no photo */
function initialOf(name: string) {
  return (name.trim()[0] ?? 'B').toUpperCase()
}

const SLOT_GROUPS = [
  { key: 'morning',   label: 'Morning',   emoji: '🌅', test: (h: number) => h >= 0  && h < 12 },
  { key: 'afternoon', label: 'Afternoon', emoji: '☀️', test: (h: number) => h >= 12 && h < 17 },
  { key: 'evening',   label: 'Evening',   emoji: '🌇', test: (h: number) => h >= 17 && h < 21 },
  { key: 'night',     label: 'Night',     emoji: '🌙', test: (h: number) => h >= 21 },
]

function groupSlots(slots: string[]) {
  return SLOT_GROUPS
    .map(g => ({ ...g, slots: slots.filter(s => g.test(Number(s.split(':')[0]))) }))
    .filter(g => g.slots.length > 0)
}

// ── component ────────────────────────────────────────────────────────────────

type Step = 'pick' | 'details' | 'done'

interface Config {
  slot_duration: number
  max_per_slot: number
  start_time: string
  end_time: string
  open_days: number[]
}

interface Business {
  id: string
  name: string
  slug: string
  customer_label: string | null
  address: string | null
  photo: string | null
  price_per_slot: number | null
  payment_qr: string | null
  services_offered: string | null
}

interface GalleryPhoto {
  id: string
  url: string
}

export default function BookingForm({
  business,
  config,
  gallery,
}: {
  business: Business
  config: Config | null
  gallery: GalleryPhoto[]
}) {
  const today = localDateStr(new Date())
  const [date, setDate] = useState(() => {
    if (!config) return today
    for (let i = 0; i < 14; i++) {
      const d = addDays(today, i)
      if (config.open_days.includes(new Date(d + 'T00:00:00').getDay())) return d
    }
    return today
  })
  const [weekOffset, setWeekOffset] = useState(0)
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null)
  const [slotCounts, setSlotCounts] = useState<Record<string, number>>({})
  const [loadingSlots, setLoadingSlots] = useState(false)
  const [step, setStep] = useState<Step>('pick')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [selectedServices, setSelectedServices] = useState<string[]>([])
  const [screenshot, setScreenshot] = useState<File | null>(null)
  const [screenshotPreview, setScreenshotPreview] = useState<string | null>(null)
  const [screenshotFailed, setScreenshotFailed] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function clearScreenshot() {
    if (screenshotPreview) URL.revokeObjectURL(screenshotPreview)
    setScreenshot(null)
    setScreenshotPreview(null)
  }

  // Kept in the browser until the booking is confirmed
  function handleScreenshotSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('The payment screenshot must be a JPG, PNG or WebP image.')
      return
    }
    if (file.size > 3 * 1024 * 1024) {
      setError('The payment screenshot must be smaller than 3 MB.')
      return
    }
    clearScreenshot()
    setError(null)
    setScreenshot(file)
    setScreenshotPreview(URL.createObjectURL(file))
  }

  // Load slot availability when date changes
  useEffect(() => {
    if (!config) return
    setLoadingSlots(true)
    getSlotAvailability(business.id, date).then(counts => {
      setSlotCounts(counts)
      setLoadingSlots(false)
    })
  }, [date, business.id, config])

  if (!config) {
    return (
      <div className="min-h-screen bg-fest-cream text-fest-ink flex items-center justify-center p-4">
        <div className="bg-white rounded-[2rem] shadow-sm border border-fest-line p-10 max-w-sm w-full text-center">
          {business.photo ? (
            <img src={business.photo} alt={business.name} className="w-20 h-20 rounded-full object-cover mx-auto mb-4 shadow-md" />
          ) : (
            <div className="w-20 h-20 rounded-full bg-fest-plumdeep text-fest-marigold ring-4 ring-fest-marigold flex items-center justify-center font-display text-4xl font-bold mx-auto mb-4">{initialOf(business.name)}</div>
          )}
          <h1 className="font-display text-3xl font-bold text-fest-ink mb-1">{business.name}</h1>
          {business.address && (
            <p className="flex items-center justify-center gap-1 text-gray-400 text-sm mb-2">
              <MapPin className="w-3.5 h-3.5 shrink-0" />{business.address}
            </p>
          )}
          <p className="text-gray-500">Online booking isn't available yet. Please contact us directly.</p>
        </div>
      </div>
    )
  }

  const slots = generateSlots(config)

  // 7-day strip starting from weekOffset * 7 days
  const stripStart = addDays(today, weekOffset * 7)
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(stripStart, i))

  const dayOfWeek = (d: string) => new Date(d + 'T00:00:00').getDay()
  const isClosed = (d: string) => !config.open_days.includes(dayOfWeek(d))
  const isPastDate = (d: string) => d < today

  function isPastSlot(slot: string) {
    if (date !== today) return false
    const now = new Date()
    const [h, m] = slot.split(':').map(Number)
    return h * 60 + m <= now.getHours() * 60 + now.getMinutes()
  }

  function handleDateSelect(d: string) {
    if (isClosed(d) || isPastDate(d)) return
    setDate(d)
    setSelectedSlot(null)
    setError(null)
  }

  function handleSlotSelect(slot: string) {
    setSelectedSlot(slot)
    setError(null)
  }

  function handleContinueToDetails() {
    if (!selectedSlot) { setError('Please pick a time slot first.'); return }
    setStep('details')
    setError(null)
  }

  function handleBook() {
    if (!name.trim()) { setError('Please enter your name.'); return }
    setError(null)
    startTransition(async () => {
      let upload: FormData | undefined
      if (screenshot) {
        upload = new FormData()
        upload.set('file', screenshot)
      }
      const res = await createOnlineBooking({
        businessId: business.id,
        name,
        phone,
        date,
        slot: selectedSlot!,
        selectedServices,
      }, upload)
      if (!res.ok) {
        setError(res.error ?? 'Booking failed.')
        if (res.slotUnavailable) {
          setSelectedSlot(null)
          setStep('pick')
          setSlotCounts(await getSlotAvailability(business.id, date))
        }
        return
      }
      setScreenshotFailed(Boolean(res.screenshotFailed))
      setStep('done')
    })
  }

  const label = business.customer_label ?? 'Customer'

  // ── STEP: DONE ─────────────────────────────────────────────────────────────
  if (step === 'done') {
    return (
      <div className="min-h-screen bg-fest-cream text-fest-ink flex items-center justify-center p-4">
        <div className="bg-white rounded-[2rem] border border-fest-line shadow-md p-10 max-w-sm w-full text-center">
          <div className="flex items-center justify-center w-20 h-20 rounded-full bg-fest-leafsoft mx-auto mb-6">
            <CheckCircle className="w-10 h-10 text-fest-leaf" />
          </div>
          <h2 className="font-display text-3xl font-bold text-fest-ink mb-2">You're all set!</h2>
          <p className="text-gray-500 mb-6">
            Your booking request at <span className="font-semibold text-gray-800">{business.name}</span> for{' '}
            <span className="font-semibold text-gray-800">
              {fmtDate(date, { weekday: 'long', month: 'short', day: 'numeric' })} at {fmtSlot(selectedSlot!)}
            </span>{' '}
            has been submitted.
          </p>
          <div className="bg-fest-marigoldsoft/60 border border-fest-marigold/40 rounded-2xl px-4 py-3 text-sm text-fest-ink">
            {phone.trim()
              ? "We'll send you a WhatsApp confirmation once it's approved."
              : `${business.name} will confirm your booking.`}
          </div>
          {screenshotFailed && (
            <p className="text-sm text-red-600 bg-red-50 px-4 py-2 rounded-xl mt-3">
              Your payment screenshot could not be saved. Please send it to {business.name} directly.
            </p>
          )}
        </div>
      </div>
    )
  }

  // ── STEP: DETAILS ──────────────────────────────────────────────────────────
  if (step === 'details') {
    return (
      <div className="min-h-screen bg-fest-cream text-fest-ink flex items-start justify-center p-4 pt-16">
        <div className="bg-white rounded-[2rem] border border-fest-line shadow-md p-8 max-w-sm w-full">
          <button onClick={() => { setStep('pick'); setError(null) }} className="flex items-center gap-1 text-sm text-gray-400 hover:text-gray-600 mb-6">
            <ChevronLeft className="w-4 h-4" /> Back
          </button>

          <h2 className="font-display text-3xl font-bold text-fest-ink mb-1">Your details</h2>

          {/* Selected slot summary */}
          <div className="flex items-center gap-2 mt-3 mb-8 bg-fest-marigoldsoft/40 border border-fest-line rounded-2xl px-4 py-3">
            <CalendarDays className="w-4 h-4 shrink-0" style={{ color: '#C81E5B' }} />
            <span className="text-sm font-medium text-gray-700">
              {fmtDate(date, { weekday: 'short', month: 'short', day: 'numeric' })} · {fmtSlot(selectedSlot!)}
            </span>
          </div>

          {/* Payment QR */}
          {business.payment_qr && (
            <div className="border border-fest-line bg-fest-marigoldsoft/40 rounded-2xl p-4 mb-6">
              <p className="text-sm font-semibold text-gray-800 mb-3">Pre-pay your booking fee</p>
              <img src={business.payment_qr} alt="Payment QR" className="w-44 h-44 object-contain mx-auto rounded-xl bg-white p-2 mb-3" />
              <p className="text-xs text-gray-500 text-center mb-4">Scan the QR code to pay your booking fee in advance</p>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-gray-700">
                  Upload payment screenshot <span className="text-gray-400 font-normal">(optional)</span>
                </label>
                {screenshotPreview ? (
                  <div className="flex items-center gap-3 mt-1">
                    <img src={screenshotPreview} alt="Payment proof" className="w-16 h-16 object-cover rounded-xl border border-fest-line" />
                    <div>
                      <p className="text-xs text-green-600 font-medium mb-1">✓ Screenshot added</p>
                      <button type="button" onClick={clearScreenshot} className="text-xs text-gray-400 hover:text-red-500">Remove</button>
                    </div>
                  </div>
                ) : (
                  <label className="flex items-center justify-center gap-2 cursor-pointer border-2 border-dashed border-fest-line rounded-2xl px-4 py-3 hover:bg-fest-marigoldsoft/40 transition-colors mt-1">
                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleScreenshotSelect} className="hidden" />
                    <Upload className="w-4 h-4 text-gray-400" />
                    <span className="text-sm text-gray-500">Tap to add screenshot</span>
                  </label>
                )}
              </div>
            </div>
          )}

          {/* Services */}
          {(() => {
            const services = (business.services_offered ?? '').split(',').map(s => s.trim()).filter(Boolean)
            if (!services.length) return null
            return (
              <div className="mb-6">
                <p className="text-sm font-medium text-gray-700 mb-2">Services <span className="text-gray-400 font-normal">(optional)</span></p>
                <div className="flex flex-wrap gap-2">
                  {services.map(svc => {
                    const active = selectedServices.includes(svc)
                    return (
                      <button
                        key={svc}
                        type="button"
                        onClick={() => setSelectedServices(prev =>
                          prev.includes(svc) ? prev.filter(s => s !== svc) : [...prev, svc]
                        )}
                        className="px-4 py-2 rounded-full text-sm font-medium border-2 transition-all"
                        style={active
                          ? { backgroundColor: '#C81E5B', borderColor: '#C81E5B', color: '#fff' }
                          : { backgroundColor: '#fff', borderColor: '#F1E0C2', color: '#2B1626' }
                        }
                      >
                        {svc}
                      </button>
                    )
                  })}
                </div>
              </div>
            )
          })()}

          <div className="space-y-4 mb-6">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-gray-700">Your name</label>
              <input
                type="text"
                value={name}
                onChange={e => { setName(e.target.value); setError(null) }}
                placeholder={label}
                className="w-full h-12 px-4 rounded-full border-2 border-fest-line bg-white focus:border-fest-rani outline-none text-sm transition-colors"
                autoFocus
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-gray-700">
                WhatsApp number <span className="text-gray-400 font-normal">(optional)</span>
              </label>
              <input
                type="tel"
                value={phone}
                onChange={e => { setPhone(e.target.value); setError(null) }}
                placeholder="98765 43210"
                className="w-full h-12 px-4 rounded-full border-2 border-fest-line bg-white focus:border-fest-rani outline-none text-sm transition-colors"
              />
              <p className="text-xs text-gray-400">To send you booking updates on WhatsApp</p>
            </div>
          </div>

          {error && (
            <p className="text-sm text-red-600 bg-red-50 px-4 py-2 rounded-xl mb-4">{error}</p>
          )}

          <button
            onClick={handleBook}
            disabled={pending}
            className="w-full h-12 rounded-full text-white font-bold text-base transition-all disabled:opacity-50"
            style={{ backgroundColor: '#C81E5B' }}
          >
            {pending ? 'Booking…' : 'Confirm Booking →'}
          </button>
        </div>
      </div>
    )
  }

  // ── STEP: PICK ─────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-fest-cream text-fest-ink">
      <div className="max-w-lg mx-auto px-4 py-10">

        {/* Business header */}
        <div className="relative overflow-hidden rounded-[2rem] bg-fest-plumdeep px-6 pt-16 pb-7 mb-5 text-center text-white shadow-lg">
          <Toran />
          <div
            className="pointer-events-none absolute -bottom-24 left-1/2 h-48 w-[32rem] -translate-x-1/2 rounded-full opacity-30 blur-3xl"
            style={{ background: 'radial-gradient(closest-side, #FFB41F, #C81E5B 60%, transparent)' }}
            aria-hidden="true"
          />
          <div className="relative">
            {business.photo ? (
              <img src={business.photo} alt={business.name} className="w-24 h-24 rounded-full object-cover mx-auto mb-3 shadow-md ring-4 ring-fest-marigold" />
            ) : (
              <div className="w-20 h-20 rounded-full bg-white/10 ring-4 ring-fest-marigold flex items-center justify-center font-display text-4xl font-bold text-fest-marigold mx-auto mb-3">{initialOf(business.name)}</div>
            )}
            <h1 className="font-display text-4xl font-bold leading-tight">{business.name}</h1>
            {business.address && (
              <p className="flex items-center justify-center gap-1 text-white/70 text-sm mt-1">
                <MapPin className="w-3.5 h-3.5 shrink-0" />{business.address}
              </p>
            )}
            {business.price_per_slot != null && (
              <span className="inline-block mt-3 text-xs font-bold px-3 py-1 rounded-full bg-fest-marigold text-fest-plumdeep">
                ₹{business.price_per_slot} per slot
              </span>
            )}
            <p className="text-white/60 mt-3 text-sm">Pick a date and time below</p>
          </div>
        </div>

        {/* Gallery */}
        {gallery.length > 0 && (
          <div className="mb-4">
            <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
              {gallery.map(photo => (
                <img
                  key={photo.id}
                  src={photo.url}
                  alt="Gallery"
                  className="w-44 h-32 object-cover rounded-2xl flex-shrink-0 shadow-sm"
                />
              ))}
            </div>
          </div>
        )}

        {/* Date strip */}
        <div className="bg-white rounded-3xl shadow-sm border border-fest-line p-4 mb-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-semibold text-gray-600">
              {fmtDate(stripStart, { month: 'long', year: 'numeric' })}
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setWeekOffset(w => Math.max(0, w - 1))}
                disabled={weekOffset === 0}
                className="p-1.5 rounded-xl hover:bg-fest-cream disabled:opacity-30 transition-colors"
              >
                <ChevronLeft className="w-4 h-4 text-gray-600" />
              </button>
              <button
                onClick={() => setWeekOffset(w => w + 1)}
                className="p-1.5 rounded-xl hover:bg-fest-cream transition-colors"
              >
                <ChevronRight className="w-4 h-4 text-gray-600" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1">
            {weekDays.map(d => {
              const closed = isClosed(d) || isPastDate(d)
              const selected = d === date
              const isToday = d === today
              const dow = new Date(d + 'T00:00:00')
              return (
                <button
                  key={d}
                  onClick={() => handleDateSelect(d)}
                  disabled={closed}
                  className={`flex flex-col items-center py-2.5 px-1 rounded-2xl transition-all ${
                    selected
                      ? 'text-white shadow-md scale-105'
                      : closed
                      ? 'text-gray-300 cursor-not-allowed'
                      : 'text-gray-700 hover:bg-fest-marigoldsoft/50'
                  }`}
                  style={selected ? { backgroundColor: '#C81E5B' } : undefined}
                >
                  <span className="text-xs font-medium uppercase tracking-wide">
                    {dow.toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 2)}
                  </span>
                  <span className={`text-lg font-bold leading-tight mt-0.5 ${isToday && !selected ? 'text-fest-rani' : ''}`}>
                    {dow.getDate()}
                  </span>
                  {isToday && !selected && (
                    <span className="w-1 h-1 rounded-full mt-0.5" style={{ backgroundColor: '#C81E5B' }} />
                  )}
                </button>
              )
            })}
          </div>
        </div>

        {/* Slots */}
        <div className="bg-white rounded-3xl shadow-sm border border-fest-line p-4 mb-6">
          <div className="flex items-center gap-2 mb-4">
            <Clock className="w-4 h-4 text-gray-400" />
            <span className="text-sm font-semibold text-gray-600">
              Available times — {fmtDate(date, { weekday: 'long', month: 'short', day: 'numeric' })}
            </span>
          </div>

          {isClosed(date) ? (
            <p className="text-center text-gray-400 text-sm py-6">
              {fmtDate(date, { weekday: 'long' })} is closed for bookings. Please pick another day.
            </p>
          ) : loadingSlots ? (
            <div className="grid grid-cols-3 gap-2">
              {Array.from({ length: 9 }).map((_, i) => (
                <div key={i} className="h-11 rounded-full bg-fest-cream animate-pulse" />
              ))}
            </div>
          ) : slots.length === 0 ? (
            <p className="text-center text-gray-400 text-sm py-4">No slots configured for this day.</p>
          ) : (
            <div className="space-y-5">
              {groupSlots(slots).map(group => (
                <div key={group.key}>
                  <p className="text-xs font-bold text-fest-plum/70 uppercase tracking-wider mb-2">
                    {group.emoji} {group.label}
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {group.slots.map(slot => {
                      const count = slotCounts[slot] ?? 0
                      const full = count >= config.max_per_slot || isPastSlot(slot)
                      const chosen = slot === selectedSlot
                      return (
                        <button
                          key={slot}
                          onClick={() => !full && handleSlotSelect(slot)}
                          disabled={full}
                          className={`h-11 rounded-full text-sm font-semibold transition-all ${
                            chosen
                              ? 'text-white shadow-md scale-[1.03]'
                              : full
                              ? 'bg-fest-cream text-gray-300 cursor-not-allowed'
                              : 'bg-white border-2 border-fest-line text-gray-700 hover:border-fest-rani hover:bg-fest-marigoldsoft/50'
                          }`}
                          style={chosen ? { backgroundColor: '#C81E5B' } : undefined}
                        >
                          {fmtSlot(slot)}
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {error && (
          <p className="text-sm text-red-600 bg-red-50 px-4 py-2 rounded-xl mb-4">{error}</p>
        )}

        <button
          onClick={handleContinueToDetails}
          disabled={!selectedSlot || isClosed(date)}
          className="w-full h-14 rounded-full text-white font-bold text-base shadow-lg transition-all disabled:opacity-40 disabled:shadow-none disabled:scale-100 hover:scale-[1.01] active:scale-[0.99]"
          style={{ backgroundColor: '#C81E5B' }}
        >
          {selectedSlot ? `Book ${fmtSlot(selectedSlot)} →` : 'Select a time to continue'}
        </button>
      </div>
    </div>
  )
}
