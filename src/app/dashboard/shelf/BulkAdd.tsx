"use client";

import { useMemo, useRef, useState } from "react";
import type { BookWithId } from "@/data/bookRepo";
import { getBookRepo } from "@/data/bookRepo.wire";
import { bn } from "@/i18n/bn";
import { BOOK_LIST_MAX, bookKey, parseBookList } from "@/lib/books";
import { newId } from "@/lib/id";
import { bnNum, field, pill, primaryPill } from "./shared";

type Props = { books: readonly BookWithId[]; onAdded: (count: number) => void; onCancel: () => void };

/** তালিকা পেস্ট করে একবারে যোগ: আগে হিসাব দেখায়, আগে থেকে থাকা বই বাদ, সব বই private */
export function BulkAdd({ books, onAdded, onCancel }: Props) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  const ids = useRef(new Map<string, string>()); // retry-তে একই id

  const plan = useMemo(() => {
    const parsed = parseBookList(text);
    const seen = new Set(books.map((b) => bookKey(b.title, b.author)));
    const fresh = parsed.books.filter((b) => {
      const key = bookKey(b.title, b.author);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    return { fresh, dup: parsed.books.length - fresh.length, tooLong: parsed.tooLong };
  }, [text, books]);
  const over = books.length + plan.fresh.length > BOOK_LIST_MAX;

  async function submit() {
    if (busy || over || plan.fresh.length === 0) return;
    setBusy(true);
    setErr(false);
    try {
      await (await getBookRepo()).createMany(
        plan.fresh.map((b) => {
          const key = bookKey(b.title, b.author);
          const id = ids.current.get(key) ?? newId();
          ids.current.set(key, id);
          return { ...b, id, status: "wishlist" as const };
        }),
      );
      onAdded(plan.fresh.length);
    } catch {
      setErr(true);
      setBusy(false);
    }
  }

  return (
    <section aria-label={bn.shelf.bulkTitle} className="space-y-3 rounded-2xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="text-sm text-muted">🗂️ {bn.shelf.bulkTitle}</h2>
      <p className="text-sm text-muted">{bn.shelf.bulkHint}</p>
      <textarea aria-label={bn.shelf.bulkTitle} value={text} rows={10} disabled={busy} onChange={(e) => setText(e.target.value)} className={`${field} font-serif`} />
      {text.trim() && <p role="status" className="text-sm">{bn.shelf.bulkPreview(bnNum(plan.fresh.length), bnNum(plan.dup))}</p>}
      {plan.tooLong > 0 && <p className="text-sm text-accent-text">{bn.shelf.bulkTooLong(bnNum(plan.tooLong))}</p>}
      {over && <p role="alert" className="text-sm text-accent-text">{bn.shelf.bulkOver(bnNum(BOOK_LIST_MAX))}</p>}
      {err && <p role="alert" className="text-accent-text">{bn.shelf.saveFailed}</p>}
      <div className="flex flex-wrap gap-2">
        {plan.fresh.length > 0 && !over && (
          <button type="button" onClick={() => void submit()} aria-disabled={busy} className={primaryPill}>
            {busy ? bn.shelf.adding : bn.shelf.bulkAdd(bnNum(plan.fresh.length))}
          </button>
        )}
        <button type="button" onClick={onCancel} className={pill}>
          {bn.ideas.cancel}
        </button>
      </div>
    </section>
  );
}
