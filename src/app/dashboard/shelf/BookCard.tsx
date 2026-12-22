"use client";

import { useState } from "react";
import type { BookPatch, BookWithId } from "@/data/bookRepo";
import { Icon } from "@/components/icons";
import { ClampText } from "@/components/ui/ClampText";
import { bn } from "@/i18n/bn";
import { BOOK_AUTHOR_MAX, BOOK_NOTE_MAX, BOOK_TITLE_MAX, cleanCategory } from "@/lib/books";
import type { BookStatus } from "@/lib/enums";
import { ConfirmButton } from "../ConfirmButton";
import { CoverPicker } from "../posts/[postId]/edit/CoverPicker";
import { BookCover } from "./BookCover";
import { CategoryField } from "./CategoryField";
import { MarkFields } from "./MarkFields";
import { Stars } from "./Stars";
import { STATUS_LABEL, field, pill, primaryPill } from "./shared";

const dayText = (k: string) => {
  const n = (s: string) => Number(s).toLocaleString("bn-BD", { useGrouping: false });
  return `${n(k.slice(8, 10))} ${bn.diary.months[Number(k.slice(5, 7)) - 1]} ${n(k.slice(0, 4))}`;
};

type Props = {
  book: BookWithId;
  busy: boolean;
  known: readonly string[];
  showStatus: boolean;
  onTick: () => void;
  onStatus: (s: BookStatus) => void;
  onToggleQueue: () => void;
  /** সফল হলে true */
  onSave: (patch: BookPatch) => Promise<boolean>;
  onDelete: () => void;
  /** রেটিং ও মন্তব্যের শিট খোলা */
  onReview: () => void;
  /** মলাট-ছবির ঠিকানা */
  src?: string | undefined;
  /** বিস্তারিত-শিটে: শুরু থেকেই খোলা */
  defaultOpen?: boolean;
};

/** সংক্ষিপ্ত সারি (টিক · মলাট-অক্ষর · নাম); ট্যাপে খুলে বাকি কাজ */
export function BookCard({ book: b, busy, known, showStatus, onTick, onStatus, onToggleQueue, onSave, onDelete, onReview, src, defaultOpen = false }: Props) {
  const [open, setOpen] = useState(defaultOpen);
  const [editing, setEditing] = useState(false);
  const [coverOpen, setCoverOpen] = useState(false);
  const done = b.status === "finished";
  const isPub = b.visibility === "public";
  const chip = "rounded-full border border-line px-2 py-0.5 text-xs text-muted";

  return (
    <li className={`rounded-2xl border bg-surface shadow-sm transition-colors ${open ? "border-btn-bg" : "border-line"}`}>
      <div className="flex items-center gap-1 py-2 pl-1 pr-3">
        <button type="button" aria-pressed={done} aria-label={done ? bn.shelf.untick(b.title) : bn.shelf.tick(b.title)} disabled={busy} onClick={onTick} className="flex size-12 shrink-0 items-center justify-center disabled:opacity-50">
          <span aria-hidden className={`flex size-7 items-center justify-center rounded-full border-2 ${done ? "border-btn-bg bg-btn-bg text-btn-tx" : "border-muted text-transparent"}`}>
            <Icon name="check" size={16} strokeWidth={3} />
          </span>
        </button>
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
          <BookCover book={b} src={src} />
          <span className="min-w-0 flex-1">
            <span className="block break-words font-serif text-lg font-bold leading-snug">{b.title}</span>
            {b.author && <span className="block break-words text-sm text-muted">{b.author}</span>}
            {done && b.rating && <Stars value={b.rating} className="block text-sm" />}
            <span className="mt-1 flex flex-wrap gap-1">
              {b.priority && (
                <span className={`${chip} text-accent-text`} aria-label={`${bn.shelf.priorityLabel}: ${b.priority.toLocaleString("bn-BD")}`} role="img">
                  {"★".repeat(b.priority)}
                </span>
              )}
              {b.summary && <span className={chip}>{bn.shelf.summary}</span>}
              {showStatus && <span className={chip}>{STATUS_LABEL[b.status]}</span>}
              {b.category && <span className={chip}>{b.category}</span>}
              {b.owned && <span className={chip}>📗 {bn.shelf.owned}</span>}
              {isPub && <span className={chip}>{bn.shelf.visibilityPublic}</span>}
            </span>
          </span>
          <Icon name="chevron" size={18} className={`shrink-0 text-muted transition-transform motion-reduce:transition-none ${open ? "rotate-90" : ""}`} />
        </button>
      </div>

      {open && (
        <div className="space-y-3 border-t border-line p-3">
          <p className="text-xs text-muted">
            {isPub ? bn.shelf.visibilityPublic : bn.shelf.visibilityPrivate}
            {b.startDay && ` · ${bn.shelf.started(dayText(b.startDay))}`}
            {done && b.endDay && ` · ${bn.shelf.ended(dayText(b.endDay))}`}
          </p>
          {b.note && !editing && <ClampText text={b.note} more={bn.ideas.more} less={bn.ideas.less} className="font-serif text-base" />}
          {done && b.review && !editing && (
            <blockquote className="whitespace-pre-line rounded-r-xl border-l-4 border-accent bg-[color-mix(in_srgb,var(--accent)_8%,var(--surface))] p-3 font-serif text-base">{b.review}</blockquote>
          )}
          {b.status === "paused" && <p className="text-xs text-muted">{bn.shelf.pausedNote}</p>}

          {editing ? (
            <EditForm book={b} known={known} onSave={onSave} onClose={() => setEditing(false)} />
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              {done && (
                <button type="button" disabled={busy} onClick={onReview} className={primaryPill}>★ {bn.shelf.reviewTitle}</button>
              )}
              {b.status !== "reading" && (
                <button type="button" disabled={busy} onClick={() => onStatus("reading")} className={done ? pill : primaryPill}>
                  {done ? bn.shelf.backToReading : bn.shelf.startReading}
                </button>
              )}
              {b.status === "reading" && (
                <>
                  <button type="button" disabled={busy} onClick={() => onStatus("finished")} className={primaryPill}>{bn.shelf.markFinished}</button>
                  <button type="button" disabled={busy} onClick={() => onStatus("paused")} className={pill}>{bn.shelf.pause}</button>
                </>
              )}
              {b.status !== "wishlist" && <button type="button" disabled={busy} onClick={() => onStatus("wishlist")} className={pill}>{bn.shelf.moveToWishlist}</button>}
              {b.status === "wishlist" && (
                <button type="button" disabled={busy} onClick={onToggleQueue} className={pill}>
                  {b.upNext === undefined ? bn.shelf.upNextAdd : bn.shelf.upNextRemove}
                </button>
              )}
              <button type="button" disabled={busy} onClick={() => void onSave({ owned: !b.owned })} className={pill}>{b.owned ? bn.shelf.unmarkOwned : bn.shelf.markOwned}</button>
              <button type="button" onClick={() => setEditing(true)} className={pill}>✎ {bn.shelf.edit}</button>
              <button type="button" onClick={() => setCoverOpen(!coverOpen)} className={pill}>{bn.shelf.coverBtn}</button>
              {isPub ? (
                <button type="button" disabled={busy} onClick={() => void onSave({ visibility: "private" })} className={pill}>{bn.shelf.makePrivate}</button>
              ) : (
                <ConfirmButton label={bn.shelf.makePublic} question={bn.shelf.makePublicQ} disabled={busy} onConfirm={() => void onSave({ visibility: "public" })} className={pill} />
              )}
              <ConfirmButton label={bn.shelf.remove} question={bn.shelf.removeQ} disabled={busy} onConfirm={onDelete} className={pill} />
            </div>
          )}
          {coverOpen && <CoverPicker value={b.coverMediaId ?? null} disabled={busy} shape="square" labels={bn.shelf.cover} onChange={(id) => void onSave({ coverMediaId: id })} />}
        </div>
      )}
    </li>
  );
}

function EditForm({ book, known, onSave, onClose }: { book: BookWithId; known: readonly string[]; onSave: Props["onSave"]; onClose: () => void }) {
  const [title, setTitle] = useState(book.title);
  const [author, setAuthor] = useState(book.author);
  const [category, setCategory] = useState(book.category);
  const [note, setNote] = useState(book.note);
  const [priority, setPriority] = useState(book.priority ?? 0);
  const [summary, setSummary] = useState(book.summary);
  const [busy, setBusy] = useState(false);
  const [needTitle, setNeedTitle] = useState(false);

  async function save() {
    if (busy) return;
    if (!title.trim()) {
      setNeedTitle(true);
      return;
    }
    setBusy(true);
    if (await onSave({ title, author, category: cleanCategory(category), note, priority: priority || null, summary })) onClose();
    else setBusy(false); // ব্যর্থ হলে লেখা ফর্মেই থাকে
  }

  return (
    <div className="space-y-3">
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
        {bn.shelf.noteLabel}
        <textarea value={note} maxLength={BOOK_NOTE_MAX} rows={4} onChange={(e) => setNote(e.target.value)} className={`${field} mt-1 font-serif`} />
      </label>
      {needTitle && !title.trim() && <p role="alert" className="text-accent-text">{bn.shelf.titleRequired}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={() => void save()} aria-disabled={busy} className={primaryPill}>{bn.shelf.editSave}</button>
        <button type="button" onClick={onClose} className={pill}>{bn.ideas.cancel}</button>
      </div>
    </div>
  );
}
