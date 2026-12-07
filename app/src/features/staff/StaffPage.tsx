import { useState, type FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { supabase, must } from '@/lib/supabase'
import { staffKeys, useMe } from '@/lib/staff'
import { fmtDate } from '@/lib/format'
import type { Staff, StaffRole } from '@/lib/types'
import { PageHeader } from '@/ui/AppShell'
import { DataTable } from '@/ui/DataTable'
import { BTN } from '@/ui/atoms/buttonStyles'
import { Checkbox, ErrorText, INPUT, Label, Select } from '@/ui/forms/fields'

const ROLES: { value: StaffRole; label: string; help: string }[] = [
  { value: 'admin', label: 'Admin', help: 'Everything, including staff and rules' },
  { value: 'recruiter', label: 'Recruiter', help: 'Open cases, request and upload documents; no drug test or Clearinghouse results' },
  { value: 'safety', label: 'Safety', help: 'Verify every item, see confidential results, sign the DQ review' },
  { value: 'viewer', label: 'Viewer', help: 'Read only' },
]

export function StaffPage() {
  const { staff, me } = useMe()
  const qc = useQueryClient()
  const update = useMutation({
    mutationFn: async ({ s, patch }: { s: Staff; patch: Partial<Staff> }) => {
      must(await supabase.from('staff').update(patch).eq('user_id', s.user_id).select('user_id'))
    },
    onSettled: () => void qc.invalidateQueries({ queryKey: staffKeys.all }),
  })

  function change(s: Staff, patch: Partial<Staff>) {
    const losesAdmin = s.user_id === me?.user_id && ((patch.role && patch.role !== 'admin') || patch.is_active === false)
    if (losesAdmin && !confirm('This removes your own admin access. Continue?')) return
    update.mutate({ s, patch })
  }

  return (
    <div className="grid gap-6">
      <div>
        <PageHeader title="Staff" />
        <p className="text-sm text-fg-muted">To add someone: they open this site and sign in once with their work email, then you add that email below with a role.</p>
      </div>
      <ErrorText>{update.error?.message}</ErrorText>
      <DataTable
        rows={staff}
        rowKey={(s) => s.user_id}
        rowClassName={(s) => (s.is_active ? '' : 'opacity-50')}
        columns={[
          { id: 'name', header: 'Name', cell: (s) => s.full_name, sub: (s) => s.email },
          { id: 'role', header: 'Role', cell: (s) => <Select ariaLabel={`Role for ${s.email}`} className="w-40" value={s.role} onChange={(v) => v && change(s, { role: v as StaffRole })} options={ROLES} /> },
          { id: 'active', header: 'Active', cell: (s) => <Checkbox checked={s.is_active} onChange={(v) => change(s, { is_active: v })} /> },
          { id: 'added', header: 'Added', cell: (s) => fmtDate(s.created_at) },
        ]}
      />
      <AddStaff />
      <dl className="grid gap-1 text-sm">
        {ROLES.map((r) => <div key={r.value} className="flex gap-3"><dt className="w-24 font-medium">{r.label}</dt><dd className="text-fg-muted">{r.help}</dd></div>)}
      </dl>
    </div>
  )
}

function AddStaff() {
  const qc = useQueryClient()
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [role, setRole] = useState<StaffRole>('recruiter')
  const add = useMutation({
    mutationFn: async () => {
      must(await supabase.rpc('grant_staff', { p_email: email.trim(), p_role: role, p_full_name: name.trim() || null }))
    },
    onSuccess: () => {
      toast.success(`Added ${email.trim()} as ${role}`)
      setEmail(''); setName('')
      void qc.invalidateQueries({ queryKey: staffKeys.all })
    },
  })
  function submit(e: FormEvent) { e.preventDefault(); add.mutate() }

  return (
    <form onSubmit={submit} className="rounded-lg border border-border-subtle bg-surface-card p-4">
      <h3 className="mb-3 text-sm font-semibold">Add staff</h3>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3">
        <Label label="Email they signed in with"><input className={INPUT} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Label>
        <Label label="Name"><input className={INPUT} value={name} onChange={(e) => setName(e.target.value)} /></Label>
        <Label label="Role"><Select ariaLabel="Role" value={role} onChange={(v) => v && setRole(v as StaffRole)} options={ROLES} /></Label>
      </div>
      <div className="mt-3 flex items-center gap-3">
        <button className={`h-8 px-3 ${BTN.primary}`} disabled={add.isPending}>{add.isPending ? 'Adding…' : 'Add'}</button>
        <ErrorText>{add.error?.message}</ErrorText>
      </div>
    </form>
  )
}
