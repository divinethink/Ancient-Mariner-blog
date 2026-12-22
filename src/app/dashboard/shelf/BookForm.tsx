"use client";

import { useRef, useState } from "react";
import type { BookWithId } from "@/data/bookRepo";
import { getBookRepo } from "@/data/bookRepo.wire";
import { bn } from "@/i18n/bn";
import { BOOK_AUTHOR_MAX, BOOK_NOTE_MAX, BOOK_TITLE_MAX, bookKey, cleanCategory } from "@/lib/books";
import type { BookStatus } from "@/lib/enums";
import { newId } from "@/lib/id";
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
};

export function BookForm({ status, category: initialCategory, today, known, books, onAdded, onCancel }: Props) {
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
        ...(status === "finished" ? { endDay: today } : {}),
      });
      onAdded(made);
    } catch {
      setErr(bn.shelf.saveFailed);
      setBusy(false);
    }
  }

  return (
    <section aria-label={bn.shelf.addTitle} className="space-y-3 rounded-2xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="text-sm text-muted">📚 {bn.shelf.addTitle}</h2>
      <label className="block text-sm">
        {bn.shelf.titleLabel}
        <input value={title} maxLength={BOOK_TITLE_MAX} onChange={(e) => setTitle(e.target.value)} className={`${field} mt-1`} />
      </label>
      <label className="block text-sm">
        {bn.shelf.authorLabel}
        <input value={author} maxLength={BOOK_AUTHOR_MAX} onChange={(e) => setAuthor(e.target.value)} className={`${field} mt-1`} />
      </label>
      <CategoryField value={category} known={known} onChange={setCategory} />
      <MarkFields priority={priority} summary={summary} onPriority={setPriority} onSummary={setSummary} />
      <label className="block text-sm">
        {bn.shelf.descLabel}
        <textarea value={desc} maxLength={BOOK_NOTE_MAX} rows={3} onChange={(e) => setDesc(e.target.value)} className={`${field} mt-1 font-serif`} />
      </label>
      <CoverPicker value={cover} disabled={busy} shape="square" labels={bn.shelf.cover} onChange={setCover} />
      <p className="text-sm text-muted">{bn.shelf.addsTo(STATUS_LABEL[status])}</p>
      {err && <p role="alert" className="text-accent-text">{err}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={() => void submit()} aria-disabled={busy} className={primaryPill}>
          {busy ? bn.shelf.adding : bn.shelf.add}
        </button>
        <button type="button" onClick={onCancel} className={pill}>
          {bn.ideas.cancel}
        </button>
      </div>
    </section>
  );
}
