"use client";

import { useCallback, useState } from "react";
import type { BookPatch, BookWithId } from "@/data/bookRepo";
import { bn } from "@/i18n/bn";
import { BOOK_REVIEW_MAX } from "@/lib/books";
import { DiarySheet } from "../diary/DiarySheet";
import { BookCover } from "./BookCover";
import { StarInput } from "./Stars";
import { field, pill, primaryPill } from "./shared";

type Props = {
  book: BookWithId;
  src?: string | undefined;
  busy: boolean;
  error: string | null;
  /** সফল হলে true */
  onSave: (patch: BookPatch) => Promise<boolean>;
  /** দিলে 'ফিরিয়ে নিন' দেখায় (এইমাত্র শেষ করা হয়েছে) */
  onUndo?: (() => void) | undefined;
  onClose: () => void;
};

/** বই শেষ করার পর (বা পরে) রেটিং ও ছোট মন্তব্য */
export function FinishSheet({ book, src, busy, error, onSave, onUndo, onClose }: Props) {
  const [rating, setRating] = useState(book.rating ?? 0);
  const [review, setReview] = useState(book.review);
  const close = useCallback(() => onClose(), [onClose]);

  async function save() {
    if (await onSave({ rating: rating || null, review })) onClose();
  }

  return (
    <DiarySheet
      title={onUndo ? bn.shelf.finishTitle : bn.shelf.reviewTitle}
      closeLabel={bn.shelf.close}
      onClose={close}
      busy={busy}
      footer={
        <>
          {error && <p role="alert" className="text-sm text-accent-text">{error}</p>}
          <div className="flex gap-2">
            <button type="button" disabled={busy} onClick={() => void save()} className={`${primaryPill} flex-1`}>{bn.shelf.editSave}</button>
            <button type="button" disabled={busy} onClick={onClose} className={pill}>{onUndo ? bn.shelf.reviewLater : bn.ideas.cancel}</button>
          </div>
          {onUndo && (
            <button type="button" disabled={busy} onClick={onUndo} className="min-h-11 w-full text-sm font-semibold text-accent-text">↩ {bn.shelf.undo}</button>
          )}
        </>
      }
    >
      <div className="flex flex-col items-center gap-2 text-center">
        <span className="block w-24"><BookCover book={book} src={src} large /></span>
        <p className="font-serif text-lg font-bold leading-snug">{book.title}</p>
        {book.author && <p className="text-sm text-muted">{book.author}</p>}
      </div>
      <div>
        <p className="text-center text-sm text-muted">{bn.shelf.ratingLabel}</p>
        <StarInput value={rating} onChange={setRating} />
      </div>
      <label className="block text-sm">
        {bn.shelf.reviewLabel}
        <textarea value={review} maxLength={BOOK_REVIEW_MAX} rows={3} placeholder={bn.shelf.reviewPlaceholder} onChange={(e) => setReview(e.target.value)} className={`${field} mt-1 font-serif`} />
      </label>
    </DiarySheet>
  );
}
