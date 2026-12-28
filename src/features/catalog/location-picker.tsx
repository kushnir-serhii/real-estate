"use client";

import { X } from "lucide-react";
import { useRef, useState } from "react";

import { cn } from "@/lib/utils";

const GROUPS = [
  { key: "district", tab: "Райони", chip: (name: string) => name },
  { key: "microdistrict", tab: "Мікрорайони", chip: (name: string) => name },
  { key: "metro", tab: "Метро", chip: (name: string) => `м. ${name}` },
] as const;

type GroupKey = (typeof GROUPS)[number]["key"];
export type PlaceLists = Record<GroupKey, string[]>;

type LocationPickerProps = { id: string; options: PlaceLists; defaultValue: PlaceLists };

/**
 * Location filter of a GET form: districts, neighbourhoods and metro stations in tabs, several values each. Every
 * checkbox stays in the form, whichever tab is open. Without JS all the lists show one under another (`nojs-only`).
 */
export const LocationPicker = ({ id, options, defaultValue }: LocationPickerProps) => {
  const groups = GROUPS.filter(({ key }) => options[key].length > 0);
  const [selected, setSelected] = useState(defaultValue);
  const [active, setActive] = useState<GroupKey | undefined>(
    () => (groups.find(({ key }) => defaultValue[key].length > 0) ?? groups[0])?.key,
  );
  const rootRef = useRef<HTMLDivElement>(null);
  const chips = groups.flatMap(({ key, chip }) => selected[key].map((name) => ({ key, name, label: chip(name) })));

  const toggle = (key: GroupKey, name: string, on: boolean) =>
    setSelected((s) => ({ ...s, [key]: on ? [...s[key], name] : s[key].filter((n) => n !== name) }));

  const removeChip = (key: GroupKey, name: string) => {
    toggle(key, name, false);
    // No checkbox was clicked, so tell the form itself: the price histogram listens to its changes.
    rootRef.current?.dispatchEvent(new Event("change", { bubbles: true }));
    // The chip is about to go: keep the keyboard focus inside the filter.
    rootRef.current?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus();
  };

  const onTabKeyDown = (event: React.KeyboardEvent, index: number) => {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    const next = step === 0 ? undefined : groups[(index + step + groups.length) % groups.length];
    if (!next) return;
    event.preventDefault();
    setActive(next.key);
    document.getElementById(`${id}-tab-${next.key}`)?.focus();
  };

  return (
    <div ref={rootRef} className="flex flex-col gap-3">
      {chips.length > 0 && (
        <ul aria-label="Обрані місця" className="nojs-hide flex flex-wrap gap-2">
          {chips.map(({ key, name, label }) => (
            <li key={`${key}-${name}`} className="max-w-full">
              <button
                type="button"
                onClick={() => removeChip(key, name)}
                aria-label={`Прибрати: ${label}`}
                className="inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-control bg-secondary px-3 text-sm font-medium text-secondary-foreground outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span className="truncate">{label}</span>
                <X className="size-4 shrink-0" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div role="tablist" aria-label="Розташування" className="nojs-hide flex border-b">
        {groups.map(({ key, tab }, index) => (
          <button
            key={key}
            type="button"
            role="tab"
            id={`${id}-tab-${key}`}
            aria-selected={key === active}
            aria-controls={`${id}-panel-${key}`}
            tabIndex={key === active ? 0 : -1}
            onClick={() => setActive(key)}
            onKeyDown={(event) => onTabKeyDown(event, index)}
            className={cn(
              "-mb-px min-h-11 flex-auto border-b-2 border-transparent px-1 text-sm font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
              key === active && "border-primary font-semibold text-foreground",
            )}
          >
            {tab}
          </button>
        ))}
      </div>
      {groups.map(({ key, tab }) => (
        <div
          key={key}
          role="tabpanel"
          id={`${id}-panel-${key}`}
          aria-label={tab}
          className={cn("max-h-60 overflow-y-auto [scrollbar-width:thin]", key !== active && "nojs-only hidden")}
        >
          <p className="nojs-only hidden pb-1 text-sm font-semibold">{tab}</p>
          {options[key].map((name) => (
            <label key={name} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-control px-1 text-sm hover:bg-muted">
              <input
                type="checkbox"
                name={key}
                value={name}
                checked={selected[key].includes(name)}
                onChange={(event) => toggle(key, name, event.target.checked)}
                className="size-4 shrink-0 accent-primary"
              />
              {name}
            </label>
          ))}
        </div>
      ))}
    </div>
  );
};
