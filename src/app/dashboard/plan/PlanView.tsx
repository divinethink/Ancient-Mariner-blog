"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AddToggle } from "@/components/ui/AddToggle";
import { EmptyState } from "@/components/ui/EmptyState";
import type { BookPatch, BookWithId } from "@/data/bookRepo";
import { getBookRepo } from "@/data/bookRepo.wire";
import { prefs } from "@/data/localStore";
import type { Plan, PlanItemPatch, PlanItemWithId } from "@/data/planRepo";
import { getPlanRepo } from "@/data/planRepo.wire";
import { syncPublicTravel } from "@/data/publicSync";
import { triggerSiteRebuild } from "@/data/rebuildClient";
import type { TripPatch, TripWithId } from "@/data/tripRepo";
import { getTripRepo } from "@/data/tripRepo.wire";
import { loadLegacyGoal, saveYearGoal } from "@/data/yearGoal";
import { bn } from "@/i18n/bn";
import { bookBackPatch, bookStatusPatch, finishedInYear } from "@/lib/books";
import { dayKey } from "@/lib/datetime";
import { PLAN_STATUS, PlanStatus } from "@/lib/enums";
import { newId } from "@/lib/id";
import {
  PLAN_CUSTOM_MAX,
  PLAN_SECTION_NAME_MAX,
  PLAN_YEAR_MAX,
  PLAN_YEAR_MIN,
  canStar,
  quarterOf,
  resolveItem,
  targetFraction,
  yearTarget,
  type Quarter,
} from "@/lib/plan";
import { beenInYear } from "@/lib/trips";
import { ConfirmButton } from "../ConfirmButton";
import { useSiteTimezone } from "../SiteSettingsProvider";
import { FinishSheet } from "../shelf/FinishSheet";
import { BeenSheet } from "./BeenSheet";
import { CarrySheet } from "./CarrySheet";
import { ItemSheet } from "./ItemSheet";
import { STATUS_LABEL, chip, field, fractionOf, num, primary, sectionList, tally, type Row } from "./shared";
import { YearTarget } from "./YearTarget";

type Data = {
  year: number;
  plan: Plan | null;
  items: PlanItemWithId[];
  books: BookWithId[];
  trips: TripWithId[];
  legacy: { book: number | undefined; trip: number | undefined };
};
/** টিক তুললে ফেরানোর জন্য আগের মান (এই ডিভাইসে) */
const backKey = (id: string) => `am.plan.back.${id}`;
function readBack<T>(id: string): T | null {
  try {
    return JSON.parse(prefs.get(backKey(id)) ?? "null") as T | null;
  } catch {
    return null;
  }
}
type TripBack = { status: TripWithId["status"]; districts: string[] };

/** পরিকল্পনা পাতা — শুধু owner */
export function PlanView({ title, initialYear }: { title: string; initialYear?: number | undefined }) {
  const t = bn.plan;
  const tz = useSiteTimezone();
  const [today] = useState(() => dayKey(Date.now(), tz));
  const [year, setYear] = useState(() => initialYear ?? Number(today.slice(0, 4)));
  /** null = মোট (পুরো বছর) */
  const [quarter, setQuarter] = useState<Quarter | null>(null);
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);
  const [section, setSection] = useState("book");
  const [sheet, setSheet] = useState<{ item?: PlanItemWithId } | null>(null);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [naming, setNaming] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [finished, setFinished] = useState<{ id: string; back: BookPatch } | null>(null);
  const [beenFor, setBeenFor] = useState<string | null>(null);
  const [carrying, setCarrying] = useState(false);

  useEffect(() => {
    let dead = false;
    Promise.all([
      getPlanRepo().then((r) => Promise.all([r.getPlan(year), r.listItems(year)])),
      getBookRepo().then((r) => r.list()),
      getTripRepo().then((r) => r.list()),
      loadLegacyGoal(year, "book"),
      loadLegacyGoal(year, "trip"),
    ])
      .then(([[plan, items], books, trips, book, trip]) => {
        if (dead) return;
        setData({ year, plan, items, books, trips, legacy: { book, trip } });
        setFailed(false);
      })
      .catch(() => !dead && setFailed(true));
    return () => {
      dead = true;
    };
  }, [year, version]);

  const thisYear = Number(today.slice(0, 4));
  const ready = data?.year === year ? data : null;
  const books = ready?.books ?? [];
  const trips = ready?.trips ?? [];
  const items: Row[] = (ready?.items ?? []).map((i) => resolveItem(i, books, trips));
  const custom = ready?.plan?.customSections ?? [];
  const sections = sectionList(custom, items);
  const current = sections.find((s) => s.id === section) ?? sections[0];
  const inSection = items.filter((i) => i.section === current.id);
  const shown = inSection.filter((i) => quarter === null || i.quarter === quarter);
  const targets = {
    book: yearTarget(year, ready?.plan?.bookTarget, ready?.legacy.book),
    travel: yearTarget(year, ready?.plan?.tripTarget, ready?.legacy.trip),
  };
  const targetDone = { book: finishedInYear(books, year), travel: beenInYear(trips, year) };
  /** বছরের সংখ্যা-লক্ষ্য থাকলে সেটিও একটি লক্ষ্য */
  const targetsIn = (id?: string) =>
    (["book", "travel"] as const).filter((k) => id === undefined || id === k).map((k) => targetFraction(targetDone[k], targets[k]));
  const yearTally = tally(items, targetsIn());
  const quarterTally = quarter === null ? null : tally(items.filter((i) => i.quarter === quarter));
  /** কার্ডে বাছাই অনুযায়ী হিসাব */
  const shownTally = quarterTally ?? yearTally;
  /** "মোট" বাছা থাকলে পর্যালোচনার বোতাম চলতি (পুরনো বছরে ৪র্থ) ত্রৈমাসিকের */
  const reviewQuarter: Quarter = quarter ?? (year === thisYear ? quarterOf(today) : 4);
  const starred = items.filter((i) => i.starred && i.status !== "dropped");

  const unfinished = items.filter((i) => !i.missing && i.status !== "done" && i.status !== "dropped");

  const reload = () => setVersion((v) => v + 1);
  const goYear = (y: number) => {
    setYear(y);
    setQuarter(null);
    setSection("book");
    setMenuFor(null);
    setNaming(null);
    setCarrying(false);
    setError("");
    setNote("");
    setFailed(false);
  };

  /** একসাথে একটি কাজ; শেষে তালিকা নতুন করে আনা */
  async function act(fn: () => Promise<unknown>, failText: string = t.saveFailed) {
    if (busy) return;
    setBusy(true);
    setError("");
    setNote("");
    try {
      await fn();
    } catch {
      setError(failText);
    }
    reload();
    setBusy(false);
  }
  const update = (id: string, patch: PlanItemPatch) => act(async () => (await getPlanRepo()).updateItem(id, patch));

  /** পাবলিক সাইটে প্রভাব পড়লে হালনাগাদ */
  const report = (ok: boolean) => setNote(ok ? bn.shelf.siteNote : bn.build.triggerFailed);
  async function writeBook(id: string, patch: BookPatch) {
    const before = books.find((b) => b.id === id);
    const next = await (await getBookRepo()).update(id, patch);
    if (before?.visibility === "public" || next.visibility === "public") report(await triggerSiteRebuild());
  }
  async function writeTrip(id: string, patch: TripPatch) {
    const repo = await getTripRepo();
    await repo.update(id, patch);
    const result = await syncPublicTravel(await repo.list());
    if (result !== "same") report(result === "ok");
  }

  function finishBook(book: BookWithId) {
    const back = bookBackPatch(book);
    void act(async () => {
      prefs.set(backKey(book.id), JSON.stringify(back));
      await writeBook(book.id, bookStatusPatch(book, "finished", today));
      setFinished({ id: book.id, back });
    });
  }
  const unfinishBook = (book: BookWithId) =>
    void act(() => writeBook(book.id, readBack<BookPatch>(book.id) ?? { status: "wishlist", endDay: null }));

  function markBeen(trip: TripWithId, day: string, districts: string[]) {
    void act(async () => {
      const back: TripBack = { status: trip.status, districts: trip.districts };
      prefs.set(backKey(trip.id), JSON.stringify(back));
      await writeTrip(trip.id, { status: "been", day, districts });
      setBeenFor(null);
    });
  }
  const unmarkBeen = (trip: TripWithId) =>
    void act(() => {
      const back = readBack<TripBack>(trip.id);
      return writeTrip(trip.id, back && back.status !== "been" ? back : { status: "wish" });
    });

  function setStatus(item: PlanItemWithId, status: PlanStatus) {
    setMenuFor(null);
    // বাদ থেকে ফেরানোর সময় ৩টি ★ ভরা থাকলে এটির ★ উঠে যায়
    const dropStar = item.starred && status !== "dropped" && !canStar(items.filter((i) => i.id !== item.id));
    void update(item.id, { status, ...(dropStar ? { starred: false } : {}) });
  }

  function toggleStar(item: PlanItemWithId) {
    if (!item.starred && !canStar(items)) return setError(t.starFull);
    void update(item.id, { starred: !item.starred });
  }

  function addSection() {
    const name = (naming ?? "").trim();
    if (name === "") return;
    const id = newId();
    void act(async () => {
      await (await getPlanRepo()).setCustomSections(year, [...custom, { id, name }]);
      setSection(id);
      setNaming(null);
    });
  }

  function tickBox(i: Row, name: string) {
    const book = books.find((b) => b.id === i.bookId);
    const trip = trips.find((x) => x.id === i.tripId);
    const checked = i.status === "done";
    return (
      <label className="flex size-11 shrink-0 items-center justify-center">
        <input
          type="checkbox"
          aria-label={t.tick(name)}
          checked={checked}
          disabled={busy || i.missing}
          onChange={() => {
            if (book) return checked ? unfinishBook(book) : finishBook(book);
            if (trip) return checked ? setMenuFor(`untick:${i.id}`) : setBeenFor(trip.id);
            setStatus(i, checked ? ((i.doneCount ?? 0) > 0 ? "doing" : "pending") : "done");
          }}
          className="size-6 accent-[var(--btn-bg)]"
        />
      </label>
    );
  }

  function row(i: Row) {
    const done = fractionOf(i) === 1;
    const open = menuFor === i.id;
    const name = i.missing ? t.removed : i.title || t.linked;
    const linked = Boolean(i.bookId || i.tripId);
    const trip = trips.find((x) => x.id === i.tripId);
    const meta = [
      i.missing ? "" : i.bookId ? t.fromSource.book : i.tripId ? t.fromSource.travel : "",
      i.missing ? "" : STATUS_LABEL[i.status],
      i.quarter ? t.quarterShort[i.quarter - 1] : "",
      i.targetCount ? `${num(i.doneCount ?? 0)} / ${num(i.targetCount)}` : "",
    ].filter(Boolean);
    return (
      <li key={i.id} className="p-3">
        <div className="flex items-start gap-2">
          {tickBox(i, name)}
          <div className="min-w-0 flex-1 pt-2">
            <p className={`break-words font-semibold ${done ? "line-through" : ""}`}>{name}</p>
            <p className="text-sm text-muted">{meta.join(" · ")}</p>
            {i.note && <p className="mt-1 whitespace-pre-wrap break-words text-sm text-muted">{i.note}</p>}
          </div>
          <button
            type="button"
            aria-label={t.more}
            aria-expanded={open}
            onClick={() => setMenuFor(open ? null : i.id)}
            className="size-11 shrink-0 rounded-full border border-line text-xl text-muted"
          >
            ⋯
          </button>
        </div>
        {open && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {!i.missing && !(linked && i.status === "done") && (
            <select
              aria-label={t.statusLabel}
              value={linked && i.status !== "paused" && i.status !== "dropped" ? "pending" : i.status}
              disabled={busy}
              onChange={(e) => setStatus(i, PlanStatus.parse(e.target.value))}
              className={`${chip} bg-surface`}
            >
              {(linked ? (["pending", "paused", "dropped"] as const) : PLAN_STATUS).map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </select>
            )}
            {!i.missing && (
              <>
            <button type="button" aria-pressed={i.starred} disabled={busy} onClick={() => toggleStar(i)} className={chip}>
              {i.starred ? t.unstar : t.star}
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuFor(null);
                setSheet({ item: i });
              }}
              className={chip}
            >
              {t.editBtn}
            </button>
              </>
            )}
            <ConfirmButton
              label={t.remove}
              question={t.removeQ}
              disabled={busy}
              onConfirm={() => void act(async () => (await getPlanRepo()).deleteItem(i.id), t.removeFailed)}
              className={chip}
            />
          </div>
        )}
        {trip && menuFor === `untick:${i.id}` && (
          <div role="alertdialog" aria-label={t.untripQ} className="mt-2 flex flex-wrap items-center gap-2">
            <span className="text-sm">{t.untripQ}</span>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setMenuFor(null);
                unmarkBeen(trip);
              }}
              className={`${chip} bg-btn-bg text-btn-tx`}
            >
              {t.untripYes}
            </button>
            <button type="button" onClick={() => setMenuFor(null)} className={chip}>
              {bn.ideas.cancel}
            </button>
          </div>
        )}
      </li>
    );
  }

  const yearButton = "size-11 rounded-full text-xl text-accent-text disabled:opacity-40";

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-2">
        <h1 className="min-w-0 font-serif text-2xl font-bold">{title}</h1>
        <div className="flex shrink-0 items-center rounded-full border border-line bg-surface">
          <button type="button" aria-label={t.prevYear} disabled={year <= PLAN_YEAR_MIN} onClick={() => goYear(year - 1)} className={yearButton}>
            ‹
          </button>
          <span className="px-1 font-semibold">{num(year)}</span>
          <button type="button" aria-label={t.nextYear} disabled={year >= PLAN_YEAR_MAX} onClick={() => goYear(year + 1)} className={yearButton}>
            ›
          </button>
        </div>
      </div>

      {failed && (
        <div role="alert" className="mb-4 rounded-2xl border border-line p-4">
          <p>{t.loadFailed}</p>
          <button type="button" onClick={reload} className={`${chip} mt-2`}>
            {bn.ideas.retry}
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="mb-3 text-sm text-accent-text">
          {error}
        </p>
      )}

      {note && (
        <p role="status" className="mb-3 text-sm text-muted">
          {note}
        </p>
      )}

      {!ready ? (
        !failed && <p role="status" className="text-muted">{t.loading}</p>
      ) : (
        <>
          <section className="rounded-3xl border border-line bg-surface p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-serif text-lg font-bold">{quarter === null ? t.progress : t.quarterProgress(t.quarterShort[quarter - 1])}</h2>
                <p className="text-sm text-muted">{shownTally.total ? t.doneOf(num(shownTally.total), num(shownTally.done)) : t.noGoals}</p>
              </div>
              {shownTally.percent !== null && <p className="font-serif text-3xl font-bold text-accent-text">{num(shownTally.percent)}%</p>}
            </div>
            {shownTally.percent !== null && (
              <span aria-hidden className="mt-3 block h-2 overflow-hidden rounded-full bg-line">
                <span className="block h-full rounded-full bg-btn-bg" style={{ width: `${shownTally.percent}%` }} />
              </span>
            )}
            <div role="group" aria-label={t.fieldQuarter} className="mt-4 grid grid-cols-5 gap-2">
              {([null, 1, 2, 3, 4] as const).map((q) => (
                <button
                  key={q ?? "all"}
                  type="button"
                  aria-pressed={quarter === q}
                  onClick={() => setQuarter(q)}
                  className={`min-h-11 rounded-2xl border border-line text-sm ${quarter === q ? "bg-btn-bg font-semibold text-btn-tx" : "text-muted"}`}
                >
                  {q === null ? t.totalTab : t.quarterShort[q - 1]}
                </button>
              ))}
            </div>
            <p className="mt-2 text-center text-xs text-muted">{quarter === null ? t.allQuarters : t.quarterMonths[quarter - 1]}</p>
          </section>

          {(year < thisYear || (year === thisYear && reviewQuarter <= quarterOf(today))) && (
            <Link href={`/dashboard/plan/review?year=${year}&q=${reviewQuarter}`} className={`${chip} mt-3 flex w-full items-center justify-center text-accent-text`}>
              {t.review.open(t.quarterShort[reviewQuarter - 1])}
            </Link>
          )}

          {items.length === 0 && yearTally.total === 0 && (
            <div className="mt-4 space-y-3">
              <EmptyState icon="check" text={t.empty} />
              <button type="button" onClick={() => setSheet({})} className={primary}>
                {t.addFirst}
              </button>
            </div>
          )}

          {starred.length > 0 && (
            <>
              <h2 className="mb-2 mt-6 font-serif text-xl font-bold">{t.topThree}</h2>
              <ol className="divide-y divide-line rounded-2xl border border-line bg-surface">
                {starred.map((i, index) => (
                  <li key={i.id} className="flex gap-3 p-4">
                    <span aria-hidden className="font-serif text-2xl font-bold text-accent-text">
                      {num(index + 1)}
                    </span>
                    <div className="min-w-0">
                      <p className={`break-words font-semibold ${fractionOf(i) === 1 ? "line-through" : ""}`}>{i.missing ? t.removed : i.title || t.linked}</p>
                      {i.why && <p className="break-words text-sm text-muted">{t.why(i.why)}</p>}
                      {i.nextStep && <p className="break-words text-sm text-accent-text">{t.next(i.nextStep)}</p>}
                    </div>
                  </li>
                ))}
              </ol>
            </>
          )}

          <div className="mb-2 mt-6 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif text-xl font-bold">{t.sectionsTitle}</h2>
            <button type="button" onClick={() => setSheet({})} className="ml-auto min-h-11 rounded-full bg-btn-bg px-4 text-sm font-semibold text-btn-tx">
              {t.add}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {sections.map((s) => {
              const c = tally(items.filter((i) => i.section === s.id), targetsIn(s.id));
              const on = s.id === current.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    setSection(s.id);
                    setMenuFor(null);
                  }}
                  className={`min-h-16 rounded-2xl border bg-surface p-3 text-left ${on ? "border-2 border-btn-bg" : "border-line"}`}
                >
                  <span className="block break-words font-serif font-bold">{s.name}</span>
                  <span className="text-sm text-muted">{c.total === 0 ? t.sectionNone : t.sectionCount(num(c.done), num(c.total))}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-3">
            {naming !== null ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  addSection();
                }}
                className="space-y-2"
              >
                <input
                  autoFocus
                  aria-label={t.sectionName}
                  placeholder={t.sectionName}
                  value={naming}
                  maxLength={PLAN_SECTION_NAME_MAX}
                  onChange={(e) => setNaming(e.target.value)}
                  className={field}
                />
                <div className="flex gap-2">
                  <button type="submit" disabled={busy || naming.trim() === ""} className={`${chip} bg-btn-bg text-btn-tx disabled:opacity-60`}>
                    {t.save}
                  </button>
                  <button type="button" onClick={() => setNaming(null)} className={chip}>
                    {bn.ideas.cancel}
                  </button>
                </div>
              </form>
            ) : custom.length < PLAN_CUSTOM_MAX ? (
              <AddToggle label={t.ownSection} onClick={() => setNaming("")} />
            ) : null}
          </div>

          <div className="mb-2 mt-6 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif text-xl font-bold">{current.name}</h2>
            {current.custom &&
              (inSection.length === 0 ? (
                <ConfirmButton
                  label={t.removeSection}
                  question={t.removeSectionQ}
                  disabled={busy}
                  onConfirm={() =>
                    void act(async () => {
                      const repo = await getPlanRepo();
                      // অন্য ট্যাবে লক্ষ্য যোগ হয়ে থাকতে পারে
                      if ((await repo.listItems(year)).some((i) => i.section === current.id)) return;
                      await repo.setCustomSections(year, custom.filter((c) => c.id !== current.id));
                    }, t.removeFailed)
                  }
                  className={chip}
                />
              ) : (
                <span className="text-xs text-muted">{t.sectionHasGoals}</span>
              ))}
          </div>
          {(current.id === "book" || current.id === "travel") && (
            <YearTarget
              key={`${year}-${current.id}`}
              kind={current.id}
              done={targetDone[current.id]}
              target={targets[current.id]}
              busy={busy}
              onSave={(n) => {
                const kind = current.id === "book" ? "book" : "trip";
                void act(() => saveYearGoal(year, kind, n));
              }}
            />
          )}
          {shown.length > 0 ? (
            <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">{shown.map(row)}</ul>
          ) : (
            <EmptyState icon="check" text={inSection.length > 0 ? t.emptyQuarter : t.emptySection} />
          )}

          {/* চলতি বছরে অক্টোবর থেকে, পুরনো বছরে সব সময় */}
          {year < PLAN_YEAR_MAX && unfinished.length > 0 && (year < thisYear || (year === thisYear && quarterOf(today) === 4)) && (
            <button type="button" onClick={() => setCarrying(true)} className={`${chip} mt-3 w-full text-accent-text`}>
              {t.carry.open(num(year + 1))}
            </button>
          )}
          {year <= thisYear && (
            <Link href={`/dashboard/year?year=${year}`} className="mt-2 flex min-h-11 items-center justify-center text-sm text-accent-text underline">
              {bn.year.title}
            </Link>
          )}
        </>
      )}

      {finished && books.some((b) => b.id === finished.id) && (
        <FinishSheet
          key={finished.id}
          book={books.find((b) => b.id === finished.id)!}
          busy={busy}
          error={error || null}
          onSave={async (patch) => {
            try {
              await (await getBookRepo()).update(finished.id, patch);
              reload();
              return true;
            } catch {
              setError(t.saveFailed);
              return false;
            }
          }}
          onUndo={() => {
            const { id, back } = finished;
            setFinished(null);
            void act(() => writeBook(id, back));
          }}
          onClose={() => setFinished(null)}
        />
      )}
      {beenFor && trips.some((x) => x.id === beenFor) && (
        <BeenSheet
          trip={trips.find((x) => x.id === beenFor)!}
          today={today}
          busy={busy}
          error={error}
          onSave={(day, districts) => markBeen(trips.find((x) => x.id === beenFor)!, day, districts)}
          onClose={() => setBeenFor(null)}
        />
      )}

      {carrying && ready && (
        <CarrySheet
          year={year}
          items={unfinished}
          custom={custom}
          onClose={() => {
            setCarrying(false);
            reload();
          }}
          onDone={() => {
            setCarrying(false);
            setNote(t.carry.saved(num(year + 1)));
            reload();
          }}
        />
      )}

      {sheet && ready && (
        <ItemSheet
          year={year}
          item={sheet.item}
          sections={sections}
          defaultSection={current.id}
          defaultQuarter={quarter}
          books={books}
          trips={trips}
          taken={new Set(items.flatMap((i) => [i.bookId, i.tripId].filter((x): x is string => x !== undefined)))}
          onClose={() => {
            setSheet(null);
            reload();
          }}
          onSaved={(s) => {
            setSheet(null);
            setSection(s);
            reload();
          }}
        />
      )}
    </>
  );
}
