"use client";

import type { BookWithId } from "@/data/bookRepo";
import { Icon } from "@/components/icons";
import { bn } from "@/i18n/bn";
import { BookCover } from "./BookCover";
import { Stars } from "./Stars";
import { STATUS_LABEL } from "./shared";

type Props = { book: BookWithId; src?: string | undefined; busy: boolean; showStatus: boolean; onTick: () => void; onOpen: () => void };

/** মলাট-তাকের একটা বই: ট্যাপে বিস্তারিত, কোণের গোলে 'পড়া শেষ' টিক */
export function BookTile({ book: b, src, busy, showStatus, onTick, onOpen }: Props) {
  const done = b.status === "finished";
  return (
    <li className="relative min-w-0">
      <button type="button" aria-label={bn.shelf.openBook(b.title)} onClick={onOpen} className="block w-full text-left transition-transform active:scale-[.97] motion-reduce:transition-none">
        <BookCover book={b} src={src} large />
        <span aria-hidden className="mt-1 block h-1.5 rounded-full bg-[color-mix(in_srgb,var(--accent)_28%,var(--line))] shadow-sm" />
        <span className="mt-1.5 line-clamp-2 break-words font-serif text-sm font-bold leading-snug">{b.title}</span>
      </button>
      <span className="block truncate text-xs text-muted">{showStatus ? STATUS_LABEL[b.status] : b.author}</span>
      {done && b.rating ? <Stars value={b.rating} className="text-xs" /> : b.priority ? <span aria-hidden className="text-xs text-accent-text">{"★".repeat(b.priority)}</span> : null}
      <button type="button" aria-pressed={done} aria-label={done ? bn.shelf.untick(b.title) : bn.shelf.tick(b.title)} disabled={busy} onClick={onTick} className="absolute right-0 top-0 flex size-11 items-center justify-center disabled:opacity-50">
        <span aria-hidden className={`flex size-7 items-center justify-center rounded-full border-2 shadow-md ${done ? "border-btn-bg bg-btn-bg text-btn-tx" : "border-white/80 bg-black/35 text-transparent"}`}>
          <Icon name="check" size={16} strokeWidth={3} />
        </span>
      </button>
    </li>
  );
}
