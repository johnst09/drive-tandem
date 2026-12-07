// The Tandem emblem, copied from tandem-tms web/app/ui/brand/TandemMark.tsx so both apps share one mark.
export function TandemMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 141 63" fill="currentColor" aria-hidden className={className}>
      <polygon points=".86 62.5 9.67 47 84.17 47 74.48 62.5 .86 62.5" />
      <polygon points=".86 .5 91.92 .5 109.36 31.5 91.92 62.5 74.48 62.5 91.92 31.5 83.31 16 9.67 16 .86 .5" />
      <polygon points="105.48 .5 122.92 .5 140.36 31.5 122.92 62.5 105.48 62.5 122.92 31.5 105.48 .5" />
    </svg>
  )
}
