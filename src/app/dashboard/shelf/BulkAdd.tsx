"use client";

import { useMemo, useRef, useState, type ReactNode } from "react";
import { Toggle } from "@/components/ui/Toggle";
import type { BookMarks, BookWithId } from "@/data/bookRepo";
import { getBookRepo } from "@/data/bookRepo.wire";
import { bn } from "@/i18n/bn";
import { BOOK_LIST_MAX, bookKey, parseBookList, stripMarkNote } from "@/lib/books";
import { newId } from "@/lib/id";
import { DiarySheet } from "../diary/DiarySheet";
import { bnNum, field, pill, primaryPill } from "./shared";

type Props = { books: readonly BookWithId[]; onAdded: (count: number, marked: number, moved: number) => void; onCancel: () => void; tabs: ReactNode };

/** তালিকা পেস্ট করে একবারে যোগ: আগে হিসাব দেখায়, আগে থেকে থাকা বই বাদ, সব বই private */
export function BulkAdd({ books, onAdded, onCancel, tabs }: Props) {
  const [text, setText] = useState("");
  const [read, setRead] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  const ids = useRef(new Map<string, string>()); // retry-তে একই id

  const plan = useMemo(() => {
    const list = parseBookList(text);
    // 'আগে পড়েছি'-তে শুধু নাম লিখলেও চলে: ওই নামের বই তাকে একটিই থাকলে সেটাই ধরা হয় (ডুপ্লিকেট হয় না)
    const matched = list.books.map((p) => {
      if (!read || p.author) return p;
      const same = books.filter((b) => bookKey(b.title) === bookKey(p.title));
      return same.length === 1 ? { ...p, author: same[0]!.author } : p;
    });
    const parsed = { books: matched, tooLong: list.tooLong };
    const seen = new Set(books.map((b) => bookKey(b.title, b.author)));
    const fresh = parsed.books.filter((b) => {
      const key = bookKey(b.title, b.author);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    // আগে থেকে থাকা বই: শুধু খালি তারকা/সামারি বসে; নিজের হাতে দেওয়া মান বদলায় না
    const have = new Map(books.map((b) => [bookKey(b.title, b.author), b]));
    const marks = new Map<string, BookMarks>();
    const move = new Set<string>();
    for (const p of parsed.books) {
      const b = have.get(bookKey(p.title, p.author));
      if (!b) continue;
      if (read && (b.status === "wishlist" || b.status === "paused")) move.add(b.id);
      const priority = b.priority === undefined ? p.priority : undefined;
      const summary = !b.summary && p.summary;
      if (priority || summary) marks.set(b.id, { id: b.id, note: stripMarkNote(b.note), ...(priority ? { priority } : {}), ...(summary ? { summary } : {}) });
    }
    return { fresh, marks: [...marks.values()], move: [...move], dup: parsed.books.length - fresh.length, tooLong: parsed.tooLong };
  }, [text, books, read]);
  const over = books.length + plan.fresh.length > BOOK_LIST_MAX;
  const work = plan.fresh.length + plan.marks.length + plan.move.length;
  const close = () => {
    if (text.trim() && !leaving) return setLeaving(true);
    onCancel();
  };

  async function submit() {
    if (busy || over || work === 0) return;
    setBusy(true);
    setErr(false);
    try {
      const repo = await getBookRepo();
      if (plan.marks.length > 0) await repo.setMarks(plan.marks);
      if (plan.move.length > 0) await repo.markReadBefore(plan.move);
      if (plan.fresh.length > 0) await repo.createMany(
        plan.fresh.map((b) => {
          const key = bookKey(b.title, b.author);
          const id = ids.current.get(key) ?? newId();
          ids.current.set(key, id);
          return { ...b, id, status: read ? ("finished" as const) : ("wishlist" as const) };
        }),
      );
      onAdded(plan.fresh.length, plan.marks.length, plan.move.length);
    } catch {
      setErr(true);
      setBusy(false);
    }
  }

  return (
    <DiarySheet
      title={bn.shelf.addBook}
      closeLabel={bn.shelf.close}
      onClose={close}
      busy={busy}
      footer={
        <>
          {over && <p role="alert" className="text-sm text-accent-text">{bn.shelf.bulkOver(bnNum(BOOK_LIST_MAX))}</p>}
          {err && <p role="alert" className="text-sm text-accent-text">{bn.shelf.saveFailed}</p>}
          {leaving && <p role="alert" className="text-sm text-accent-text">{bn.shelf.discard}</p>}
          <div className="flex gap-2">
            {work > 0 && !over && (
              <button type="button" onClick={() => void submit()} aria-disabled={busy} className={`${primaryPill} flex-1`}>
                {busy ? bn.shelf.adding : plan.fresh.length > 0 ? (read ? bn.shelf.bulkAddRead : bn.shelf.bulkAdd)(bnNum(plan.fresh.length)) : plan.move.length > 0 ? bn.shelf.bulkApply(bnNum(plan.move.length)) : bn.shelf.bulkMarksOnly(bnNum(plan.marks.length))}
              </button>
            )}
            <button type="button" disabled={busy} onClick={close} className={pill}>
              {bn.ideas.cancel}
            </button>
          </div>
        </>
      }
    >
      {!text.trim() && tabs}
      <Toggle checked={read} onChange={setRead} label={bn.shelf.bulkRead} hint={bn.shelf.bulkReadHint} />
      <p className="text-sm text-muted">{bn.shelf.bulkHint}</p>
      <textarea aria-label={bn.shelf.bulkTitle} value={text} rows={8} disabled={busy} onChange={(e) => { setText(e.target.value); setLeaving(false); }} className={`${field} font-serif`} />
      {text.trim() && <p role="status" className="text-sm">{bn.shelf.bulkPreview(bnNum(plan.fresh.length), bnNum(plan.dup))}</p>}
      {plan.move.length > 0 && <p className="text-sm font-semibold">{bn.shelf.bulkMove(bnNum(plan.move.length))}</p>}
      {plan.marks.length > 0 && <p className="text-sm">{bn.shelf.bulkMarks(bnNum(plan.marks.length))}</p>}
      {plan.tooLong > 0 && <p className="text-sm text-accent-text">{bn.shelf.bulkTooLong(bnNum(plan.tooLong))}</p>}
    </DiarySheet>
  );
}
