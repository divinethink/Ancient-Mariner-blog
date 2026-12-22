"use client";

import { useState } from "react";
import { bn } from "@/i18n/bn";
import { BOOK_CATEGORY_MAX, cleanCategory } from "@/lib/books";
import { ConfirmButton } from "../ConfirmButton";
import { bnNum, field, pill, primaryPill } from "./shared";

type Props = { name: string; count: number; busy: boolean; onChange: (name: string) => Promise<boolean> };

/** বাছা ক্যাটাগরির নাম বদল বা সরানো (বই থেকে যায়) */
export function CategoryTools({ name, count, busy, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(name);
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-1 min-h-11 text-sm text-accent-text underline">
        {bn.shelf.categoryEdit}
      </button>
    );
  }
  const next = cleanCategory(text);
  return (
    <div className="mt-2 space-y-2 rounded-2xl border border-line bg-surface p-3">
      <label className="block text-sm">
        {bn.shelf.categoryName}
        <input value={text} maxLength={BOOK_CATEGORY_MAX} onChange={(e) => setText(e.target.value)} className={`${field} mt-1`} />
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" disabled={busy || !next || next === name} onClick={() => void onChange(next)} className={`${primaryPill} disabled:opacity-60`}>
          {bn.shelf.editSave}
        </button>
        <ConfirmButton label={bn.shelf.categoryRemove} question={bn.shelf.categoryRemoveQ(bnNum(count))} yesLabel={bn.shelf.yes} disabled={busy} onConfirm={() => void onChange("")} className={pill} />
        <button type="button" onClick={() => setOpen(false)} className={pill}>{bn.ideas.cancel}</button>
      </div>
    </div>
  );
}
