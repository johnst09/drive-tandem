import type { RequirementStatus } from '@/lib/types'

export const STATUS_LABEL: Record<RequirementStatus, string> = {
  not_started: 'Not started',
  requested: 'Requested',
  received: 'Received',
  verified: 'Verified',
  rejected: 'Rejected',
  waived: 'Waived',
  expired: 'Expired',
}

export const STATUS_ORDER: RequirementStatus[] = [
  'not_started', 'requested', 'received', 'verified', 'rejected', 'waived', 'expired',
]

export function fmtDate(d: string | null | undefined): string {
  if (!d) return ''
  // Plain dates (YYYY-MM-DD) are calendar days: show them without a time-zone shift.
  const date = /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(d + 'T12:00:00') : new Date(d)
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

export function fmtDateTime(d: string | null | undefined): string {
  if (!d) return ''
  return new Date(d).toLocaleString(undefined, {
    month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  })
}

export function fmtPhone(p: string | null | undefined): string {
  if (!p) return ''
  const m = p.replace(/\D/g, '').match(/^1?(\d{3})(\d{3})(\d{4})$/)
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : p
}

export function fmtBytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`
  return `${(n / 1024 / 1024).toFixed(1)} MB`
}

export function todayISO(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Adds a Postgres interval as PostgREST returns it ("1 year", "3 mons", "30 days") to today. */
export function addInterval(interval: string | null, from = new Date()): string | null {
  if (!interval) return null
  const d = new Date(from)
  let matched = false
  for (const [, n, unit] of interval.matchAll(/(\d+)\s*(year|mon|day)/g)) {
    matched = true
    const k = Number(n)
    if (unit === 'year') d.setFullYear(d.getFullYear() + k)
    else if (unit === 'mon') d.setMonth(d.getMonth() + k)
    else d.setDate(d.getDate() + k)
  }
  if (!matched) return null
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function fmtInterval(interval: string | null): string {
  if (!interval) return 'Once'
  return 'Every ' + interval.replace(/\bmons?\b/, 'months').replace(/^1 (\w+?)s?$/, '$1')
}

export function errMsg(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}
