import { useState, type FormEvent } from 'react'
import { useMe } from '@/lib/staff'
import { useInsert, useUpdate, type CaseData } from '@/features/cases/api'
import { RecordForm, type Field } from '@/ui/forms/RecordForm'
import { BTN } from '@/ui/atoms/buttonStyles'
import { ErrorText, INPUT, Label, Select } from '@/ui/forms/fields'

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

type Values = Record<string, string | number | null>

export function PeoplePanel({ data, locked }: { data: CaseData; locked: boolean }) {
  const { canEdit } = useMe()
  const caseId = data.c.id
  const updDriver = useUpdate(caseId, 'ob_drivers')
  const updTruck = useUpdate(caseId, 'ob_trucks')
  const readOnly = !canEdit || locked
  const { drivers, trucks } = data

  return (
    <div className="grid gap-4">
      {drivers.map((d) => (
        <section key={d.id} className="rounded-lg border border-border-subtle bg-surface-card p-4">
          <h3 className="mb-3 text-sm font-semibold">Driver: {d.first_name} {d.last_name}</h3>
          <RecordForm fields={DRIVER_FIELDS} record={d as unknown as Values} readOnly={readOnly}
            onSave={(patch) => updDriver.mutateAsync({ id: d.id, patch })} />
          <p className="mt-3 text-xs text-fg-subtle">No SSN is stored here. Checks that need one collect it on the vendor's own form.</p>
        </section>
      ))}
      {trucks.map((t, i) => (
        <section key={t.id} className="rounded-lg border border-border-subtle bg-surface-card p-4">
          <h3 className="mb-3 text-sm font-semibold">Truck {t.unit_number || (trucks.length > 1 ? i + 1 : '')}</h3>
          <RecordForm
            fields={[...TRUCK_FIELDS, { key: 'driver_id', label: 'Driver', type: 'select', options: drivers.map((d) => ({ value: d.id, label: `${d.first_name} ${d.last_name}` })) }]}
            record={t as unknown as Values} readOnly={readOnly}
            onSave={(patch) => updTruck.mutateAsync({ id: t.id, patch })} />
        </section>
      ))}
      {!readOnly && <AddPeople data={data} />}
    </div>
  )
}

function AddPeople({ data }: { data: CaseData }) {
  const caseId = data.c.id
  const addDriver = useInsert(caseId, 'ob_drivers')
  const addTruck = useInsert(caseId, 'ob_trucks')
  const [mode, setMode] = useState<'driver' | 'truck' | null>(null)
  const [first, setFirst] = useState('')
  const [last, setLast] = useState('')
  const [driverId, setDriverId] = useState('')
  const pending = addDriver.isPending || addTruck.isPending
  const error = addDriver.error?.message ?? addTruck.error?.message

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (mode === 'driver') await addDriver.mutateAsync({ case_id: caseId, first_name: first.trim(), last_name: last.trim(), driver_type: 'FLEET_DRIVER' })
    else await addTruck.mutateAsync({ case_id: caseId, driver_id: driverId || null })
    setMode(null); setFirst(''); setLast(''); setDriverId('')
  }

  if (!mode) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <button className={`h-8 px-3 ${BTN.secondary}`} onClick={() => setMode('driver')}>Add a driver</button>
        <button className={`h-8 px-3 ${BTN.secondary}`} onClick={() => setMode('truck')}>Add a truck</button>
        <span className="text-xs text-fg-subtle">For fleet owners with more than one truck or driver. Each gets its own checklist items.</span>
      </div>
    )
  }
  return (
    <form onSubmit={(e) => void submit(e).catch(() => {})} className="rounded-lg border border-border-subtle bg-surface-card p-4">
      <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-3">
        {mode === 'driver' ? (
          <>
            <Label label="First name"><input className={INPUT} required value={first} onChange={(e) => setFirst(e.target.value)} /></Label>
            <Label label="Last name"><input className={INPUT} required value={last} onChange={(e) => setLast(e.target.value)} /></Label>
          </>
        ) : (
          <Label label="Driver">
            <Select ariaLabel="Driver" value={driverId} onChange={setDriverId} placeholder="Not assigned"
              options={data.drivers.map((d) => ({ value: d.id, label: `${d.first_name} ${d.last_name}` }))} />
          </Label>
        )}
      </div>
      <div className="mt-3 flex items-center gap-3">
        <button className={`h-8 px-3 ${BTN.primary}`} disabled={pending}>Add {mode}</button>
        <button type="button" className={`h-8 px-2 ${BTN.tertiary}`} onClick={() => setMode(null)}>Cancel</button>
        <ErrorText>{error}</ErrorText>
      </div>
    </form>
  )
}
