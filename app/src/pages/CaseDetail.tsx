import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase, must } from '../lib/supabase'
import { useSession } from '../lib/session'
import { useAsync } from '../lib/useAsync'
import { errMsg, fmtDate, fmtPhone } from '../lib/format'
import { NTCI_APPLICATION_URL } from '../lib/config'
import Checklist from '../components/Checklist'
import EditForm, { type Field } from '../components/EditForm'
import ChecksPanel from '../components/ChecksPanel'
import EmployersPanel from '../components/EmployersPanel'
import DocumentsPanel from '../components/DocumentsPanel'
import Activity from '../components/Activity'
import type {
  BackgroundCheck, CaseEvent, CaseRequirement, Document, Driver, EmploymentHistory, Lead, OnboardingCase, Truck,
} from '../lib/types'

type Tab = 'checklist' | 'people' | 'checks' | 'employers' | 'documents' | 'activity'

interface CaseData {
  c: OnboardingCase & { leads: Lead }
  reqs: CaseRequirement[]
  drivers: Driver[]
  trucks: Truck[]
  docs: Document[]
  checks: BackgroundCheck[]
  employers: EmploymentHistory[]
  events: CaseEvent[]
}

async function loadCase(id: string): Promise<CaseData> {
  const [c, reqs, drivers, trucks, docs, checks, events] = await Promise.all([
    supabase.from('onboarding_cases').select('*, leads(*)').eq('id', id).single(),
    supabase.from('case_requirements').select('*').eq('case_id', id),
    supabase.from('ob_drivers').select('*').eq('case_id', id).order('created_at'),
    supabase.from('ob_trucks').select('*').eq('case_id', id).order('created_at'),
    supabase.from('ob_documents').select('*').eq('case_id', id).order('created_at', { ascending: false }),
    supabase.from('background_checks').select('*').eq('case_id', id).order('created_at'),
    supabase.from('case_events').select('*').eq('case_id', id).order('at', { ascending: false }).limit(200),
  ])
  const ds = must(drivers) as Driver[]
  const employers = ds.length
    ? (must(await supabase.from('employment_history').select('*').in('driver_id', ds.map((d) => d.id)).order('from_on', { ascending: false, nullsFirst: false })) as EmploymentHistory[])
    : []
  return {
    c: must(c) as CaseData['c'],
    reqs: must(reqs) as CaseRequirement[],
    drivers: ds,
    trucks: must(trucks) as Truck[],
    docs: must(docs) as Document[],
    checks: must(checks) as BackgroundCheck[],
    employers,
    events: must(events) as CaseEvent[],
  }
}

const DRIVER_FIELDS: Field[] = [
  { key: 'first_name', label: 'First name' },
  { key: 'last_name', label: 'Last name' },
  { key: 'phone_number', label: 'Phone', type: 'tel' },
  { key: 'email', label: 'Email', type: 'email' },
  { key: 'date_of_birth', label: 'Date of birth', type: 'date' },
  { key: 'license_state', label: 'CDL state', upper: true, placeholder: 'IL' },
  { key: 'cdl_number', label: 'CDL number', upper: true },
  { key: 'cdl_class', label: 'CDL class', type: 'select', options: ['A', 'B', 'C'].map((v) => ({ value: v, label: v })) },
  { key: 'cdl_expires_on', label: 'CDL expires', type: 'date' },
  { key: 'driver_type', label: 'Driver type', type: 'select', options: [
    { value: 'OWNER_OPERATOR', label: 'Owner-operator' },
    { value: 'FLEET_DRIVER', label: "Fleet owner's driver" },
    { value: 'COMPANY_DRIVER', label: 'Company driver' },
  ] },
  { key: 'hired_on', label: 'Hired on', type: 'date' },
]

const TRUCK_FIELDS: Field[] = [
  { key: 'owner_business', label: 'Owner business (lessor)', wide: true },
  { key: 'unit_number', label: 'Unit number' },
  { key: 'vin', label: 'VIN', upper: true },
  { key: 'model_year', label: 'Year', type: 'number' },
  { key: 'make', label: 'Make' },
  { key: 'model', label: 'Model' },
  { key: 'license_plate', label: 'Plate', upper: true },
  { key: 'license_plate_state', label: 'Plate state', upper: true },
  { key: 'cab_type', label: 'Cab', type: 'select', options: [{ value: 'DAY_CAB', label: 'Day cab' }, { value: 'SLEEPER', label: 'Sleeper' }] },
  { key: 'tare_weight_lbs', label: 'Tare weight (lb)', type: 'number' },
  { key: 'eld_serial', label: 'ELD serial', upper: true },
]

export default function CaseDetail() {
  const { id = '' } = useParams()
  const { stages, staff, canEdit, is, staffName } = useSession()
  const [tab, setTab] = useState<Tab>('checklist')
  const { data, error, loading, reload } = useAsync(() => loadCase(id), [id])

  if (error) return <p className="error">{error}</p>
  if (!data) return <p className="muted">{loading ? 'Loading…' : 'Case not found.'}</p>

  const { c, reqs, drivers, trucks, docs, checks, employers, events } = data
  const lead = c.leads
  const locked = c.status === 'withdrawn' || c.status === 'disqualified'
  const stage = stages.find((s) => s.code === c.stage)
  const reqDone = reqs.filter((r) => ['verified', 'waived'].includes(r.status)).length

  async function updateCase(patch: Partial<OnboardingCase>) {
    must(await supabase.from('onboarding_cases').update(patch).eq('id', id).select('id'))
    await reload()
  }

  async function saveDriver(driverId: string, patch: Record<string, unknown>) {
    must(await supabase.from('ob_drivers').update(patch).eq('id', driverId).select('id'))
    await reload()
  }
  async function saveTruck(truckId: string, patch: Record<string, unknown>) {
    must(await supabase.from('ob_trucks').update(patch).eq('id', truckId).select('id'))
    await reload()
  }

  const tabs: [Tab, string][] = [
    ['checklist', 'Checklist'],
    ['people', `Driver${drivers.length > 1 ? 's' : ''} and truck${trucks.length > 1 ? 's' : ''}`],
    ['checks', `Checks (${checks.length})`],
    ['employers', `Previous employers (${employers.length})`],
    ['documents', `Files (${docs.length})`],
    ['activity', 'Activity'],
  ]

  return (
    <div className="case">
      <div className="crumbs"><Link to="/">Cases</Link> / {lead.full_name || 'No name'}</div>
      <header className="case-head card">
        <div className="case-title">
          <h1>{lead.full_name || 'No name'}</h1>
          <span className={`pill case-${c.status}`}>{c.status}</span>
          {c.status === 'active' && stage && <span className="pill stage">{stage.seq}. {stage.label}</span>}
        </div>
        <div className="case-facts">
          {lead.phone && <a href={`tel:${lead.phone}`}>{fmtPhone(lead.phone)}</a>}
          {lead.email && <a href={`mailto:${lead.email}`}>{lead.email}</a>}
          <span>Program {c.program}</span>
          <span>Source {lead.source}{lead.score != null && ` · score ${lead.score}`}</span>
          <span>Opened {fmtDate(c.created_at)}</span>
          {c.completed_at && <span>Onboarded {fmtDate(c.completed_at)}</span>}
          <span>{reqDone} of {reqs.length} items verified or waived</span>
        </div>
        {c.end_reason && <p className="error">Reason: {c.end_reason}</p>}
        <div className="case-controls">
          <label><span>Assigned to</span>
            <select disabled={!canEdit} value={c.assigned_to ?? ''} onChange={(e) => updateCase({ assigned_to: e.target.value || null })}>
              <option value="">Nobody</option>
              {staff.filter((s) => s.is_active && s.role !== 'viewer').map((s) => <option key={s.user_id} value={s.user_id}>{s.full_name || s.email}</option>)}
            </select>
          </label>
          <label><span>Target start</span>
            <input type="date" disabled={!canEdit} value={c.target_start_on ?? ''} onChange={(e) => updateCase({ target_start_on: e.target.value || null })} />
          </label>
          <div className="spacer" />
          <CopyLink />
          {canEdit && <EndCase c={c} isAdmin={is('admin')} onUpdate={updateCase} />}
        </div>
        {lead.notes && <p className="muted small">Lead notes: {lead.notes}</p>}
      </header>

      <div className="tabs" role="tablist">
        {tabs.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{label}</button>
        ))}
      </div>

      {tab === 'checklist' && (
        <Checklist caseId={id} reqs={reqs} drivers={drivers} trucks={trucks} docs={docs} locked={locked} onChanged={reload} />
      )}

      {tab === 'people' && (
        <div className="people">
          {drivers.map((d) => (
            <section key={d.id} className="card">
              <h3>Driver: {d.first_name} {d.last_name}</h3>
              <EditForm fields={DRIVER_FIELDS} record={d as unknown as Record<string, string | number | null>} readOnly={!canEdit || locked}
                onSave={(p) => saveDriver(d.id, p)} />
              <p className="muted small">No SSN is stored here. Checks that need one collect it on the vendor's own form.</p>
            </section>
          ))}
          {trucks.map((t, i) => (
            <section key={t.id} className="card">
              <h3>Truck {t.unit_number || (trucks.length > 1 ? i + 1 : '')}</h3>
              <EditForm
                fields={[...TRUCK_FIELDS, { key: 'driver_id', label: 'Driver', type: 'select', options: drivers.map((d) => ({ value: d.id, label: `${d.first_name} ${d.last_name}` })) }]}
                record={t as unknown as Record<string, string | number | null>} readOnly={!canEdit || locked}
                onSave={(p) => saveTruck(t.id, p)} />
            </section>
          ))}
          {canEdit && !locked && <AddPeople caseId={id} drivers={drivers} onChanged={reload} />}
        </div>
      )}

      {tab === 'checks' && <ChecksPanel caseId={id} drivers={drivers} checks={checks} docs={docs} locked={locked} onChanged={reload} />}
      {tab === 'employers' && <EmployersPanel drivers={drivers} employers={employers} locked={locked} onChanged={reload} />}
      {tab === 'documents' && <DocumentsPanel caseId={id} docs={docs} drivers={drivers} trucks={trucks} locked={locked} onChanged={reload} />}
      {tab === 'activity' && <Activity events={events} />}
      <p className="muted small foot">Assigned: {staffName(c.assigned_to) || 'nobody'} · Last change {fmtDate(c.updated_at)}</p>
    </div>
  )
}

function CopyLink() {
  const [copied, setCopied] = useState(false)
  return (
    <button className="small" title={NTCI_APPLICATION_URL}
      onClick={async () => { await navigator.clipboard.writeText(NTCI_APPLICATION_URL); setCopied(true); setTimeout(() => setCopied(false), 2000) }}>
      {copied ? 'Copied' : 'Copy NTCI application link'}
    </button>
  )
}

function EndCase({ c, isAdmin, onUpdate }: { c: OnboardingCase; isAdmin: boolean; onUpdate: (p: Partial<OnboardingCase>) => Promise<void> }) {
  const [mode, setMode] = useState<'withdrawn' | 'disqualified' | null>(null)
  const [reason, setReason] = useState('')
  const [err, setErr] = useState<string | null>(null)

  if (c.status === 'withdrawn' || c.status === 'disqualified') {
    return isAdmin ? (
      <button className="small" onClick={() => onUpdate({ status: 'active', end_reason: null }).catch((e) => setErr(errMsg(e)))}>Reopen case</button>
    ) : null
  }
  if (c.status !== 'active') return null
  if (!mode) {
    return (
      <>
        <button className="small" onClick={() => setMode('withdrawn')}>Withdraw</button>
        <button className="small danger" onClick={() => setMode('disqualified')}>Disqualify</button>
      </>
    )
  }
  async function submit(e: FormEvent) {
    e.preventDefault()
    try { await onUpdate({ status: mode!, end_reason: reason.trim() }); setMode(null) } catch (x) { setErr(errMsg(x)) }
  }
  return (
    <form className="row end-case" onSubmit={submit}>
      <input required autoFocus placeholder={mode === 'withdrawn' ? 'Why did they withdraw?' : 'Why disqualified?'} value={reason} onChange={(e) => setReason(e.target.value)} />
      <button className={mode === 'disqualified' ? 'small danger' : 'small primary'}>{mode === 'withdrawn' ? 'Withdraw' : 'Disqualify'}</button>
      <button type="button" className="link" onClick={() => setMode(null)}>Cancel</button>
      {err && <span className="error">{err}</span>}
    </form>
  )
}

function AddPeople({ caseId, drivers, onChanged }: { caseId: string; drivers: Driver[]; onChanged: () => void }) {
  const [mode, setMode] = useState<'driver' | 'truck' | null>(null)
  const [first, setFirst] = useState('')
  const [last, setLast] = useState('')
  const [driverId, setDriverId] = useState('')
  const [err, setErr] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setErr(null)
    try {
      if (mode === 'driver') {
        must(await supabase.from('ob_drivers').insert({ case_id: caseId, first_name: first.trim(), last_name: last.trim(), driver_type: 'FLEET_DRIVER' }).select('id'))
      } else {
        must(await supabase.from('ob_trucks').insert({ case_id: caseId, driver_id: driverId || null }).select('id'))
      }
      setMode(null); setFirst(''); setLast(''); setDriverId('')
      onChanged()
    } catch (x) { setErr(errMsg(x)) }
  }

  if (!mode) {
    return (
      <div className="row">
        <button className="small" onClick={() => setMode('driver')}>Add a driver</button>
        <button className="small" onClick={() => setMode('truck')}>Add a truck</button>
        <span className="muted small">For fleet owners with more than one truck or driver. Each gets its own checklist items.</span>
      </div>
    )
  }
  return (
    <form className="card inset" onSubmit={submit}>
      <div className="fields">
        {mode === 'driver' ? (
          <>
            <label><span>First name</span><input required value={first} onChange={(e) => setFirst(e.target.value)} /></label>
            <label><span>Last name</span><input required value={last} onChange={(e) => setLast(e.target.value)} /></label>
          </>
        ) : (
          <label><span>Driver</span>
            <select value={driverId} onChange={(e) => setDriverId(e.target.value)}>
              <option value="">Not assigned</option>
              {drivers.map((d) => <option key={d.id} value={d.id}>{d.first_name} {d.last_name}</option>)}
            </select>
          </label>
        )}
      </div>
      <div className="row">
        <button className="primary small">Add {mode}</button>
        <button type="button" className="link" onClick={() => setMode(null)}>Cancel</button>
        {err && <span className="error">{err}</span>}
      </div>
    </form>
  )
}
