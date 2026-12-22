"use client";

import { bn } from "@/i18n/bn";
import { BOOK_CATEGORY_MAX, BOOK_CATEGORY_PRESETS } from "@/lib/books";
import { field } from "./shared";

/** ক্যাটাগরি: নিজে লেখা যায়, অথবা আগের/প্রস্তাবিত নাম ট্যাপে বাছা */
export function CategoryField({ value, known, onChange }: { value: string; known: readonly string[]; onChange: (v: string) => void }) {
  const options = known.length > 0 ? known : BOOK_CATEGORY_PRESETS;
  return (
    <div>
      <label className="block text-sm">
        {bn.shelf.categoryLabel}
        <input value={value} maxLength={BOOK_CATEGORY_MAX} placeholder={bn.shelf.categoryNew} onChange={(e) => onChange(e.target.value)} className={`${field} mt-1`} />
      </label>
      <div className="mt-2 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
        {options.map((c) => (
          <button
            key={c}
            type="button"
            aria-pressed={value === c}
            onClick={() => onChange(value === c ? "" : c)}
            className={`min-h-11 shrink-0 whitespace-nowrap rounded-full border px-3 text-sm ${value === c ? "border-btn-bg bg-btn-bg text-btn-tx" : "border-line"}`}
          >
            {c}
          </button>
        ))}
      </div>
    </div>
  );
}
