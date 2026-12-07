// A segmented control on React Aria's ToggleButtonGroup (single selection), Tandem secondary-chip look.
import { ToggleButton, ToggleButtonGroup, type Key } from 'react-aria-components'

export function SegmentedControl({ value, onChange, options, ariaLabel, multiple }: {
  value: string | string[]
  onChange: (v: string) => void
  options: { value: string; label: string }[]
  ariaLabel: string
  /** Each segment toggles on its own (onChange gets the segment pressed). */
  multiple?: boolean
}) {
  const selected = new Set<Key>(Array.isArray(value) ? value : [value])
  return (
    <ToggleButtonGroup
      aria-label={ariaLabel}
      selectionMode={multiple ? 'multiple' : 'single'}
      disallowEmptySelection={!multiple}
      selectedKeys={selected}
      onSelectionChange={(keys) => {
        if (!multiple) { const k = [...keys][0]; if (k != null) onChange(String(k)); return }
        const next = new Set([...keys].map(String))
        const changed = options.find((o) => next.has(o.value) !== selected.has(o.value))
        if (changed) onChange(changed.value)
      }}
      className="inline-flex rounded-md bg-btn-secondary p-0.5"
    >
      {options.map((o) => (
        <ToggleButton key={o.value} id={o.value}
          className={({ isSelected, isFocusVisible }) =>
            `h-7 rounded px-3 text-sm outline-none ${isSelected ? 'bg-surface text-fg font-medium shadow-sm' : 'text-fg-muted hover:text-fg'} ${isFocusVisible ? 'outline-2 outline-accent' : ''}`}>
          {o.label}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  )
}
