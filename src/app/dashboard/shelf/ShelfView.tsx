"use client";

import { useEffect, useState } from "react";
import type { BookPatch, BookWithId } from "@/data/bookRepo";
import { getBookRepo } from "@/data/bookRepo.wire";
import { triggerSiteRebuild } from "@/data/rebuildClient";
import { bn } from "@/i18n/bn";
import { UP_NEXT_MAX, categoryStats, countByStatus, finishedInYear, matchesBook, sortBooks, sortFinished, upNextQueue, type BookSort } from "@/lib/books";
import { dayKey } from "@/lib/datetime";
import type { BookStatus } from "@/lib/enums";
import { EmptyState } from "@/components/ui/EmptyState";
import { AddToggle } from "@/components/ui/AddToggle";
import { Segmented } from "@/components/ui/Segmented";
import { StatusCards, type StatusCardOption } from "@/components/ui/StatusCards";
import { useSiteTimezone } from "../SiteSettingsProvider";
import { BookCard } from "./BookCard";
import { BookForm } from "./BookForm";
import { BulkAdd } from "./BulkAdd";
import { CategoryTools } from "./CategoryTools";
import { bnNum, field, pill } from "./shared";

const PAGE = 30;
/** "" = সব; "1"–"3" = তারকা; "s" = সামারি */
type Mark = "" | "1" | "2" | "3" | "s";
type Undo = { id: string; text: string; patch: BookPatch };

/** পড়ার তাক: উইশলিস্ট, ক্যাটাগরি, টিক, 'এরপর পড়ব', খোঁজ। নতুন বই সবসময় private */
export function ShelfView() {
  const tz = useSiteTimezone();
  const [items, setItems] = useState<BookWithId[] | undefined>();
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);
  const [status, setStatus] = useState<BookStatus>("wishlist");
  const [category, setCategory] = useState("");
  const [query, setQuery] = useState("");
  const [mark, setMark] = useState<Mark>("");
  const [sort, setSort] = useState<BookSort>("priority");
  const [limit, setLimit] = useState(PAGE);
  const [form, setForm] = useState<"none" | "one" | "bulk">("none");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);
  const [undo, setUndo] = useState<Undo | null>(null);
  const [today] = useState(() => dayKey(Date.now(), tz));

  useEffect(() => {
    let dead = false;
    getBookRepo()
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
    if (!undo) return;
    const t = setTimeout(() => setUndo(null), 7000);
    return () => clearTimeout(t);
  }, [undo]);

  const all = items ?? [];
  const stats = categoryStats(all);
  const known = stats.map((c) => c.name);
  const activeCategory = known.includes(category) ? category : "";
  const categoryBooks = activeCategory ? all.filter((b) => b.category === activeCategory) : all;
  const hasMarks = all.some((b) => b.priority !== undefined || b.summary);
  const activeMark: Mark = hasMarks ? mark : "";
  const inCategory = activeMark ? categoryBooks.filter((b) => (activeMark === "s" ? b.summary : b.priority === Number(activeMark))) : categoryBooks;
  const counts = countByStatus(inCategory);
  const searching = query.trim() !== "";
  const matched = searching ? inCategory.filter((b) => matchesBook(b, query)) : inCategory.filter((b) => b.status === status);
  const sorted = status === "finished" && !searching && (sort === "recent" || sort === "priority") ? sortFinished(matched) : sortBooks(matched, sort);
  const queue = upNextQueue(all);
  const options: StatusCardOption<BookStatus>[] = (["wishlist", "reading", "finished", "paused"] as const).map((s) => ({
    value: s,
    label: { wishlist: bn.shelf.wishlist, reading: bn.shelf.reading, finished: bn.shelf.finished, paused: bn.shelf.paused }[s],
    count: bnNum(counts[s]),
  }));
  const year = Number(today.slice(0, 4));
  const percent = inCategory.length ? Math.round((counts.finished / inCategory.length) * 100) : 0;

  /** পাবলিক সাইটে প্রভাব পড়লে হালনাগাদ-ট্রিগার (শুধু স্পষ্ট ক্রিয়ায় — Dev Rule ১৮) */
  async function rebuild() {
    const ok = await triggerSiteRebuild(); // ব্যর্থ হলেও বদল সংরক্ষিত
    setMessage({ error: !ok, text: ok ? bn.shelf.siteNote : bn.build.triggerFailed });
  }

  async function run(fn: () => Promise<boolean>): Promise<boolean> {
    if (busy) return false;
    setBusy(true);
    setMessage(null);
    try {
      const affectsSite = await fn();
      if (affectsSite) await rebuild();
      return true;
    } catch {
      setMessage({ error: true, text: bn.shelf.actionFailed });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function write(id: string, patch: BookPatch): Promise<boolean> {
    const before = all.find((b) => b.id === id);
    const next = await (await getBookRepo()).update(id, patch);
    setItems((p) => p?.map((b) => (b.id === id ? next : b)));
    return before?.visibility === "public" || next.visibility === "public";
  }
  const save = (b: BookWithId) => (patch: BookPatch) => run(() => write(b.id, patch));

  const statusPatch = (b: BookWithId, s: BookStatus): BookPatch => ({
    status: s,
    ...(s === "reading" && !b.startDay ? { startDay: today } : {}),
    ...(s === "finished" ? { endDay: today } : {}),
    ...(s !== "wishlist" && b.upNext !== undefined ? { upNext: null } : {}),
  });

  async function tick(b: BookWithId) {
    const done = b.status === "finished";
    const ok = await save(b)(done ? { status: "wishlist", endDay: null } : statusPatch(b, "finished"));
    if (ok)
      setUndo({
        id: b.id,
        text: done ? bn.shelf.unticked(b.title) : bn.shelf.ticked(b.title),
        patch: { status: b.status, endDay: b.endDay ?? null, upNext: b.upNext ?? null },
      });
  }

  function toggleQueue(b: BookWithId) {
    if (b.upNext !== undefined) return void save(b)({ upNext: null });
    if (queue.length >= UP_NEXT_MAX) return setMessage({ error: true, text: bn.shelf.upNextFull });
    void save(b)({ upNext: (queue.at(-1)?.upNext ?? 0) + 1 });
  }

  const moveUp = (i: number) =>
    run(async () => {
      const a = queue[i];
      const b = queue[i - 1];
      if (!a || !b) return false;
      const first = await write(a.id, { upNext: b.upNext ?? i });
      const second = await write(b.id, { upNext: a.upNext ?? i + 1 });
      return first || second;
    });

  const remove = (b: BookWithId) =>
    void run(async () => {
      await (await getBookRepo()).delete(b.id);
      setItems((p) => p?.filter((x) => x.id !== b.id));
      return b.visibility === "public";
    });

  /** "" = ক্যাটাগরি সরানো; অন্য বিদ্যমান নাম দিলে দুটো মিলে যায় */
  const renameCategory = (name: string) =>
    run(async () => {
      await (await getBookRepo()).setCategory(categoryBooks.map((b) => b.id), name);
      setItems((p) => p?.map((b) => (b.category === activeCategory ? { ...b, category: name } : b)));
      setCategory(name);
      return categoryBooks.some((b) => b.visibility === "public");
    });

  const chooseCategory = (c: string) => {
    setCategory(c);
    setLimit(PAGE);
  };
  const catChip = (name: string, label: string) => (
    <button
      key={name}
      type="button"
      aria-pressed={activeCategory === name}
      onClick={() => chooseCategory(name)}
      className={`min-h-11 shrink-0 whitespace-nowrap rounded-full border px-4 text-sm ${activeCategory === name ? "border-btn-bg bg-btn-bg text-btn-tx" : "border-line bg-surface"}`}
    >
      {label}
    </button>
  );

  return (
    <>
      <section aria-label={bn.shelf.progressLabel} className="mb-4 rounded-3xl border border-line bg-[linear-gradient(135deg,color-mix(in_srgb,var(--accent)_18%,var(--surface)),var(--surface))] p-5 shadow-sm">
        <div className="flex items-end justify-between gap-3">
          <p className="min-w-0 text-sm">
            <span className="block truncate font-serif text-lg font-bold">{activeCategory || bn.shelf.progressLabel}</span>
            <span className="text-muted">{bn.shelf.progress(bnNum(counts.finished), bnNum(inCategory.length))}</span>
          </p>
          <p className="font-serif text-4xl font-bold leading-none text-accent-text">{bnNum(percent)}%</p>
        </div>
        <div role="progressbar" aria-label={bn.shelf.progressLabel} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="mt-3 h-2 overflow-hidden rounded-full bg-line">
          <div className="h-full rounded-full bg-btn-bg transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${percent}%` }} />
        </div>
        <p className="mt-3 text-sm text-muted">🏆 {bn.shelf.yearCount(bnNum(finishedInYear(all, year)), bnNum(year))}</p>
      </section>

      <StatusCards label={bn.shelf.filterLabel} value={status} options={options} onChange={(s) => { setStatus(s); setQuery(""); setLimit(PAGE); }} />

      <div className="mt-3 flex gap-2">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">{bn.shelf.searchLabel}</span>
          <input type="search" value={query} placeholder={bn.shelf.searchPlaceholder} onChange={(e) => { setQuery(e.target.value); setLimit(PAGE); }} className={field} />
        </label>
        <select aria-label={bn.shelf.sortLabel} value={sort} onChange={(e) => setSort(e.target.value as BookSort)} className="min-h-11 rounded-xl border border-line bg-surface px-2 text-sm">
          <option value="priority">{bn.shelf.sortPriority}</option>
          <option value="recent">{bn.shelf.sortRecent}</option>
          <option value="title">{bn.shelf.sortTitle}</option>
          <option value="author">{bn.shelf.sortAuthor}</option>
        </select>
      </div>

      {stats.length > 0 && (
        <div role="group" aria-label={bn.shelf.categoriesLabel} className="mt-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
          {catChip("", bn.shelf.allCategories)}
          {stats.map((c) => catChip(c.name, `${c.name} ${bnNum(c.finished)}/${bnNum(c.total)}`))}
        </div>
      )}

      {hasMarks && (
        <div className="mt-3">
          <Segmented
            label={bn.shelf.markFilterLabel}
            compact
            value={activeMark}
            options={[
              { value: "", label: bn.shelf.allCategories },
              { value: "3", label: "★★★" },
              { value: "2", label: "★★" },
              { value: "1", label: "★" },
              { value: "s", label: bn.shelf.summary },
            ]}
            onChange={(v) => { setMark(v); setLimit(PAGE); }}
          />
        </div>
      )}

      {activeCategory && <CategoryTools key={activeCategory} name={activeCategory} count={categoryBooks.length} busy={busy} onChange={renameCategory} />}

      <div className="mt-4">
        {form === "one" && (
          <BookForm
            status={status}
            category={activeCategory}
            today={today}
            known={known}
            books={all}
            onCancel={() => setForm("none")}
            onAdded={(b) => { setItems((p) => [b, ...(p ?? []).filter((x) => x.id !== b.id)]); setForm("none"); }}
          />
        )}
        {form === "bulk" && (
          <BulkAdd
            books={all}
            onCancel={() => setForm("none")}
            onAdded={(n, marked) => {
              setForm("none"); setStatus("wishlist"); setCategory(""); setMark(""); setVersion((v) => v + 1);
              setMessage({ error: false, text: [n > 0 && bn.shelf.bulkDone(bnNum(n)), marked > 0 && bn.shelf.bulkMarked(bnNum(marked))].filter(Boolean).join(" ") });
              if (marked > 0 && all.some((b) => b.visibility === "public")) void triggerSiteRebuild();
            }}
          />
        )}
        {form === "none" && items !== undefined && !failed && (
          <div className="space-y-2">
            <AddToggle label={bn.shelf.addTitle} onClick={() => setForm("one")} />
            <button type="button" onClick={() => setForm("bulk")} className={pill}>🗂️ {bn.shelf.bulkTitle}</button>
          </div>
        )}
      </div>

      {failed && <p role="alert" className="mt-4 text-accent-text">{bn.shelf.loadFailed}</p>}
      {message && <p role={message.error ? "alert" : "status"} className={`mt-4 ${message.error ? "text-accent-text" : "text-muted"}`}>{message.text}</p>}

      {status === "wishlist" && !searching && !activeCategory && !activeMark && queue.length > 0 && (
        <section aria-label={bn.shelf.upNextTitle} className="mt-4 rounded-2xl border border-btn-bg bg-surface p-3">
          <h2 className="mb-1 font-serif text-lg font-bold">⭐ {bn.shelf.upNextTitle}</h2>
          <ol>
            {queue.map((b, i) => (
              <li key={b.id} className="flex min-h-11 items-center gap-3 border-t border-line first:border-t-0">
                <span className="font-serif text-lg font-bold text-accent-text">{bnNum(i + 1)}</span>
                <span className="min-w-0 flex-1 truncate">{b.title}</span>
                {i > 0 && (
                  <button type="button" aria-label={bn.shelf.upNextUp(b.title)} disabled={busy} onClick={() => void moveUp(i)} className="size-11 shrink-0">↑</button>
                )}
                <button type="button" aria-label={`${bn.shelf.upNextRemove}: ${b.title}`} disabled={busy} onClick={() => toggleQueue(b)} className="size-11 shrink-0">✕</button>
              </li>
            ))}
          </ol>
        </section>
      )}

      {items !== undefined && sorted.length === 0 && !failed && <EmptyState icon="library" text={searching ? bn.shelf.noMatch : bn.shelf.empty} />}
      <ul className="mt-4 space-y-3">
        {sorted.slice(0, limit).map((b) => (
          <BookCard
            key={b.id}
            book={b}
            busy={busy}
            known={known}
            showStatus={searching}
            onTick={() => void tick(b)}
            onStatus={(s) => void save(b)(statusPatch(b, s))}
            onToggleQueue={() => toggleQueue(b)}
            onSave={save(b)}
            onDelete={() => remove(b)}
          />
        ))}
      </ul>
      {sorted.length > limit && (
        <button type="button" onClick={() => setLimit(limit + PAGE)} className={`mt-4 w-full ${pill}`}>
          {bn.shelf.showMore} ({bnNum(sorted.length - limit)})
        </button>
      )}

      {undo && (
        <div role="status" className="fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-2 shadow-lg">
          <span className="min-w-0 flex-1 truncate text-sm">{undo.text}</span>
          <button
            type="button"
            disabled={busy}
            onClick={() => { const u = undo; setUndo(null); void run(() => write(u.id, u.patch)); }}
            className="min-h-11 shrink-0 font-semibold text-accent-text"
          >
            {bn.shelf.undo}
          </button>
        </div>
      )}
    </>
  );
}
