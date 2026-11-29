'use client'

import { plural } from '@/lib/labels'
import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { deleteCustomer, nudgeCustomer } from '@/app/actions/customers'
import EditCustomerDialog from './edit-customer-dialog'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { SortableHead, toggleSort, type SortState } from '@/components/ui/sortable-table-head'
import { Search, Trash2, MessageCircle, CheckCircle, PlusCircle } from 'lucide-react'

interface CustomerRow {
  id: string
  name: string
  phone: string
  gender: 'male' | 'female' | 'other' | null
  dob: string | null
  lastVisit: string | null
  isActive: boolean
  totalVisits: number
  nudgeSentAt: string | null
}

function nudgeCooldownDaysLeft(nudgeSentAt: string | null): number {
  if (!nudgeSentAt) return 0
  const daysSince = (Date.now() - new Date(nudgeSentAt).getTime()) / (1000 * 60 * 60 * 24)
  return Math.max(0, Math.ceil(7 - daysSince))
}

function formatDate(dateStr: string | null) {
  if (!dateStr) return '—'
  return new Date(dateStr + 'T00:00:00').toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

type SortKey = 'name' | 'phone' | 'lastVisit' | 'status' | 'visits'

function cmp(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0
}

type StatusFilter = 'all' | 'active' | 'inactive'

export default function CustomerList({ customers, label }: { customers: CustomerRow[]; label: string }) {
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [nudgingId, setNudgingId] = useState<string | null>(null)
  const [sort, setSort] = useState<SortState<SortKey>>({ key: 'name', direction: 'asc' })
  const router = useRouter()

  async function handleNudge(customerId: string, customerName: string) {
    if (!window.confirm(`Send a WhatsApp nudge to ${customerName}?`)) return
    setNudgingId(customerId)
    const result = await nudgeCustomer(customerId)
    setNudgingId(null)
    if (result.ok) {
      router.refresh()
    } else if (result.error) {
      alert(result.error)
    }
  }

  async function handleDelete(id: string, name: string) {
    if (!window.confirm(`Delete ${name}? This will also remove their visit history. This cannot be undone.`)) {
      return
    }
    setDeletingId(id)
    try {
      await deleteCustomer(id)
      router.refresh()
    } catch (err) {
      alert(err instanceof Error ? err.message : `Failed to delete ${label.toLowerCase()}`)
    } finally {
      setDeletingId(null)
    }
  }

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return customers.filter(c => {
      if (statusFilter === 'active' && !c.isActive) return false
      if (statusFilter === 'inactive' && c.isActive) return false
      if (!query) return true
      return c.name.toLowerCase().includes(query) || c.phone.toLowerCase().includes(query)
    })
  }, [customers, search, statusFilter])

  const sorted = useMemo(() => {
    const dir = sort.direction === 'asc' ? 1 : -1
    return [...filtered].sort((a, b) => {
      switch (sort.key) {
        case 'name': return cmp(a.name, b.name) * dir
        case 'phone': return cmp(a.phone, b.phone) * dir
        case 'lastVisit': return cmp(a.lastVisit ?? '', b.lastVisit ?? '') * dir
        case 'status': return (Number(a.isActive) - Number(b.isActive)) * dir
        case 'visits': return (a.totalVisits - b.totalVisits) * dir
      }
    })
  }, [filtered, sort])

  function handleSort(key: SortKey) {
    setSort(s => toggleSort(s, key))
  }

  return (
    <div>
      <div className="flex items-center gap-3 mb-4">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder={`Search ${plural(label).toLowerCase()} by name or phone…`}
            className="w-full h-9 pl-9 pr-3 rounded-lg border border-input bg-transparent text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            autoComplete="off"
          />
        </div>
        <select
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value as StatusFilter)}
          className="h-9 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      <div className="phone-cards bg-white rounded-3xl border border-fest-line overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-fest-cream hover:bg-fest-cream">
              <SortableHead label="Name" sortKey="name" sort={sort} onSort={handleSort} />
              <SortableHead label="Phone" sortKey="phone" sort={sort} onSort={handleSort} />
              <SortableHead label="Last Seen" sortKey="lastVisit" sort={sort} onSort={handleSort} />
              <SortableHead label="Status" sortKey="status" sort={sort} onSort={handleSort} />
              <SortableHead label="Visits" sortKey="visits" sort={sort} onSort={handleSort} className="text-center" />
              <TableCell className="h-10 px-2" />
              <TableCell className="h-10 px-2" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {sorted.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-12 text-gray-400">
                  {customers.length === 0
                    ? `No ${plural(label).toLowerCase()} yet. Add your first one!`
                    : search
                      ? `No ${plural(label).toLowerCase()} match "${search}".`
                      : `No ${plural(label).toLowerCase()} match the selected status.`}
                </TableCell>
              </TableRow>
            )}
            {sorted.map(row => (
              <TableRow key={row.id} className="hover:bg-fest-cream">
                <TableCell>
                  <span className="font-medium text-fest-ink">{row.name}</span>
                </TableCell>
                <TableCell className="text-gray-600">{row.phone}</TableCell>
                <TableCell data-label="Last seen" className="text-gray-600">{formatDate(row.lastVisit)}</TableCell>
                <TableCell>
                  <Badge
                    variant={row.isActive ? 'default' : 'secondary'}
                    className={
                      row.isActive
                        ? 'bg-[#C81E5B]/10 text-[#C81E5B] hover:bg-[#C81E5B]/20 border-0'
                        : 'bg-amber-50 text-amber-700 hover:bg-amber-100 border-0'
                    }
                  >
                    {row.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                </TableCell>
                <TableCell data-label="Visits" className="text-center text-gray-600">{row.totalVisits}</TableCell>
                <TableCell className="phone-actions text-right">
                  <div className="flex items-center justify-end gap-1.5">
                    <Link
                      href={`/add-visit?customerId=${row.id}&name=${encodeURIComponent(row.name)}`}
                      className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg border border-fest-line text-gray-600 transition-colors hover:bg-fest-cream"
                      title="Log walk-in visit"
                    >
                      <PlusCircle className="h-3.5 w-3.5" /> Log Visit
                    </Link>
                    <Link
                      href={`/customers/${row.id}`}
                      className="inline-flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-lg border transition-colors hover:bg-fest-ranisoft"
                      style={{ color: '#C81E5B', borderColor: '#C81E5B' }}
                    >
                      View Visits →
                    </Link>
                  </div>
                </TableCell>
                <TableCell className="phone-actions text-right">
                  <div className="flex items-center justify-end gap-1">
                    {(() => {
                      const daysLeft = nudgeCooldownDaysLeft(row.nudgeSentAt)
                      const blocked = daysLeft > 0
                      return (
                        <button
                          onClick={() => handleNudge(row.id, row.name)}
                          disabled={nudgingId === row.id || blocked}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-colors disabled:opacity-50"
                          title={blocked ? `Nudge sent — available again in ${daysLeft} day${daysLeft === 1 ? '' : 's'}` : 'Send WhatsApp nudge'}
                        >
                          {blocked
                            ? <CheckCircle className="h-4 w-4 text-green-500" />
                            : <MessageCircle className="h-4 w-4" />
                          }
                        </button>
                      )
                    })()}
                    <EditCustomerDialog customer={row} label={label} />
                    <button
                      onClick={() => handleDelete(row.id, row.name)}
                      disabled={deletingId === row.id}
                      className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors disabled:opacity-50"
                      title={`Delete ${label.toLowerCase()}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
