"use client";

import { useRef, useState } from "react";
import { Icon } from "@/components/icons";
import type { BookWithId } from "@/data/bookRepo";
import type { QuoteWithId } from "@/data/quoteRepo";
import { getQuoteRepo } from "@/data/quoteRepo.wire";
import { bn } from "@/i18n/bn";
import { QUOTE_MAX, QUOTE_PAGE_MAX } from "@/lib/books";
import { newId } from "@/lib/id";
import { pickerBooks } from "@/lib/quotes";
import { DiarySheet } from "../../diary/DiarySheet";
import { STATUS_LABEL, field, primaryPill } from "../shared";

type Props = {
  /** না দিলে নতুন উদ্ধৃতি */
  quote?: QuoteWithId | undefined;
  books: readonly BookWithId[];
  onSaved: () => void;
  onClose: () => void;
};

/** উদ্ধৃতি লেখা/সম্পাদনার শিট; বই বাছাই একই শিটের ভেতরে */
export function QuoteSheet({ quote, books, onSaved, onClose }: Props) {
  const [text, setText] = useState(quote?.text ?? "");
  const [page, setPage] = useState(quote?.page ?? "");
  // বই মুছে গিয়ে থাকলেও সম্পাদনায় পুরনো নাম-কপি থেকে যায়
  const [book, setBook] = useState({ id: quote?.bookId ?? "", title: quote?.bookTitle ?? "" });
  const [picking, setPicking] = useState(false);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const idRef = useRef<string>("");

  const dirty =
    text !== (quote?.text ?? "") || page !== (quote?.page ?? "") || book.id !== (quote?.bookId ?? "") || book.title !== (quote?.bookTitle ?? "");

  async function submit() {
    if (busy) return;
    if (!text.trim()) {
      setErr(bn.shelf.quoteTextRequired);
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const repo = await getQuoteRepo();
      const input = { text, page, bookId: book.id, bookTitle: book.title };
      if (quote) await repo.update(quote.id, input);
      else {
        if (!idRef.current) idRef.current = newId(); // ব্যর্থ হলে একই id-তে retry ⇒ duplicate হয় না
        await repo.create({ id: idRef.current, ...input });
      }
      onSaved();
    } catch {
      setErr(bn.shelf.saveFailed);
      setBusy(false);
    }
  }

  /** ভুল-ছোঁয়ায় লেখা না হারায়: কিছু বদলালে দ্বিতীয়বার চাপে বন্ধ */
  function close() {
    if (picking) return setPicking(false);
    if (dirty && !leaving) return setLeaving(true);
    onClose();
  }

  function choose(next: { id: string; title: string }) {
    setBook(next);
    setPicking(false);
    setQuery("");
    setLeaving(false);
  }

  const found = picking ? pickerBooks(books, query) : [];
  const row = "flex min-h-12 w-full items-center justify-between gap-3 border-b border-line py-2 text-left";

  return (
    <DiarySheet
      title={picking ? bn.shelf.quotePickTitle : quote ? bn.shelf.quoteEditTitle : bn.shelf.quoteNew}
      closeLabel={bn.shelf.close}
      onClose={close}
      busy={busy}
      footer={
        picking ? undefined : (
          <>
            {err && <p role="alert" className="text-sm text-accent-text">{err}</p>}
            {leaving && <p role="alert" className="text-sm text-accent-text">{bn.shelf.discard}</p>}
            <button type="button" onClick={() => void submit()} aria-disabled={busy} className={`${primaryPill} w-full`}>
              {quote ? bn.shelf.editSave : bn.shelf.quoteAdd}
            </button>
          </>
        )
      }
    >
      {picking ? (
        <div className="min-h-[50vh]">
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label={bn.shelf.quoteBookSearch} placeholder={bn.shelf.quoteBookSearch} className={field} />
          <ul className="mt-2">
            <li>
              <button type="button" onClick={() => choose({ id: "", title: "" })} className={row}>
                <span className="text-muted">{bn.shelf.quoteNoBook}</span>
                {!book.id && !book.title && <Icon name="check" size={20} />}
              </button>
            </li>
            {found.map((b) => (
              <li key={b.id}>
                <button type="button" aria-pressed={book.id === b.id} onClick={() => choose({ id: b.id, title: b.title })} className={row}>
                  <span className="min-w-0">
                    <span className="block font-serif">{b.title}</span>
                    <span className="block text-sm text-muted">{[b.author, STATUS_LABEL[b.status]].filter(Boolean).join(" · ")}</span>
                  </span>
                  {book.id === b.id && <Icon name="check" size={20} />}
                </button>
              </li>
            ))}
          </ul>
          {query && found.length === 0 && <p className="mt-3 text-center text-sm text-muted">{bn.shelf.quoteBookNone}</p>}
        </div>
      ) : (
        <div className="space-y-3">
          <textarea value={text} maxLength={QUOTE_MAX} rows={6} aria-label={bn.shelf.quoteTextLabel} placeholder={bn.shelf.quoteTextPlaceholder} onChange={(e) => { setText(e.target.value); setErr(null); setLeaving(false); }} className={`${field} block font-serif`} />
          <div className="flex gap-2">
            <button type="button" onClick={() => setPicking(true)} className={`${field} flex min-w-0 flex-1 items-center justify-between gap-2 text-left`}>
              <span className={`truncate ${book.title ? "" : "text-muted"}`}>{book.title || bn.shelf.quotePickBook}</span>
              <span aria-hidden className="text-muted">▾</span>
            </button>
            <input value={page} maxLength={QUOTE_PAGE_MAX} aria-label={bn.shelf.quotePageLabel} placeholder={bn.shelf.quotePageShort} onChange={(e) => { setPage(e.target.value); setLeaving(false); }} className={`${field} w-24! shrink-0`} />
          </div>
        </div>
      )}
    </DiarySheet>
  );
}
