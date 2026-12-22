"use client";

import { Segmented } from "@/components/ui/Segmented";
import { Toggle } from "@/components/ui/Toggle";
import { bn } from "@/i18n/bn";

type Props = { priority: number; summary: boolean; onPriority: (n: number) => void; onSummary: (v: boolean) => void };

/** তারকা (০ = নেই) ও 'সামারি পড়লেই হবে' */
export function MarkFields({ priority, summary, onPriority, onSummary }: Props) {
  return (
    <div className="space-y-2">
      <p className="text-sm">{bn.shelf.priorityLabel}</p>
      <Segmented
        label={bn.shelf.priorityLabel}
        compact
        value={String(priority)}
        options={["0", "1", "2", "3"].map((v) => ({ value: v, label: v === "0" ? bn.shelf.priorityNone : "★".repeat(Number(v)) }))}
        onChange={(v) => onPriority(Number(v))}
      />
      <Toggle checked={summary} onChange={onSummary} label={bn.shelf.summaryToggle} />
    </div>
  );
}
