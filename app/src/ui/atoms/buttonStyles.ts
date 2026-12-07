// Copied verbatim from tandem-tms web/app/ui/atoms/buttonStyles.ts. Keep in sync.
// The BUTTON HIERARCHY (formalized 2026-07-17, dark-drift review — DESIGN_SYSTEM §"Buttons";
// re-cut 2026-10-14 to the Base button guide, Phase 1.5 #108). The tiers are colour/shape ONLY
// (call sites keep their own sizing/spacing classes) — and EVERY button reads a tier: no hand-rolled
// fills (`bg-accent` / `bg-btn-primary` on a button are the drift #108 swept).
//   PRIMARY   — the ONE main action per panel (Base: one per screen; a web tool with panels gets one
//               per panel — pinned in a footer, a modal's confirm, or a top-level toolbar "New …";
//               never mid-list). Monochrome: black on light, white on dark (the Base primary); the
//               BLUE accent is for selection, links and focus — not a button face.
//   SECONDARY — "handles most actions" (Base). Every INLINE act beside a list item or inside a card
//               (Claim, Complete, Schedule, Reschedule, Add stop, a sub-editor's Save, the Dispatch
//               row action). Grey chip fill, borderless in BOTH themes.
//   TERTIARY  — DISMISSIVE acts only (Cancel, Close, Not now, Skip): BORDERLESS, transparent fill,
//               the label alone, a row-hover fill on hover (Base's tertiary). Not a general "low
//               emphasis" tier.
//   OUTLINE   — the 1px ring (Base's Outline type, #108b — until then this ring was called
//               "tertiary"): a SELECTOR that sits among buttons (the task row's owner picker reads
//               as a field), a button-group member, and the HOST of the `danger` intent — that
//               intent colours a border, so it composes onto OUTLINE (or secondary), never onto
//               the borderless tertiary.
//   QUIET     — icon/inline affordances (⋯ menus, view-changes): no chrome until hover.
//   ICON      — an ICON-ONLY button that stands in a toolbar / board header (Phase 1.5 #147, owner:
//               "the buttons on our dispatch board are not secondary per style guide … make the
//               radius round for the icon-only buttons"): the SECONDARY chip fill + ink, borderless,
//               ROUND. The call site sizes it square (h-8 w-8) and gives the glyph the accessible name.
//               A TOGGLE on this shape swaps its ink as a FULL recipe (ICON_SHAPE + the state's ink —
//               never BTN.icon + an override: conflicting utilities resolve by stylesheet order).
// Segmented controls, chips, and menu items are their OWN patterns — not this ladder.
/** The SECONDARY tier's face alone (fill, ink, hover, disabled, focus — no radius), for a control that joins two
 *  secondary halves and rounds each end itself (`ui/atoms/SplitButton`). BTN.secondary is this + `rounded-md`. */
export const BTN_SECONDARY_FACE =
  "bg-btn-secondary text-btn-secondary-fg hover:bg-btn-secondary-hover disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent";

export const BTN = {
  primary:
    "rounded-md bg-btn-primary text-btn-primary-fg font-medium hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent",
  secondary: `rounded-md ${BTN_SECONDARY_FACE}`,
  tertiary:
    "rounded-md text-fg-muted hover:bg-row-hover hover:text-fg disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent",
  outline:
    "rounded-md border border-border text-fg-muted hover:bg-row-hover hover:text-fg disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent",
  quiet:
    "rounded-sm text-fg-muted hover:bg-row-hover hover:text-fg disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent",
  icon:
    "inline-flex items-center justify-center rounded-full bg-btn-secondary text-btn-secondary-fg hover:bg-btn-secondary-hover disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent",
} as const;

/** The ICON tier's SHAPE alone (fill, radius, hover, focus — no ink), for icon TOGGLES that carry their own
 *  state ink (`${BTN_ICON_SHAPE} ${selected ? "text-accent" : "text-btn-secondary-fg"}` — a full recipe per state). */
export const BTN_ICON_SHAPE =
  "inline-flex items-center justify-center rounded-full bg-btn-secondary hover:bg-btn-secondary-hover disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent";

// INTENT modifiers (added 2026-08-02, F17 owner e2e). The four tiers carry EMPHASIS; a couple of
// acts also need to declare their CONSEQUENCE. An intent REPLACES the tier's ink/fill and is
// applied to a CONFIRM step only — never to the affordance that merely opens the confirm (a red
// "Delete…" that just reveals a confirm cries wolf; the confirm itself is the honest place).
// Compose: `${BTN.outline} ${BTN_INTENT.danger}`.
//
//   danger — irreversible destruction (hard-delete confirms). Status-danger ink, the same
//            language the rest of the app uses for harm.
//   agent  — a deliberate hand-off to the AGENT PLANE (setting autonomy to AUTONOMOUS). NOT
//            danger: nothing is destroyed, authority is delegated. Uses the signed-off agent
//            violet (--c-prov-agent, the ProvenanceMarker 'A' dot) so the confirm, the AUTO
//            chips, and the agent's own provenance marker all speak one colour.
//   dangerSolid — the CONFIRM of an IRREVERSIBLE delete (purge a user, hard-delete a flag or role):
//            a FILLED status-danger button (owner call 2026-10-01: destructive must be visually
//            distinct). A FULL recipe used ALONE (`className={BTN_INTENT.dangerSolid}`), not composed
//            onto a tier — a tier's own ink utility (tertiary's text-fg-muted) would win by stylesheet
//            order and grey the label. The foreground borrows the primary tier's inversion token —
//            white on light's #dc2626 (4.8:1) but near-black on dark's lighter #f87171 (white there
//            is 2.8:1, fails). Reversible-but-consequential confirms (deactivate, revoke) keep `danger`.
export const BTN_INTENT = {
  danger:
    "border-status-danger-ink/50 text-status-danger-ink hover:bg-status-danger-bg hover:text-status-danger-ink",
  dangerSolid:
    "rounded-md bg-status-danger text-btn-primary-fg font-medium hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-status-danger",
  agent:
    "bg-prov-agent text-bg font-medium hover:opacity-90 focus-visible:outline-prov-agent",
} as const;
