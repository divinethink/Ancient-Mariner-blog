"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { bn } from "@/i18n/bn";
import { BOOK_CATEGORY_MAX, BOOK_CATEGORY_PRESETS, cleanCategory, foldText } from "@/lib/books";
import { DiarySheet } from "../diary/DiarySheet";
import { field } from "./shared";

type Props = {
  value: string;
  known: readonly string[];
  onChange: (v: string) => void;
  /** সরু সারিতে: ওপরের লেবেল ছাড়া */
  bare?: boolean;
};

/** ক্যাটাগরি: এক ঘর; চাপলে খোঁজসহ তালিকা, তালিকায় না থাকলে সেখান থেকেই নতুন যোগ */
export function CategoryField({ value, known, onChange, bare }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      {!bare && <p className="text-sm">{bn.shelf.categoryLabel}</p>}
      <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)} className={`${field} ${bare ? "" : "mt-1"} flex min-h-12 items-center gap-2 text-left`}>
        <span className={`min-w-0 flex-1 break-words ${value ? "" : "text-muted"}`}>{value || bn.shelf.categoryChoose}</span>
        <Icon name="chevron" size={18} className="shrink-0 rotate-90 text-muted" />
      </button>
      {open && <CategorySheet value={value} known={known} onPick={(v) => { onChange(v); setOpen(false); }} onClose={() => setOpen(false)} />}
    </div>
  );
}

export function CategorySheet({ value, known, onPick, onClose, allowNone = false }: { value: string; known: readonly string[]; onPick: (v: string) => void; onClose: () => void; allowNone?: boolean }) {
  const [query, setQuery] = useState("");
  const base: readonly string[] = known.length > 0 ? known : BOOK_CATEGORY_PRESETS;
  const all = value && !base.includes(value) ? [value, ...base] : base;
  const typed = cleanCategory(query);
  const matched = all.filter((c) => foldText(c).includes(foldText(typed)));
  const isNew = typed !== "" && !all.some((c) => foldText(c) === foldText(typed));

  const row = (key: string, label: string, pick: string, on: boolean) => (
    <li key={key}>
      <button type="button" aria-pressed={on} onClick={() => onPick(pick)} className={`flex min-h-12 w-full items-center gap-2 px-3 py-2 text-left text-sm ${on ? "bg-btn-bg font-semibold text-btn-tx" : ""}`}>
        <span className="min-w-0 flex-1 break-words">{label}</span>
        {on && <Icon name="check" size={18} strokeWidth={3} className="shrink-0" />}
      </button>
    </li>
  );

  return (
    <DiarySheet title={bn.shelf.categoriesLabel} closeLabel={bn.shelf.close} onClose={onClose}>
      <input type="search" value={query} maxLength={BOOK_CATEGORY_MAX} aria-label={bn.shelf.categorySearch} placeholder={bn.shelf.categorySearch} onChange={(e) => setQuery(e.target.value)} className={field} />
      {isNew && (
        <button type="button" onClick={() => onPick(typed)} className="flex min-h-12 w-full items-center gap-2 rounded-2xl border-2 border-dashed border-line px-3 text-left text-sm font-semibold text-accent-text">
          <Icon name="plus" size={18} strokeWidth={2.2} className="shrink-0" />
          <span className="min-w-0 break-words">{bn.shelf.categoryAdd(typed)}</span>
        </button>
      )}
      <ul className="mb-[max(1rem,env(safe-area-inset-bottom))] divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface empty:hidden">
        {(value || allowNone) && !typed && row("none", bn.shelf.categoryNone, "", false)}
        {matched.map((c) => row(`c:${c}`, c, c, c === value))}
      </ul>
    </DiarySheet>
  );
}
