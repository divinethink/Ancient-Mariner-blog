"use client";

import { useRef, useState, type ReactNode } from "react";
import { Segmented } from "@/components/ui/Segmented";
import { Toggle } from "@/components/ui/Toggle";
import type { BookWithId } from "@/data/bookRepo";
import { getBookRepo } from "@/data/bookRepo.wire";
import { bn } from "@/i18n/bn";
import { BOOK_AUTHOR_MAX, BOOK_NOTE_MAX, BOOK_TITLE_MAX, bookKey, cleanCategory } from "@/lib/books";
import type { BookStatus } from "@/lib/enums";
import { newId } from "@/lib/id";
import { DiarySheet } from "../diary/DiarySheet";
import { CoverPicker } from "../posts/[postId]/edit/CoverPicker";
import { CategoryField } from "./CategoryField";
import { MarkFields } from "./MarkFields";
import { STATUS_LABEL, field, pill, primaryPill } from "./shared";

type Props = {
  status: BookStatus;
  category: string;
  today: string;
  known: readonly string[];
  books: readonly BookWithId[];
  onAdded: (b: BookWithId) => void;
  onCancel: () => void;
  /** শিটের ওপরে 'একটি / অনেক' বাছাই; লেখা শুরু হলে লুকায় */
  tabs: ReactNode;
};

export function BookForm({ status: initialStatus, category: initialCategory, today, known, books, onAdded, onCancel, tabs }: Props) {
  const [status, setStatus] = useState<BookStatus>(initialStatus);
  const [endedToday, setEndedToday] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [category, setCategory] = useState(initialCategory);
  const [desc, setDesc] = useState("");
  const [priority, setPriority] = useState(0);
  const [summary, setSummary] = useState(false);
  const [cover, setCover] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  /** যে বইয়ের জন্য 'আগেই আছে' সতর্কতা দেখানো হয়েছে */
  const [warned, setWarned] = useState("");
  const idRef = useRef<string>("");

  async function submit() {
    if (busy) return;
    if (!title.trim()) {
      setErr(bn.shelf.titleRequired);
      return;
    }
    const key = bookKey(title, author);
    if (warned !== key && books.some((b) => bookKey(b.title, b.author) === key)) {
      setWarned(key);
      setErr(bn.shelf.duplicate);
      return;
    }
    if (!idRef.current) idRef.current = newId(); // ব্যর্থ হলে একই id-তে retry ⇒ duplicate হয় না
    setBusy(true);
    setErr(null);
    try {
      const made = await (await getBookRepo()).create({
        id: idRef.current,
        title,
        author,
        note: desc,
        category: cleanCategory(category),
        ...(priority ? { priority } : {}),
        summary,
        ...(cover ? { coverMediaId: cover } : {}),
        status,
        ...(status === "reading" ? { startDay: today } : {}),
        ...(status === "finished" && endedToday ? { endDay: today } : {}),
      });
      onAdded(made);
    } catch {
      setErr(bn.shelf.saveFailed);
      setBusy(false);
    }
  }

  const dirty = Boolean(title || author || desc || cover);
  /** ভুল-ছোঁয়ায় লেখা না হারায়: কিছু লেখা থাকলে দ্বিতীয়বার চাপে বন্ধ */
  function close() {
    if (dirty && !leaving) return setLeaving(true);
    onCancel();
  }

  return (
    <DiarySheet
      title={bn.shelf.addBook}
      closeLabel={bn.shelf.close}
      onClose={close}
      busy={busy}
      footer={
        <>
          {err && <p role="alert" className="text-sm text-accent-text">{err}</p>}
          {leaving && <p role="alert" className="text-sm text-accent-text">{bn.shelf.discard}</p>}
          <div className="flex gap-2">
            <button type="button" onClick={() => void submit()} aria-disabled={busy} className={`${primaryPill} flex-1`}>
              {busy ? bn.shelf.adding : bn.shelf.add}
            </button>
            <button type="button" disabled={busy} onClick={close} className={pill}>
              {bn.ideas.cancel}
            </button>
          </div>
        </>
      }
    >
      {!dirty && tabs}
      <label className="block text-sm">
        {bn.shelf.titleLabel}
        <input value={title} maxLength={BOOK_TITLE_MAX} onChange={(e) => { setTitle(e.target.value); setErr(null); setLeaving(false); }} className={`${field} mt-1`} />
      </label>
      <label className="block text-sm">
        {bn.shelf.authorLabel}
        <input value={author} maxLength={BOOK_AUTHOR_MAX} onChange={(e) => setAuthor(e.target.value)} className={`${field} mt-1`} />
      </label>
      <div className="space-y-2">
        <p className="text-sm">{bn.shelf.statusLabel}</p>
        <Segmented
          label={bn.shelf.statusLabel}
          compact
          value={status}
          options={(["wishlist", "reading", "finished", "paused"] as const).map((s) => ({ value: s, label: s === "finished" ? bn.shelf.readBeforeShort : STATUS_LABEL[s] }))}
          onChange={setStatus}
        />
        {status === "finished" && <Toggle checked={endedToday} onChange={setEndedToday} label={bn.shelf.finishedToday} hint={bn.shelf.finishedTodayHint} />}
      </div>
      <MarkFields priority={priority} summary={summary} onPriority={setPriority} onSummary={setSummary} />
      <details className="rounded-2xl border border-line bg-surface px-3">
        <summary className="flex min-h-12 cursor-pointer items-center text-sm font-semibold">{bn.shelf.moreInfo}</summary>
        <div className="space-y-3 pb-3">
          <CategoryField value={category} known={known} onChange={setCategory} />
          <label className="block text-sm">
            {bn.shelf.descLabel}
            <textarea value={desc} maxLength={BOOK_NOTE_MAX} rows={3} onChange={(e) => setDesc(e.target.value)} className={`${field} mt-1 font-serif`} />
          </label>
          <CoverPicker value={cover} disabled={busy} shape="square" labels={bn.shelf.cover} onChange={setCover} />
        </div>
      </details>
    </DiarySheet>
  );
}
