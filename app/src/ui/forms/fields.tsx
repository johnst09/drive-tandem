// Form primitives in the Tandem look: filled wells (tokens.css fills any bg-surface-sunken control),
// React Aria for selects and checkboxes. Dates use the native date input, styled the same.
import type { ReactNode } from 'react'
import {
  Button, Checkbox as RacCheckbox, ListBox, ListBoxItem, Popover, Select as RacSelect, SelectValue, type Key,
} from 'react-aria-components'
import { CaretDown, Check } from '@phosphor-icons/react'

export const INPUT =
  'h-8 w-full min-w-0 rounded-md border border-border bg-surface-sunken px-2 text-sm text-fg placeholder:text-fg-subtle focus:outline-none disabled:opacity-50'

export function Label({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={`grid gap-1 text-xs text-fg-subtle ${className}`}>
      <span>{label}</span>
      {children}
    </label>
  )
}

export interface Option { value: string; label: string; disabled?: boolean }

/** React Aria select. `value` '' means not set; `placeholder` shows then. */
export function Select({
  value, onChange, options, ariaLabel, placeholder = 'Not set', disabled, className = '', tone,
}: {
  value: string
  onChange: (v: string) => void
  options: Option[]
  ariaLabel: string
  placeholder?: string
  disabled?: boolean
  className?: string
  /** Ink for the shown value (e.g. a status colour). */
  tone?: string
}) {
  return (
    <RacSelect
      aria-label={ariaLabel}
      selectedKey={value === '' ? null : value}
      onSelectionChange={(k: Key | null) => onChange(k == null ? '' : String(k))}
      isDisabled={disabled}
      disabledKeys={options.filter((o) => o.disabled).map((o) => o.value)}
      placeholder={placeholder}
      className={`min-w-0 ${className}`}
    >
      <Button className="flex h-8 w-full items-center justify-between gap-2 rounded-md bg-btn-secondary px-2 text-left text-sm text-btn-secondary-fg outline-none hover:bg-btn-secondary-hover focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50">
        <SelectValue className={`truncate ${tone ?? ''} data-[placeholder]:text-fg-subtle`} />
        <CaretDown aria-hidden size={12} className="shrink-0 text-fg-subtle" />
      </Button>
      <Popover className="min-w-[var(--trigger-width)] rounded-md border border-border bg-surface-raised p-1 shadow-lg outline-none">
        <ListBox className="max-h-72 overflow-auto outline-none">
          {options.map((o) => (
            <ListBoxItem
              key={o.value}
              id={o.value}
              textValue={o.label}
              className={({ isFocused, isDisabled }) =>
                `flex cursor-pointer items-center justify-between gap-3 rounded px-2 py-1.5 text-sm outline-none ${isFocused ? 'bg-row-hover' : ''} ${isDisabled ? 'cursor-default opacity-40' : ''}`
              }
            >
              {({ isSelected }) => (
                <>
                  {o.label}
                  {isSelected && <Check aria-hidden size={12} />}
                </>
              )}
            </ListBoxItem>
          ))}
        </ListBox>
      </Popover>
    </RacSelect>
  )
}

export function Checkbox({ checked, onChange, children, disabled }: {
  checked: boolean; onChange: (v: boolean) => void; children?: ReactNode; disabled?: boolean
}) {
  return (
    <RacCheckbox isSelected={checked} onChange={onChange} isDisabled={disabled}
      className="group inline-flex cursor-pointer items-center gap-2 text-sm text-fg outline-none disabled:opacity-50">
      {({ isSelected }) => (
        <>
          <span className={`grid h-4 w-4 place-items-center rounded border group-focus-visible:outline-2 group-focus-visible:outline-accent ${isSelected ? 'border-fg bg-fg text-bg' : 'border-border-strong'}`}>
            {isSelected && <Check aria-hidden size={10} weight="bold" />}
          </span>
          {children}
        </>
      )}
    </RacCheckbox>
  )
}

export function ErrorText({ children }: { children: ReactNode }) {
  return children ? <p role="alert" className="text-sm text-status-danger-ink">{children}</p> : null
}
