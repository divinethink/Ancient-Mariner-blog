"use client";

import { useEffect, useState } from "react";
import type { BookPatch, BookWithId } from "@/data/bookRepo";
import { getBookRepo } from "@/data/bookRepo.wire";
import { prefs } from "@/data/localStore";
import { triggerSiteRebuild } from "@/data/rebuildClient";
import { getSiteSettingsRepo } from "@/data/siteSettingsRepo.wire";
import { bn } from "@/i18n/bn";
import { UP_NEXT_MAX, categoryStats, countByStatus, finishedInYear, matchesBook, sortBooks, sortFinished, upNextQueue, type BookSort } from "@/lib/books";
import { dayKey } from "@/lib/datetime";
import type { BookStatus } from "@/lib/enums";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/icons";
import { useBackClose } from "@/components/useBackClose";
import { AddToggle } from "@/components/ui/AddToggle";
import { Segmented } from "@/components/ui/Segmented";
import { DiarySheet } from "../diary/DiarySheet";
import { StatusCards, type StatusCardOption } from "@/components/ui/StatusCards";
import { useSiteTimezone } from "../SiteSettingsProvider";
import { BookCard } from "./BookCard";
import { BookForm } from "./BookForm";
import { BookTile } from "./BookTile";
import { BulkAdd } from "./BulkAdd";
import { CategoryTools } from "./CategoryTools";
import { FinishSheet } from "./FinishSheet";
import { SelectBooks } from "./SelectBooks";
import { ShelfProgress } from "./ShelfProgress";
import { STATUS_LABEL, bnNum, field, pill, primaryPill } from "./shared";
import { useCoverUrls } from "./useCoverUrls";

const PAGE = 30;
const VIEW_KEY = "am.shelf.view";
type View = "list" | "grid";
/** খোলা শিট: বইয়ের বিস্তারিত, বা রেটিং ও মন্তব্য (`undo` = এইমাত্র শেষ করা হলো) */
type Sheet = { kind: "detail"; id: string } | { kind: "review"; id: string; undo?: BookPatch };
/** "" = সব; "1"–"3" = তারকা; "s" = সামারি */
type Mark = "" | "1" | "2" | "3" | "s";
type Undo = { id: string; text: string; patch: BookPatch };

/** ক্যাটাগরি-না-দেওয়া বইয়ের ফিল্টার-চাবি; আসল কোনো নামের সাথে মেলে না, ডেটায় লেখা হয় না */
const NO_CATEGORY = "\u0000none";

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
  const [view, setView] = useState<View>("list");
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [goal, setGoal] = useState<number | undefined>();
  const [filterOpen, setFilterOpen] = useState(false);
  const [today] = useState(() => dayKey(Date.now(), tz));
  /** null = বাছাই-মোড বন্ধ */
  const [selected, setSelected] = useState<ReadonlySet<string> | null>(null);
  /** শেষ স্থানান্তর ফিরিয়ে নিতে: বইগুলোর আগের ক্যাটাগরি */
  const [movedBack, setMovedBack] = useState<{ text: string; from: ReadonlyMap<string, string> } | null>(null);
  const selecting = selected !== null;
  useBackClose(selecting, () => setSelected(null));

  useEffect(() => {
    if (!movedBack) return;
    const t = setTimeout(() => setMovedBack(null), 10000);
    return () => clearTimeout(t);
  }, [movedBack]);

  useEffect(() => {
    let dead = false;
    getBookRepo()
      .then((r) => r.list())
      .then((l) => {
        if (dead) return;
        setItems(l);
        setFailed(false);
        setView(prefs.get(VIEW_KEY) === "grid" ? "grid" : "list");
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
    getSiteSettingsRepo()
      .then((r) => r.get())
      .then((s) => !dead && setGoal(s.readingGoal ?? 0))
      .catch(() => {}); // লক্ষ্য না এলে শুধু ওই অংশটা লুকানো থাকে
    return () => {
      dead = true;
    };
  }, []);

  useEffect(() => {
    if (!undo) return;
    const t = setTimeout(() => setUndo(null), 7000);
    return () => clearTimeout(t);
  }, [undo]);

  const all = items ?? [];
  const stats = categoryStats(all);
  const known = stats.map((c) => c.name);
  const rest = all.filter((b) => !b.category);
  const activeCategory = known.includes(category) || (category === NO_CATEGORY && rest.length > 0) ? category : "";
  const noCategory = activeCategory === NO_CATEGORY;
  const categoryLabel = noCategory ? bn.shelf.doc.other : activeCategory;
  const categoryBooks = noCategory ? rest : activeCategory ? all.filter((b) => b.category === activeCategory) : all;
  const restRow = { id: NO_CATEGORY, name: bn.shelf.doc.other, total: rest.length, finished: countByStatus(rest).finished };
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
  const shown = sorted.slice(0, limit);
  const sheetBook = sheet ? all.find((b) => b.id === sheet.id) : undefined;
  const covers = useCoverUrls([...shown, ...(sheetBook ? [sheetBook] : [])].flatMap((b) => (b.coverMediaId ? [b.coverMediaId] : [])));
  const coverOf = (b: BookWithId) => (b.coverMediaId ? covers.get(b.coverMediaId) : undefined);
  const closeSheet = () => {
    setSheet(null);
    setMessage((m) => (m?.error ? null : m));
  };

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

  /** শেষ-করা: সেভ হলে রেটিং-শিট খোলে ('ফিরিয়ে নিন' সেখানেই) */
  async function finish(b: BookWithId) {
    const back: BookPatch = { status: b.status, endDay: b.endDay ?? null, upNext: b.upNext ?? null };
    if (!(await save(b)(statusPatch(b, "finished")))) return;
    setUndo(null);
    setSheet({ kind: "review", id: b.id, undo: back });
  }

  const changeStatus = (b: BookWithId, s: BookStatus) => (s === "finished" ? void finish(b) : void save(b)(statusPatch(b, s)));

  /** আগে পড়া বই: 'শেষ', কিন্তু কোনো তারিখ নয় (বছরের হিসাবে ধরে না) */
  async function readBefore(b: BookWithId) {
    const back: BookPatch = { status: b.status, endDay: b.endDay ?? null, upNext: b.upNext ?? null };
    if (!(await save(b)({ status: "finished", endDay: null, upNext: null }))) return;
    setSheet(null);
    setUndo({ id: b.id, text: bn.shelf.markedReadBefore(b.title), patch: back });
  }

  async function tick(b: BookWithId) {
    if (b.status !== "finished") return finish(b);
    const ok = await save(b)({ status: "wishlist", endDay: null });
    if (ok) setUndo({ id: b.id, text: bn.shelf.unticked(b.title), patch: { status: b.status, endDay: b.endDay ?? null, upNext: b.upNext ?? null } });
  }

  /** রেটিং/মন্তব্য পাবলিক পাতায় দেখায় না, তাই সাইট হালনাগাদ লাগে না */
  const saveReview = (b: BookWithId) => (patch: BookPatch) =>
    run(async () => {
      await write(b.id, patch);
      return false;
    });

  const saveGoal = (n: number) =>
    run(async () => {
      await (await getSiteSettingsRepo()).setReadingGoal(n);
      setGoal(n);
      return false;
    });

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

  /** বই-প্রতি নতুন ক্যাটাগরি বসানো; একই নামের বই এক batch-এ। পাবলিক বই থাকলে true */
  async function applyCategories(to: ReadonlyMap<string, string>): Promise<boolean> {
    const groups = new Map<string, string[]>();
    for (const [id, name] of to) groups.set(name, [...(groups.get(name) ?? []), id]);
    const repo = await getBookRepo();
    for (const [name, ids] of groups) {
      await repo.setCategory(ids, name);
      setItems((p) => p?.map((b) => (ids.includes(b.id) ? { ...b, category: name } : b)));
    }
    return all.some((b) => to.has(b.id) && b.visibility === "public");
  }

  async function moveSelected(name: string) {
    const moving = all.filter((b) => selected?.has(b.id) && (b.category ?? "") !== name);
    if (moving.length === 0) return setSelected(null);
    const from = new Map(moving.map((b) => [b.id, b.category ?? ""]));
    setMovedBack(null);
    if (!(await run(() => applyCategories(new Map(moving.map((b) => [b.id, name])))))) return; // ব্যর্থ হলে বাছাই থাকে
    setSelected(null);
    setMovedBack({ text: bn.shelf.moved(bnNum(moving.length), name || bn.shelf.categoryNone), from });
  }

  const chooseCategory = (c: string) => {
    setCategory(c);
    setLimit(PAGE);
  };
  const catRow = (name: string, label: string, count: string) => {
    const on = activeCategory === name;
    return (
      <li key={name}>
        <button type="button" aria-pressed={on} onClick={() => chooseCategory(name)} className={`flex min-h-11 w-full items-center gap-2 px-3 py-1.5 text-left text-sm ${on ? "bg-btn-bg font-semibold text-btn-tx" : ""}`}>
          <span className="flex w-4 shrink-0 justify-center">{on && <Icon name="check" size={16} strokeWidth={3} />}</span>
          <span className="min-w-0 flex-1 break-words">{label}</span>
          <span className={`shrink-0 text-xs ${on ? "" : "text-muted"}`}>{count}</span>
        </button>
      </li>
    );
  };

  const markName = (m: Mark) => (m === "s" ? bn.shelf.summary : "★".repeat(Number(m)));
  const chosen = [
    ...(activeCategory ? [{ label: categoryLabel, clear: () => chooseCategory("") }] : []),
    ...(activeMark ? [{ label: markName(activeMark), clear: () => setMark("") }] : []),
  ];
  const addTabs = (
    <Segmented
      label={bn.shelf.addMode}
      value={form === "bulk" ? "bulk" : "one"}
      options={[{ value: "one", label: bn.shelf.addOne }, { value: "bulk", label: bn.shelf.addMany }]}
      onChange={setForm}
    />
  );

  const card = (b: BookWithId, inSheet = false) => (
    <BookCard
      key={b.id}
      book={b}
      src={coverOf(b)}
      inSheet={inSheet}
      busy={busy}
      known={known}
      showStatus={searching || inSheet}
      onTick={() => void tick(b)}
      onStatus={(s) => changeStatus(b, s)}
      onReadBefore={() => void readBefore(b)}
      onToggleQueue={() => toggleQueue(b)}
      onSave={save(b)}
      onDelete={() => remove(b)}
      onReview={() => setSheet({ kind: "review", id: b.id })}
    />
  );

  return (
    <>
      {!selecting && (
        <>
      <ShelfProgress
        title={categoryLabel || bn.shelf.progressLabel}
        total={inCategory.length}
        finished={counts.finished}
        year={year}
        yearFinished={finishedInYear(all, year)}
        goal={goal}
        onGoal={saveGoal}
        categories={rest.length > 0 ? [...stats, restRow] : stats}
        onCategory={chooseCategory}
      />

      <StatusCards label={bn.shelf.filterLabel} value={status} options={options} onChange={(s) => { setStatus(s); setQuery(""); setLimit(PAGE); }} />
        </>
      )}

      <div className="mt-3 flex gap-2">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">{bn.shelf.searchLabel}</span>
          <input type="search" value={query} placeholder={bn.shelf.searchPlaceholder} onChange={(e) => { setQuery(e.target.value); setLimit(PAGE); }} className={field} />
        </label>
        <button type="button" aria-haspopup="dialog" onClick={() => setFilterOpen(true)} className={`flex min-h-11 shrink-0 items-center gap-2 rounded-xl border px-3 text-sm font-medium ${chosen.length > 0 ? "border-btn-bg bg-btn-bg text-btn-tx" : "border-line bg-surface"}`}>
          <Icon name="filter" size={18} />
          {bn.shelf.filter}
          {chosen.length > 0 && <span>{bnNum(chosen.length)}</span>}
        </button>
      </div>

      {chosen.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {chosen.map((c) => (
            <button key={c.label} type="button" aria-label={bn.shelf.filterRemove(c.label)} onClick={c.clear} className="flex min-h-11 items-center gap-2 rounded-full border border-btn-bg bg-surface px-4 text-sm">
              {c.label}
              <Icon name="close" size={14} />
            </button>
          ))}
        </div>
      )}

      {!selecting && activeCategory && !noCategory && <CategoryTools key={activeCategory} name={activeCategory} count={categoryBooks.length} busy={busy} onChange={renameCategory} />}

      {!selecting && items !== undefined && !failed && (
        <div className="mt-3 flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <AddToggle label={bn.shelf.addBook} onClick={() => setForm("one")} />
          </div>
          {all.length > 0 && (
            <button type="button" onClick={() => { setSelected(new Set()); setUndo(null); setMovedBack(null); }} className="min-h-11 shrink-0 rounded-full border border-line bg-surface px-4 text-sm font-medium">
              <span aria-hidden>☑ </span>
              {bn.shelf.selectShort}
            </button>
          )}
          <div role="group" aria-label={bn.shelf.viewLabel} className="inline-flex shrink-0 rounded-full border border-line bg-surface p-1">
            {(["list", "grid"] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={view === v}
                aria-label={v === "list" ? bn.shelf.viewList : bn.shelf.viewGrid}
                onClick={() => { setView(v); prefs.set(VIEW_KEY, v); }}
                className={`size-11 rounded-full text-base ${view === v ? "bg-btn-bg text-btn-tx" : "text-muted"}`}
              >
                <span aria-hidden>{v === "list" ? "☰" : "▦"}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      {form === "one" && (
        <BookForm
          tabs={addTabs}
          status={status}
          category={noCategory ? "" : activeCategory}
          today={today}
          known={known}
          books={all}
          onCancel={() => setForm("none")}
          onAdded={(b) => {
            setItems((p) => [b, ...(p ?? []).filter((x) => x.id !== b.id)]);
            setForm("none");
            setMessage({ error: false, text: bn.shelf.added(b.title, STATUS_LABEL[b.status]) });
          }}
        />
      )}
      {form === "bulk" && (
        <BulkAdd
          tabs={addTabs}
          books={all}
          onCancel={() => setForm("none")}
          onAdded={(n, marked, moved) => {
            setForm("none"); setCategory(""); setMark(""); setVersion((v) => v + 1);
            setMessage({ error: false, text: [n > 0 && bn.shelf.bulkDone(bnNum(n)), moved > 0 && bn.shelf.bulkMoved(bnNum(moved)), marked > 0 && bn.shelf.bulkMarked(bnNum(marked))].filter(Boolean).join(" ") });
            if ((marked > 0 || moved > 0) && all.some((b) => b.visibility === "public")) void triggerSiteRebuild();
          }}
        />
      )}

      {failed && <p role="alert" className="mt-4 text-accent-text">{bn.shelf.loadFailed}</p>}
      {message && <p role={message.error ? "alert" : "status"} className={`mt-4 ${message.error ? "text-accent-text" : "text-muted"}`}>{message.text}</p>}

      {selected && (
        <SelectBooks
          books={sortBooks(searching ? matched : inCategory, sort)}
          selected={selected}
          known={known}
          busy={busy}
          onSelect={setSelected}
          onMove={(name) => void moveSelected(name)}
          onExit={() => setSelected(null)}
        />
      )}

      {!selecting && (
        <>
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
      {view === "grid" ? (
        <ul className="mt-4 grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-4">
          {shown.map((b) => (
            <BookTile key={b.id} book={b} src={coverOf(b)} busy={busy} showStatus={searching} onTick={() => void tick(b)} onOpen={() => setSheet({ kind: "detail", id: b.id })} />
          ))}
        </ul>
      ) : (
        <ul className="mt-4 space-y-3">{shown.map((b) => card(b))}</ul>
      )}
      {sorted.length > limit && (
        <button type="button" onClick={() => setLimit(limit + PAGE)} className={`mt-4 w-full ${pill}`}>
          {bn.shelf.showMore} ({bnNum(sorted.length - limit)})
        </button>
      )}

        </>
      )}

      {sheet?.kind === "detail" && sheetBook && (
        <DiarySheet title={bn.shelf.detailTitle} closeLabel={bn.shelf.close} onClose={closeSheet} busy={busy}>
          {message && <p role={message.error ? "alert" : "status"} className={`text-sm ${message.error ? "text-accent-text" : "text-muted"}`}>{message.text}</p>}
          <ul className="pb-[max(1rem,env(safe-area-inset-bottom))]">{card(sheetBook, true)}</ul>
        </DiarySheet>
      )}

      {filterOpen && (
        <DiarySheet
          title={bn.shelf.filter}
          closeLabel={bn.shelf.close}
          onClose={() => setFilterOpen(false)}
          footer={
            <div className="flex gap-2">
              <button type="button" onClick={() => setFilterOpen(false)} className={`${primaryPill} flex-1`}>{bn.shelf.filterDone}</button>
              {chosen.length > 0 && (
                <button type="button" onClick={() => { chooseCategory(""); setMark(""); }} className={pill}>{bn.shelf.filterClear}</button>
              )}
            </div>
          }
        >
          {hasMarks && (
            <div className="space-y-2">
              <p className="text-sm font-semibold">{bn.shelf.markFilterLabel}</p>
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
          <label className="flex items-center gap-3 text-sm font-semibold">
            <span className="shrink-0">{bn.shelf.sortLabel}</span>
            <select value={sort} onChange={(e) => setSort(e.target.value as BookSort)} className={`${field} min-w-0 flex-1 py-2 font-normal`}>
              <option value="priority">{bn.shelf.sortPriority}</option>
              <option value="recent">{bn.shelf.sortRecent}</option>
              <option value="title">{bn.shelf.sortTitle}</option>
              <option value="author">{bn.shelf.sortAuthor}</option>
            </select>
          </label>
          {stats.length > 0 && (
            <div className="space-y-2 pb-2">
              <p className="text-sm font-semibold">{bn.shelf.categoriesLabel}</p>
              <ul aria-label={bn.shelf.categoriesLabel} className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
                {catRow("", bn.shelf.allCategories, bnNum(all.length))}
                {stats.map((c) => catRow(c.name, c.name, `${bnNum(c.finished)}/${bnNum(c.total)}`))}
                {rest.length > 0 && catRow(NO_CATEGORY, restRow.name, `${bnNum(restRow.finished)}/${bnNum(restRow.total)}`)}
              </ul>
            </div>
          )}
        </DiarySheet>
      )}

      {sheet?.kind === "review" && sheetBook && (
        <FinishSheet
          key={sheetBook.id}
          book={sheetBook}
          src={coverOf(sheetBook)}
          busy={busy}
          error={message?.error ? message.text : null}
          onSave={saveReview(sheetBook)}
          onUndo={sheet.undo ? () => { const patch = sheet.undo!; void run(() => write(sheetBook.id, patch)).then((ok) => ok && closeSheet()); } : undefined}
          onClose={closeSheet}
        />
      )}

      {movedBack && !selecting && (
        <div role="status" className="fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-2 shadow-lg">
          <span className="min-w-0 flex-1 text-sm">{movedBack.text}</span>
          <button type="button" disabled={busy} onClick={() => { const m = movedBack; setMovedBack(null); void run(() => applyCategories(m.from)); }} className="min-h-11 shrink-0 font-semibold text-accent-text">
            {bn.shelf.undo}
          </button>
        </div>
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
