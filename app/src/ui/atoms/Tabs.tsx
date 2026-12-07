// Copied from tandem-tms web/app/ui/atoms/Tabs.tsx (React Aria tabs, Base Web look). Keep in sync.
// The house TABS (Phase 1.5 #167, owner: "all tabs in the app should be restyled — follow Base Web's Tabs"): a container
// with a bottom border; intrinsic-width tabs (the label plus 16px either side; `fill` makes them equal-width), a label
// and an optional leading icon; the active tab marked by a highlight line under its label that SLIDES to the pick; no
// wrapping, no truncation — the strip scrolls sideways when it overflows. React Aria Tabs underneath (role=tablist /
// tab, ←/→ between tabs, aria-selected; AppShell's arrow capture leaves the strip at its ends) with its SelectionIndicator
// as the sliding highlight. Content is the host's:
// the strip is a navigation, not a panel container — the host renders what the pick means.
import type { ReactNode } from "react";
import { SelectionIndicator, Tab, TabList, Tabs as RacTabs, type Key } from "react-aria-components";

export interface TabItem {
  id: string;
  label: string;
  /** A leading icon (Base Web's optional glyph) — decorative; the label carries the name. */
  icon?: ReactNode;
  disabled?: boolean;
}

export function Tabs({
  items,
  selected,
  onChange,
  ariaLabel,
  fill = false,
  touch = false,
  className,
}: {
  items: readonly TabItem[];
  selected: string;
  onChange: (id: string) => void;
  ariaLabel: string;
  /** Fixed-width tabs: the container divided equally (≤ 4 tabs); default = intrinsic width. */
  fill?: boolean;
  /** 44px tabs (a phone, mobile boards R3) instead of 40px. */
  touch?: boolean;
  className?: string;
}) {
  return (
    <RacTabs
      selectedKey={selected}
      onSelectionChange={(k: Key) => onChange(String(k))}
      className={["flex shrink-0 flex-col", className ?? ""].join(" ")}
    >
      <div className="relative overflow-x-auto overflow-y-hidden border-b border-border [scrollbar-width:none]">
        <TabList aria-label={ariaLabel} className={["flex", fill ? "w-full" : "w-max min-w-full"].join(" ")}>
          {items.map((it) => (
            <Tab
              key={it.id}
              id={it.id}
              isDisabled={it.disabled}
              className={({ isSelected, isFocusVisible, isDisabled }) =>
                [
                  "relative inline-flex shrink-0 cursor-pointer select-none items-center gap-2 whitespace-nowrap px-4 text-sm font-medium outline-none transition-colors",
                  touch ? "h-11" : "h-10",
                  fill ? "flex-1 justify-center" : "",
                  isSelected ? "text-fg" : "text-fg-muted hover:text-fg",
                  isFocusVisible ? "outline-2 -outline-offset-2 outline-accent" : "",
                  isDisabled ? "pointer-events-none opacity-40" : "",
                ].join(" ")
              }
            >
              {it.icon ? (
                <span aria-hidden className="inline-flex shrink-0">
                  {it.icon}
                </span>
              ) : null}
              {it.label}
              <SelectionIndicator data-testid="tabs-highlight" className="absolute inset-x-0 bottom-0 h-0.5 bg-fg" />
            </Tab>
          ))}
        </TabList>
      </div>
    </RacTabs>
  );
}
