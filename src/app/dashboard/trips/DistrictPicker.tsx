"use client";

import { bn } from "@/i18n/bn";
import { DISTRICTS, DIVISIONS } from "@/lib/districts";

/** বিভাগ অনুযায়ী জেলা-বাছাই; `locked` = আগে থেকেই ঘোরা (বদলানো যায় না) */
export function DistrictPicker({ value, onChange, locked }: { value: readonly string[]; onChange: (ids: string[]) => void; locked?: ReadonlySet<string> }) {
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id]);
  return (
    <fieldset className="max-h-72 overflow-y-auto rounded-xl border border-line bg-surface p-3">
      <legend className="sr-only">{bn.trips.districtsLabel}</legend>
      {DIVISIONS.map((div) => (
        <div key={div} className="mb-3 last:mb-0">
          <p className="mb-1 text-sm font-semibold text-muted">{div}</p>
          <div className="grid grid-cols-2 gap-x-2">
            {DISTRICTS.filter((d) => d.division === div).map((d) => (
              <label key={d.id} className="flex min-h-11 items-center gap-2 text-sm">
                <input type="checkbox" className="size-5 shrink-0" checked={locked?.has(d.id) || value.includes(d.id)} disabled={locked?.has(d.id)} onChange={() => toggle(d.id)} />
                {d.name}
              </label>
            ))}
          </div>
        </div>
      ))}
    </fieldset>
  );
}
