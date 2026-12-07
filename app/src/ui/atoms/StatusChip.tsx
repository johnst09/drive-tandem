// The restrained status pill, same classes as tandem-tms ui/atoms/StatusChip (token -> utilities).
export type StatusToken = 'ok' | 'info' | 'warn' | 'danger' | 'neutral'

const CLASSES: Record<StatusToken, string> = {
  ok: 'bg-status-ok-bg text-status-ok-pill',
  info: 'bg-status-info-bg text-status-info-pill',
  warn: 'bg-status-warn-bg text-status-warn-pill',
  danger: 'bg-status-danger-bg text-status-danger-pill',
  neutral: 'bg-status-neutral-bg text-status-neutral-pill',
}

export function StatusChip({ token, label, title }: { token: StatusToken; label: string; title?: string }) {
  return (
    <span title={title} className={`inline-flex h-5 shrink-0 items-center rounded-full px-2 text-xs font-medium whitespace-nowrap ${CLASSES[token]}`}>
      {label}
    </span>
  )
}

const TAG_INK: Record<StatusToken, string> = {
  ok: 'text-status-ok-ink border-status-ok',
  info: 'text-status-info-ink border-status-info',
  warn: 'text-status-warn-ink border-status-warn',
  danger: 'text-status-danger-ink border-status-danger',
  neutral: 'text-fg-muted border-border',
}

/** A quiet outlined tag (DQ, Confidential, optional). */
export function Tag({ children, tone = 'neutral', title }: { children: string; tone?: StatusToken; title?: string }) {
  const ink = TAG_INK[tone]
  return <span title={title} className={`inline-flex h-[18px] items-center rounded border px-1.5 text-[11px] font-medium ${ink}`}>{children}</span>
}
