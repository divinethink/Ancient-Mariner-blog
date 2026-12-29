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

const mainBtn = "flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-btn-bg px-4 text-base font-semibold text-btn-tx shadow-[0_8px_18px_-10px_rgba(0,0,0,.55)] transition-transform active:scale-[.98] disabled:opacity-60 motion-reduce:transition-none";
const softBtn = "min-h-11 rounded-2xl bg-[color-mix(in_srgb,var(--accent)_12%,var(--surface))] px-3 text-sm font-medium transition-transform active:scale-[.98] disabled:opacity-60 motion-reduce:transition-none";
const tile = "flex min-w-0 flex-col items-center gap-1.5 text-center text-xs leading-tight text-muted disabled:opacity-60";
const tileIcon = "flex size-12 items-center justify-center rounded-2xl border border-line bg-bg text-text shadow-sm";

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
  /** তারিখ ছাড়া 'শেষ' */
  onReadBefore: () => void;
  onToggleQueue: () => void;
  /** সফল হলে true */
  onSave: (patch: BookPatch) => Promise<boolean>;
  onDelete: () => void;
  /** রেটিং ও মন্তব্যের শিট খোলা */
  onReview: () => void;
  /** মলাট-ছবির ঠিকানা */
  src?: string | undefined;
  /** বিস্তারিত-শিটে: সবসময় খোলা, বাড়তি বর্ডার ছাড়া */
  inSheet?: boolean;
};

/** সংক্ষিপ্ত সারি (টিক · মলাট-অক্ষর · নাম); ট্যাপে খুলে বাকি কাজ */
export function BookCard({ book: b, busy, known, showStatus, onTick, onStatus, onReadBefore, onToggleQueue, onSave, onDelete, onReview, src, inSheet = false }: Props) {
  const [open, setOpen] = useState(inSheet);
  const [editing, setEditing] = useState(false);
  const [coverOpen, setCoverOpen] = useState(false);
  const done = b.status === "finished";
  const isPub = b.visibility === "public";
  const chip = "rounded-full border border-line px-2 py-0.5 text-xs text-muted";

  return (
    <li className={inSheet ? "" : `rounded-2xl border bg-surface shadow-sm transition-colors ${open ? "border-btn-bg" : "border-line"}`}>
      <div className={`flex items-center gap-1 py-2 ${inSheet ? "" : "pl-1 pr-3"}`}>
        <button type="button" aria-pressed={done} aria-label={done ? bn.shelf.untick(b.title) : bn.shelf.tick(b.title)} disabled={busy} onClick={onTick} className="flex size-12 shrink-0 items-center justify-center disabled:opacity-50">
          <span aria-hidden className={`flex size-7 items-center justify-center rounded-full border-2 ${done ? "border-btn-bg bg-btn-bg text-btn-tx" : "border-muted text-transparent"}`}>
            <Icon name="check" size={16} strokeWidth={3} />
          </span>
        </button>
        <button type="button" aria-expanded={open} disabled={inSheet} onClick={() => setOpen(!open)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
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
          {!inSheet && <Icon name="chevron" size={18} className={`shrink-0 text-muted transition-transform motion-reduce:transition-none ${open ? "rotate-90" : ""}`} />}
        </button>
      </div>

      {open && (
        <div className={`space-y-3 border-t border-line ${inSheet ? "pt-3" : "p-3"}`}>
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
            <div className="space-y-2.5">
              {done ? (
                <button type="button" disabled={busy} onClick={onReview} className={mainBtn}>★ {bn.shelf.reviewTitle}</button>
              ) : b.status === "reading" ? (
                <button type="button" disabled={busy} onClick={() => onStatus("finished")} className={mainBtn}>
                  <Icon name="check" size={18} strokeWidth={2.6} />
                  {bn.shelf.markFinished}
                </button>
              ) : (
                <button type="button" disabled={busy} onClick={() => onStatus("reading")} className={mainBtn}>
                  <Icon name="library" size={18} />
                  {bn.shelf.startReading}
                </button>
              )}

              <div className="grid grid-cols-2 gap-2 [&>:only-child]:col-span-2">
                {done && <button type="button" disabled={busy} onClick={() => onStatus("reading")} className={softBtn}>{bn.shelf.backToReading}</button>}
                {b.status === "reading" && <button type="button" disabled={busy} onClick={() => onStatus("paused")} className={softBtn}>⏸ {bn.shelf.pause}</button>}
                {b.status !== "wishlist" && <button type="button" disabled={busy} onClick={() => onStatus("wishlist")} className={softBtn}>{bn.shelf.moveToWishlist}</button>}
                {b.status === "wishlist" && <button type="button" disabled={busy} onClick={onReadBefore} className={softBtn}>{bn.shelf.readBefore}</button>}
                {done && b.endDay && <button type="button" disabled={busy} onClick={onReadBefore} className={softBtn}>{bn.shelf.clearEndDay}</button>}
                {b.status === "wishlist" && (
                  <button type="button" disabled={busy} onClick={onToggleQueue} className={softBtn}>
                    {b.upNext === undefined ? bn.shelf.upNextAdd : bn.shelf.upNextRemove}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-4 gap-2 border-t border-line pt-3">
                <button type="button" aria-pressed={b.owned} aria-label={b.owned ? bn.shelf.unmarkOwned : bn.shelf.ownedShort} disabled={busy} onClick={() => void onSave({ owned: !b.owned })} className={tile}>
                  <span className={`${tileIcon} ${b.owned ? "bg-btn-bg text-btn-tx" : ""}`}><Icon name={b.owned ? "check" : "bookmark"} size={20} /></span>
                  {bn.shelf.ownedShort}
                </button>
                <button type="button" onClick={() => setEditing(true)} className={tile}>
                  <span className={tileIcon}><Icon name="edit" size={20} /></span>
                  {bn.shelf.edit}
                </button>
                <button type="button" aria-expanded={coverOpen} onClick={() => setCoverOpen(!coverOpen)} className={tile}>
                  <span className={tileIcon}><Icon name="image" size={20} /></span>
                  {bn.shelf.coverBtn}
                </button>
                {isPub ? (
                  <button type="button" disabled={busy} onClick={() => void onSave({ visibility: "private" })} className={tile}>
                    <span className={tileIcon}><Icon name="lock" size={20} /></span>
                    {bn.shelf.privateShort}
                  </button>
                ) : (
                  <ConfirmButton
                    label={<><span className={tileIcon}><Icon name="globe" size={20} /></span>{bn.shelf.publicShort}</>}
                    question={bn.shelf.makePublicQ}
                    yesLabel={bn.shelf.yes}
                    disabled={busy}
                    onConfirm={() => void onSave({ visibility: "public" })}
                    className={tile}
                    askClassName="col-span-full justify-center rounded-2xl border border-line p-3"
                  />
                )}
              </div>

              <div className="flex justify-center">
                <ConfirmButton label={bn.shelf.remove} question={bn.shelf.removeQ} disabled={busy} onConfirm={onDelete} className="min-h-11 px-4 text-sm text-muted underline underline-offset-4" askClassName="justify-center" />
              </div>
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
