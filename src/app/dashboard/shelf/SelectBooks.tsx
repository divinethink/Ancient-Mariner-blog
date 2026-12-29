"use client";

// বাছাই-মোড: এক বা একাধিক বই টিক দিয়ে একসাথে ক্যাটাগরি বদল। নির্বাচন ফিল্টার বদলালেও থাকে।
import { useState } from "react";
import type { BookWithId } from "@/data/bookRepo";
import { Icon } from "@/components/icons";
import { bn } from "@/i18n/bn";
import { CategorySheet } from "./CategoryField";
import { STATUS_LABEL, bnNum, pill, primaryPill } from "./shared";

type Props = {
  /** এখন দেখানো তালিকা (ক্যাটাগরি, ফিল্টার ও খোঁজ অনুযায়ী; সব অবস্থার বই) */
  books: readonly BookWithId[];
  selected: ReadonlySet<string>;
  known: readonly string[];
  busy: boolean;
  onSelect: (next: ReadonlySet<string>) => void;
  onMove: (category: string) => void;
  onExit: () => void;
};

export function SelectBooks({ books, selected, known, busy, onSelect, onMove, onExit }: Props) {
  const [picking, setPicking] = useState(false);
  const allOn = books.length > 0 && books.every((b) => selected.has(b.id));
  const hidden = selected.size - books.filter((b) => selected.has(b.id)).length;

  const toggle = (id: string) => {
    const next = new Set(selected);
    if (!next.delete(id)) next.add(id);
    onSelect(next);
  };
  const toggleAll = () => {
    const next = new Set(selected);
    for (const b of books) {
      if (allOn) next.delete(b.id);
      else next.add(b.id);
    }
    onSelect(next);
  };

  return (
    <section aria-label={bn.shelf.select} className="mt-3 pb-40">
      <div className="flex items-center justify-between gap-2">
        <button type="button" disabled={books.length === 0} onClick={toggleAll} className={`${pill} bg-surface disabled:opacity-50`}>
          {allOn ? bn.shelf.selectNone : bn.shelf.selectAll(bnNum(books.length))}
        </button>
        <button type="button" onClick={onExit} className="min-h-11 px-2 text-sm font-semibold text-accent-text">
          {bn.ideas.cancel}
        </button>
      </div>

      <ul className="mt-2 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
        {books.map((b) => {
          const on = selected.has(b.id);
          return (
            <li key={b.id}>
              <button type="button" role="checkbox" aria-checked={on} onClick={() => toggle(b.id)} className={`flex min-h-16 w-full items-center gap-3 px-3 py-2 text-left ${on ? "bg-[color-mix(in_srgb,var(--btn-bg)_12%,var(--surface))]" : ""}`}>
                <span aria-hidden className={`flex size-6 shrink-0 items-center justify-center rounded-md border-2 ${on ? "border-btn-bg bg-btn-bg text-btn-tx" : "border-muted text-transparent"}`}>
                  <Icon name="check" size={14} strokeWidth={3} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block break-words font-serif text-base font-bold leading-snug">{b.title}</span>
                  <span className="block break-words text-xs text-muted">{[b.author, STATUS_LABEL[b.status], b.category || bn.shelf.categoryNone].filter(Boolean).join(" · ")}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <div className="fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-btn-bg bg-surface px-4 py-3 shadow-lg">
        <p className="min-w-0 flex-1 text-sm font-semibold" role="status">
          {bn.shelf.selectedCount(bnNum(selected.size))}
          {hidden > 0 && <span className="block text-xs font-normal text-muted">{bn.shelf.selectedHidden(bnNum(hidden))}</span>}
        </p>
        <button type="button" disabled={busy || selected.size === 0} onClick={() => setPicking(true)} className={`${primaryPill} shrink-0 disabled:opacity-50`}>
          {bn.shelf.moveCategory}
        </button>
      </div>

      {picking && <CategorySheet value="" allowNone known={known} onPick={(v) => { setPicking(false); onMove(v); }} onClose={() => setPicking(false)} />}
    </section>
  );
}
