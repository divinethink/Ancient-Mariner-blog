"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { EmptyState } from "@/components/ui/EmptyState";
import type { BookWithId } from "@/data/bookRepo";
import { getBookRepo } from "@/data/bookRepo.wire";
import type { QuoteWithId } from "@/data/quoteRepo";
import { getQuoteRepo } from "@/data/quoteRepo.wire";
import { bn } from "@/i18n/bn";
import { searchQuotes } from "@/lib/quotes";
import { ConfirmButton } from "../../ConfirmButton";
import { bnNum, field, pill, primaryPill } from "../shared";
import { QuoteSheet } from "./QuoteSheet";
import { useBackClose } from "@/components/useBackClose";

/** উদ্ধৃতি-খাতা (দিনলিপি-ঘ ধাপ ১): সবসময় private; বই ঐচ্ছিক, নাম-কপি রাখা হয় */
export function QuoteList() {
  const [items, setItems] = useState<QuoteWithId[] | undefined>();
  const [books, setBooks] = useState<BookWithId[]>([]);
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);
  const [actionErr, setActionErr] = useState(false);
  const [query, setQuery] = useState("");
  const [menu, setMenu] = useState("");
  useBackClose(menu !== "", () => setMenu(""));
  /** null = শিট বন্ধ; "new" = নতুন; নইলে যেটা সম্পাদনা হচ্ছে */
  const [editing, setEditing] = useState<QuoteWithId | "new" | null>(null);

  useEffect(() => {
    let dead = false;
    getQuoteRepo()
      .then((r) => r.list())
      .then((l) => {
        if (dead) return;
        setItems(l);
        setFailed(false);
      })
      .catch(() => {
        if (dead) return;
        setFailed(true);
        setItems((p) => p ?? []);
      });
    return () => {
      dead = true;
    };
  }, [version]);

  useEffect(() => {
    let dead = false;
    getBookRepo()
      .then((r) => r.list())
      .then((l) => {
        if (!dead) setBooks(l);
      })
      .catch(() => undefined); // বই না এলেও উদ্ধৃতি লেখা যায় (বই ঐচ্ছিক)
    return () => {
      dead = true;
    };
  }, []);

  async function remove(id: string) {
    setActionErr(false);
    try {
      await (await getQuoteRepo()).delete(id);
      setVersion((v) => v + 1);
    } catch {
      setActionErr(true);
    }
  }

  const all = items ?? [];
  const shown = searchQuotes(all, books, query);

  return (
    <>
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="font-serif text-3xl font-bold">{bn.shelf.quotesTitle}</h1>
        {all.length > 0 && <span className="shrink-0 text-sm text-muted">{bn.shelf.quoteCount(bnNum(all.length))}</span>}
      </div>
      <p className="mt-1 text-sm text-muted">{bn.shelf.quotesIntro}</p>

      {all.length > 0 && (
        <div className="relative mt-4">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted">
            <Icon name="search" size={18} />
          </span>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label={bn.shelf.quoteSearch} placeholder={bn.shelf.quoteSearch} className={`${field} rounded-full! pl-11!`} />
        </div>
      )}

      {failed && <p role="alert" className="mt-4 text-accent-text">{bn.shelf.loadFailed}</p>}
      {actionErr && <p role="alert" className="mt-4 text-accent-text">{bn.shelf.actionFailed}</p>}
      {items !== undefined && all.length === 0 && !failed && (
        <div className="mt-4">
          <EmptyState icon="edit" text={bn.shelf.quotesEmpty} />
        </div>
      )}
      {all.length > 0 && shown.length === 0 && <p className="mt-6 text-center text-muted">{bn.shelf.quoteSearchNone}</p>}

      <ul className="mt-4 space-y-3">
        {shown.map((q) => (
          <li key={q.id} className="rounded-2xl border border-line bg-surface p-4 pb-2">
            <p className="whitespace-pre-line break-words font-serif text-lg leading-relaxed">“{q.text}”</p>
            <div className="mt-1 flex items-center justify-between gap-2">
              <p className="min-w-0 text-sm text-muted">
                {[q.bookTitle, q.page && bn.shelf.quotePage(q.page)].filter(Boolean).join(" · ")}
              </p>
              <button
                type="button"
                aria-label={bn.shelf.quoteMore}
                aria-expanded={menu === q.id}
                onClick={() => setMenu((m) => (m === q.id ? "" : q.id))}
                className="-mr-2 flex size-11 shrink-0 items-center justify-center rounded-full text-muted"
              >
                <Icon name="more" size={20} />
              </button>
            </div>
            {menu === q.id && (
              <div className="flex flex-wrap gap-2 border-t border-line pb-2 pt-3">
                <button type="button" onClick={() => { setMenu(""); setEditing(q); }} className={pill}>
                  {bn.shelf.edit}
                </button>
                <ConfirmButton label={bn.shelf.quoteRemove} question={bn.shelf.quoteRemoveQ} onConfirm={() => void remove(q.id)} className={pill} />
              </div>
            )}
          </li>
        ))}
      </ul>

      {/* মোবাইলে নিচের মেনুর ওপরে ভেসে থাকে */}
      <div className="sticky bottom-20 z-10 mt-4 lg:bottom-4">
        <button type="button" onClick={() => setEditing("new")} className={`${primaryPill} flex w-full items-center justify-center gap-2 shadow-lg`}>
          <Icon name="plus" size={18} />
          {bn.shelf.quoteNew}
        </button>
      </div>

      {editing && (
        <QuoteSheet
          quote={editing === "new" ? undefined : editing}
          books={books}
          onSaved={() => {
            setEditing(null);
            setQuery("");
            setVersion((v) => v + 1);
          }}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}
