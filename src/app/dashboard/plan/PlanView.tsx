"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon, type IconName } from "@/components/icons";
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
import { PLAN_HIDEABLE, PLAN_RENAMABLE, PLAN_STATUS, PlanStatus } from "@/lib/enums";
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
import { STATUS_LABEL, chip, field, fractionOf, num, primary, sectionList, tally, type Row, type SectionInfo } from "./shared";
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

/** খাত গোটানো থাকলে কয়টি লক্ষ্য দেখা যায় */
const SECTION_PREVIEW = 3;
/** বাকি ও চলমান আগে, তারপর সম্পন্ন, স্থগিত, বাদ; মুছে যাওয়া সবার শেষে */
const ORDER: Record<PlanStatus, number> = { pending: 0, doing: 0, done: 1, paused: 2, dropped: 3 };
const rank = (i: Row) => (i.missing ? 4 : ORDER[i.status]);

const toggled = (set: ReadonlySet<string>, id: string) => {
  const next = new Set(set);
  if (!next.delete(id)) next.add(id);
  return next;
};

const SECTION_ICON: Record<string, IconName> = { book: "projects", travel: "pin", writing: "edit", learning: "cap", welfare: "heart", personal: "organize" };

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
  /** `section` = যে খাতের ＋ বা লক্ষ্যে চাপা হয়েছে */
  const [sheet, setSheet] = useState<{ item?: PlanItemWithId; section: string } | null>(null);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  /** নামে চেপে গুটিয়ে রাখা খাত */
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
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
  const prefsNow = { sectionNames: ready?.plan?.sectionNames ?? {}, hiddenSections: ready?.plan?.hiddenSections ?? [] };
  const sections = sectionList(custom, items, prefsNow);
  /** লুকানো খাত, যেগুলো ফিরিয়ে আনা যায় */
  const hiddenSections = PLAN_HIDEABLE.filter((id) => !sections.some((s) => s.id === id));
  const otherName = prefsNow.sectionNames.personal || t.sections.personal;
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
  /** পর্যালোচনার বোতাম শুধু শেষ হওয়া ত্রৈমাসিকের জন্য; ০ = এখনো কোনোটি শেষ হয়নি */
  const endedQuarter = year < thisYear ? 4 : year === thisYear ? quarterOf(today) - 1 : 0;
  const reviewQuarter = (quarter ?? endedQuarter) as Quarter;
  const starred = items.filter((i) => i.starred && i.status !== "dropped");

  const unfinished = items.filter((i) => !i.missing && i.status !== "done" && i.status !== "dropped");

  const reload = () => setVersion((v) => v + 1);
  const goYear = (y: number) => {
    setYear(y);
    setQuarter(null);
    setMenuFor(null);
    setNaming(null);
    setCarrying(false);
    setExpanded(new Set());
    setClosed(new Set());
    setRenaming(null);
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
      setNaming(null);
    });
  }

  function renameSection(s: SectionInfo) {
    const name = (renaming?.name ?? "").trim();
    const fixed = PLAN_RENAMABLE.find((x) => x === s.id);
    if (name === "" && !fixed) return;
    void act(async () => {
      const repo = await getPlanRepo();
      if (s.custom) await repo.setCustomSections(year, custom.map((c) => (c.id === s.id ? { ...c, name } : c)));
      // খালি বা আসল নাম দিলে আগের নামে ফেরে
      else if (fixed) await repo.setSectionPrefs(year, { ...prefsNow, sectionNames: { ...prefsNow.sectionNames, [fixed]: name === t.sections[fixed] ? undefined : name || undefined } });
      setRenaming(null);
    });
  }

  /** আগে লক্ষ্য "অন্যান্য"-তে সরে, তারপর খাত যায় — মাঝপথে থামলেও কিছু হারায় না */
  function removeSection(s: SectionInfo) {
    setMenuFor(null);
    void act(async () => {
      const repo = await getPlanRepo();
      for (const i of await repo.listItems(year)) if (i.section === s.id) await repo.updateItem(i.id, { section: "personal" });
      const fixed = PLAN_HIDEABLE.find((x) => x === s.id);
      if (s.custom) await repo.setCustomSections(year, custom.filter((c) => c.id !== s.id));
      else if (fixed) await repo.setSectionPrefs(year, { ...prefsNow, hiddenSections: [...new Set([...prefsNow.hiddenSections, fixed])] });
    }, t.removeFailed);
  }

  const restoreSection = (id: string) =>
    void act(async () => (await getPlanRepo()).setSectionPrefs(year, { ...prefsNow, hiddenSections: prefsNow.hiddenSections.filter((x) => x !== id) }));

  function tickBox(i: Row, name: string) {
    const book = books.find((b) => b.id === i.bookId);
    const trip = trips.find((x) => x.id === i.tripId);
    const checked = i.status === "done";
    return (
      <label className="relative flex size-11 shrink-0 items-center justify-center">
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
          className="peer size-5 cursor-pointer appearance-none rounded-full border-[1.5px] border-accent-text/60 bg-bg shadow-sm transition hover:border-accent-text checked:border-btn-bg checked:bg-btn-bg checked:ring-4 checked:ring-btn-bg/15 active:scale-90 disabled:cursor-default disabled:opacity-40"
        />
        <Icon name="check" size={12} strokeWidth={3.5} className="pointer-events-none absolute text-btn-tx opacity-0 peer-checked:opacity-100" />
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
      <li key={i.id} className="px-2 py-2">
        <div className="flex items-start gap-2">
          {tickBox(i, name)}
          <button
            type="button"
            disabled={i.missing}
            onClick={() => {
              setMenuFor(null);
              setSheet({ item: i, section: i.section });
            }}
            className="min-h-11 min-w-0 flex-1 pt-2 text-left"
          >
            <span className={`block break-words font-semibold leading-snug ${done ? "text-muted line-through" : ""}`}>
              {i.starred && <span className="text-accent-text">★ </span>}
              {name}
            </span>
            <span className="mt-0.5 block text-sm text-muted">{meta.join(" · ")}</span>
            {i.note && <span className="mt-1 line-clamp-2 whitespace-pre-wrap break-words text-sm text-muted">{i.note}</span>}
          </button>
          <button
            type="button"
            aria-label={t.more}
            aria-expanded={open}
            onClick={() => setMenuFor(open ? null : i.id)}
            className="size-11 shrink-0 rounded-full text-xl text-muted hover:bg-line"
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
                setSheet({ item: i, section: i.section });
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

  function sectionCard(s: SectionInfo) {
    const mine = items.filter((i) => i.section === s.id);
    const shown = mine.filter((i) => quarter === null || i.quarter === quarter).sort((a, b) => rank(a) - rank(b));
    const open = expanded.has(s.id);
    // গোটানো তালিকায় শুধু বাকি ও চলমান; সম্পন্ন, স্থগিত, বাদ ভাঁজের ভেতরে
    const preview = shown.filter((i) => rank(i) === 0).slice(0, SECTION_PREVIEW);
    const hidden = shown.length - preview.length;
    const visible = open ? shown : preview;
    const c = tally(mine, targetsIn(s.id));
    const kind = s.id === "book" || s.id === "travel" ? s.id : null;
    const headingId = `plan-section-${s.id}`;
    const collapsible = kind !== null || mine.length > 0;
    const manageable = kind === null && (s.custom || PLAN_RENAMABLE.some((x) => x === s.id));
    const removable = s.custom || PLAN_HIDEABLE.some((x) => x === s.id);
    const inYear = mine.length;
    const isClosed = collapsible && closed.has(s.id);
    const count = c.total === 0 && mine.length === 0 ? t.sectionNone : t.sectionCount(num(c.done), num(c.total));
    const title = (
      <span className="block min-w-0">
        <span className="block break-words font-serif text-lg font-bold leading-snug">{s.name}</span>
        <span className="block text-sm text-muted">{count}</span>
      </span>
    );
    return (
      <section key={s.id} aria-labelledby={headingId} className="overflow-hidden rounded-3xl border border-line bg-surface shadow-sm">
        <header className="flex items-center gap-2 py-3 pl-4 pr-2">
          <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-2xl border border-line bg-bg text-accent-text">
            <Icon name={SECTION_ICON[s.id] ?? "bookmark"} size={20} />
          </span>
          <h3 id={headingId} className="min-w-0 flex-1">
            {collapsible ? (
              <button
                type="button"
                aria-expanded={!isClosed}
                onClick={() => {
                  setMenuFor(null);
                  setClosed((prev) => toggled(prev, s.id));
                }}
                className="flex min-h-11 w-full items-center gap-2 text-left"
              >
                {title}
                <Icon name="chevron" size={18} className={`shrink-0 text-muted ${isClosed ? "" : "rotate-90"}`} />
              </button>
            ) : (
              title
            )}
          </h3>
          {manageable && (
            <button
              type="button"
              aria-label={t.sectionMore(s.name)}
              aria-expanded={menuFor === `section:${s.id}`}
              onClick={() => {
                setRenaming(null);
                setMenuFor(menuFor === `section:${s.id}` ? null : `section:${s.id}`);
              }}
              className="size-11 shrink-0 rounded-full text-xl text-muted hover:bg-line"
            >
              ⋯
            </button>
          )}
          <button
            type="button"
            aria-label={t.addIn(s.name)}
            onClick={() => setSheet({ section: s.id })}
            className="flex size-11 shrink-0 items-center justify-center rounded-full border border-line bg-bg text-accent-text hover:bg-line"
          >
            <Icon name="plus" size={20} strokeWidth={2.2} />
          </button>
        </header>
        {manageable && menuFor === `section:${s.id}` && (
          <div className="mb-3 border-y border-line bg-bg px-4 py-3">
            {renaming?.id === s.id ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  renameSection(s);
                  setMenuFor(null);
                }}
                className="space-y-2"
              >
                <input
                  autoFocus
                  aria-label={t.sectionName}
                  value={renaming.name}
                  maxLength={PLAN_SECTION_NAME_MAX}
                  onChange={(e) => setRenaming({ id: s.id, name: e.target.value })}
                  className={field}
                />
                <div className="flex gap-2">
                  <button type="submit" disabled={busy || (s.custom && renaming.name.trim() === "")} className={`${chip} bg-btn-bg text-btn-tx disabled:opacity-60`}>
                    {t.save}
                  </button>
                  <button type="button" onClick={() => setRenaming(null)} className={chip}>
                    {bn.ideas.cancel}
                  </button>
                </div>
              </form>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => setRenaming({ id: s.id, name: s.name })} className={`${chip} bg-surface`}>
                  {t.rename}
                </button>
                {removable && (
                  <ConfirmButton
                    label={s.custom ? t.removeSection : t.hideSection}
                    question={(s.custom ? t.removeSectionQ : t.hideSectionQ) + (inYear > 0 ? ` ${t.goalsMove(num(inYear), otherName)}` : "")}
                    yesLabel={s.custom ? undefined : t.hideYes}
                    disabled={busy}
                    onConfirm={() => removeSection(s)}
                    className={`${chip} bg-surface`}
                  />
                )}
              </div>
            )}
          </div>
        )}
        {!isClosed && (
          <>
            {c.percent !== null && c.percent > 0 && (
              <span aria-hidden className="mx-5 mb-3 block h-1 overflow-hidden rounded-full bg-line">
                <span className="block h-full rounded-full bg-btn-bg" style={{ width: `${c.percent}%` }} />
              </span>
            )}
            {kind && (
              <YearTarget
                key={`${year}-${kind}`}
                kind={kind}
                done={targetDone[kind]}
                target={targets[kind]}
                busy={busy}
                onSave={(n) => void act(() => saveYearGoal(year, kind === "book" ? "book" : "trip", n))}
              />
            )}
            {shown.length > 0 ? (
              <ul id={`${headingId}-list`} className="divide-y divide-line border-t border-line">
                {visible.map(row)}
              </ul>
            ) : (
              mine.length > 0 && <p className="border-t border-line px-5 py-3 text-sm text-muted">{t.emptyQuarter}</p>
            )}
            {hidden > 0 && (
              <button
                type="button"
                aria-expanded={open}
                aria-controls={`${headingId}-list`}
                onClick={() => {
                  setMenuFor(null);
                  setExpanded((prev) => toggled(prev, s.id));
                }}
                className="flex min-h-11 w-full items-center justify-center gap-1 border-t border-line text-sm font-semibold text-accent-text hover:bg-line"
              >
                {open ? t.less : preview.length > 0 ? t.showMore(num(hidden)) : t.showRest(num(hidden))}
                <Icon name="chevron" size={16} className={open ? "-rotate-90" : "rotate-90"} />
              </button>
            )}
          </>
        )}
      </section>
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
      {(error || note) && (
        <div className="sticky top-2 z-20 mb-3 rounded-2xl border border-line bg-surface px-4 py-3 text-sm shadow-md">
          {error && (
            <p role="alert" className="text-accent-text">
              {error}
            </p>
          )}
          {note && (
            <p role="status" className="text-muted">
              {note}
            </p>
          )}
        </div>
      )}

      {!ready ? (
        !failed && <p role="status" className="text-muted">{t.loading}</p>
      ) : (
        <>
          <section className="rounded-3xl border border-line bg-surface p-5 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-serif text-lg font-bold">{quarter === null ? t.progress : t.quarterProgress(t.quarterShort[quarter - 1])}</h2>
                <p className="text-sm text-muted">{shownTally.total ? t.doneOf(num(shownTally.total), num(shownTally.done)) : t.noGoals}</p>
              </div>
              {shownTally.percent !== null && <p className="font-serif text-4xl font-bold leading-none text-accent-text">{num(shownTally.percent)}%</p>}
            </div>
            {shownTally.percent !== null && (
              <span aria-hidden className="mt-3 block h-2 overflow-hidden rounded-full bg-line">
                <span className="block h-full rounded-full bg-btn-bg" style={{ width: `${shownTally.percent}%` }} />
              </span>
            )}
            <div role="group" aria-label={t.fieldQuarter} className="mt-4 grid grid-cols-5 gap-1 rounded-full border border-line bg-bg p-1">
              {([null, 1, 2, 3, 4] as const).map((q) => (
                <button
                  key={q ?? "all"}
                  type="button"
                  aria-pressed={quarter === q}
                  onClick={() => setQuarter(q)}
                  className={`min-h-11 rounded-full text-sm ${quarter === q ? "bg-btn-bg font-semibold text-btn-tx shadow-sm" : "text-muted"}`}
                >
                  {q === null ? t.totalTab : t.quarterShort[q - 1]}
                </button>
              ))}
            </div>
            <p className="mt-2 text-center text-xs text-muted">{quarter === null ? t.allQuarters : t.quarterMonths[quarter - 1]}</p>
            {quarter === null && (targets.book > 0 || targets.travel > 0) && <p className="text-center text-xs text-muted">{t.targetCounted}</p>}
          </section>

          {endedQuarter > 0 && reviewQuarter <= endedQuarter && (
            <Link href={`/dashboard/plan/review?year=${year}&q=${reviewQuarter}`} className={`${chip} mt-3 flex w-full items-center justify-center text-accent-text`}>
              {t.review.open(t.quarterShort[reviewQuarter - 1])}
            </Link>
          )}

          {items.length === 0 && yearTally.total === 0 && (
            <div className="mt-4 space-y-3">
              <EmptyState icon="check" text={t.empty} />
              <button type="button" onClick={() => setSheet({ section: "book" })} className={primary}>
                {t.addFirst}
              </button>
            </div>
          )}

          {starred.length > 0 && (
            <>
              <h2 className="mb-3 mt-7 font-serif text-xl font-bold">{t.topThree}</h2>
              <ol className="divide-y divide-line rounded-3xl border border-line bg-surface shadow-sm">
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

          <h2 className="mb-3 mt-7 font-serif text-xl font-bold">{t.sectionsTitle}</h2>
          <div className="space-y-4">{sections.map(sectionCard)}</div>

          {hiddenSections.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-muted">
              <span>{t.hiddenTitle}</span>
              {hiddenSections.map((id) => (
                <button key={id} type="button" disabled={busy} onClick={() => restoreSection(id)} className={chip}>
                  ↺ {prefsNow.sectionNames[id] || t.sections[id]}
                </button>
              ))}
            </div>
          )}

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
          defaultSection={sheet.section}
          defaultQuarter={quarter}
          books={books}
          trips={trips}
          taken={new Set(items.flatMap((i) => [i.bookId, i.tripId].filter((x): x is string => x !== undefined)))}
          onClose={() => {
            setSheet(null);
            reload();
          }}
          onSaved={(s) => {
            // নতুন লক্ষ্যটি যেন ভাঁজের আড়ালে না পড়ে
            if (!sheet.item) {
              setExpanded((prev) => new Set(prev).add(s));
              setClosed((prev) => new Set([...prev].filter((x) => x !== s)));
            }
            setSheet(null);
            reload();
          }}
        />
      )}
    </>
  );
}
