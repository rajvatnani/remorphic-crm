'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import AuthShell from '@/components/auth-shell'
import { normalizePhone } from '@/lib/phone'

export default function SetupPage() {
  const [name, setName] = useState('')
  const [ownerName, setOwnerName] = useState('')
  const [phone, setPhone] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      router.push('/login')
      return
    }

    // Creates the business and its first member together. Row-level security
    // blocks doing this as two inserts from the browser.
    const { error } = await supabase.rpc('create_business', {
      p_name: name,
      // The type no longer changes anything; the database still asks for one
      p_type: 'other',
      p_owner_name: ownerName,
      p_phone: normalizePhone(phone),
      p_inactive_threshold_days: 60,
    })

    if (error) {
      setError(error.message)
      setLoading(false)
      return
    }

    router.push('/dashboard')
    router.refresh()
  }

  return (
    <AuthShell wide title="Set up your business" subtitle="Tell us about your business to get started">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Business Name</Label>
              <Input
                className="h-11"
                id="name"
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="e.g. City Dental Clinic"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ownerName">Owner Name</Label>
              <Input
                className="h-11"
                id="ownerName"
                value={ownerName}
                onChange={e => setOwnerName(e.target.value)}
                placeholder="Your full name"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Business Phone</Label>
              <Input
                className="h-11"
                id="phone"
                type="tel"
                value={phone}
                onChange={e => setPhone(e.target.value)}
                placeholder="98765 43210"
                required
              />
            </div>
            {error && (
              <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-xl">{error}</p>
            )}
            <Button
              type="submit"
              className="w-full h-11 text-base"
              disabled={loading}
            >
              {loading ? 'Creating…' : 'Create Business'}
            </Button>
          </form>
    </AuthShell>
  )
}
