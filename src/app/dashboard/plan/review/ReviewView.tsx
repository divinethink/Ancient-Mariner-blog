"use client";

import { useEffect, useState } from "react";
import { getBookRepo } from "@/data/bookRepo.wire";
import type { Plan, PlanReview } from "@/data/planRepo";
import { getPlanRepo } from "@/data/planRepo.wire";
import { carryToNextYear } from "@/data/planCarry";
import { getTripRepo } from "@/data/tripRepo.wire";
import { loadYearGoal } from "@/data/yearGoal";
import { bn } from "@/i18n/bn";
import { finishedInYear } from "@/lib/books";
import { dayKey, formatDate } from "@/lib/datetime";
import { PLAN_YEAR_MAX, carriedIds, quarterOf, resolveItem, targetFraction, type Quarter } from "@/lib/plan";
import { buildReport } from "@/lib/planReport";
import { beenInYear } from "@/lib/trips";
import { useSiteTimezone } from "../../SiteSettingsProvider";
import { chip, fractionOf, num, primary, sectionList, type Row } from "../shared";
import { ReportCard, type ReportData } from "./ReportCard";

type Choice = "quarter" | "year" | "drop";
type Saved = ReportData & { at: Date };
type Data = {
  /** এই ত্রৈমাসিকে রাখা লক্ষ্য */
  items: Row[];
  carried: Set<string>;
  custom: Plan["customSections"];
  live: ReportData;
  saved: Saved | undefined;
  previous: ReportData | undefined;
};

const toSaved = (r: PlanReview | undefined): Saved | undefined => (r?.report ? { percent: r.percent ?? null, report: r.report, at: r.updatedAt } : undefined);

/** ত্রৈমাসিক পর্যালোচনা। রিপোর্ট নিজে থেকে তৈরি; বাছাইগুলো সেভ চাপলে তবেই কাজে লাগে */
export function ReviewView({ year, quarter }: { year: number; quarter: Quarter }) {
  const t = bn.plan.review;
  const tz = useSiteTimezone();
  const [today] = useState(() => dayKey(Date.now(), tz));
  const [data, setData] = useState<Data | null>(null);
  const [choices, setChoices] = useState<Record<string, Choice>>({});
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    let dead = false;
    getPlanRepo()
      .then((r) =>
        Promise.all([
          r.getPlan(year),
          r.listItems(year),
          year < PLAN_YEAR_MAX ? r.listItems(year + 1) : Promise.resolve([]),
          r.listReviews(year),
          getBookRepo().then((b) => b.list()),
          getTripRepo().then((x) => x.list()),
          loadYearGoal(year, "book"),
          loadYearGoal(year, "trip"),
        ]),
      )
      .then(([plan, items, later, reviews, books, trips, bookTarget, tripTarget]) => {
        if (dead) return;
        const rows = items.map((i) => resolveItem(i, books, trips));
        const custom = plan?.customSections ?? [];
        // বছরের সংখ্যা-লক্ষ্যও একটি করে লক্ষ্য (পরিকল্পনা পাতার মতোই)
        const targets = (
          [
            ["book", finishedInYear(books, year), bookTarget],
            ["travel", beenInYear(trips, year), tripTarget],
          ] as const
        ).flatMap(([section, done, target]) => {
          const fraction = targetFraction(done, target);
          return fraction === null ? [] : [{ id: `target-${section}`, section, title: t.targetGoal[section](num(done), num(target)), fraction }];
        });
        const live = buildReport(sectionList(custom, rows, plan), [
          ...targets,
          ...rows.map((i) => ({
            id: i.id,
            section: i.section,
            title: `${i.title || bn.plan.linked}${i.targetCount ? ` (${num(i.doneCount ?? 0)} / ${num(i.targetCount)})` : ""}`,
            fraction: fractionOf(i),
          })),
        ]);
        const own = rows.filter((i) => i.quarter === quarter);
        setData({
          items: own,
          carried: carriedIds(own, later),
          custom,
          live,
          saved: toSaved(reviews.find((x) => x.quarter === quarter)),
          previous: toSaved(reviews.find((x) => x.quarter === quarter - 1)),
        });
        setFailed(false);
      })
      .catch(() => !dead && setFailed(true));
    return () => {
      dead = true;
    };
  }, [year, quarter, version, t]);

  const thisYear = Number(today.slice(0, 4));
  /** শেষ না হওয়া ত্রৈমাসিকে শুধু দেখা যায়, যাতে অসম্পূর্ণ রিপোর্ট জমা না হয় */
  const ended = year < thisYear || (year === thisYear && quarter < quarterOf(today));
  const pending = (data?.items ?? []).filter((i) => !i.missing && (i.status === "pending" || i.status === "doing"));
  const options: Choice[] = [
    ...(quarter < 4 ? (["quarter"] as const) : []),
    ...(year < PLAN_YEAR_MAX ? (["year"] as const) : []),
    "drop",
  ];

  const deciding = pending.some((i) => choices[i.id] !== undefined);
  const canSave = ended && !!data && (deciding || (!data.saved && data.live.percent !== null));

  async function save() {
    if (busy || !data || !canSave) return;
    setBusy(true);
    setMessage(null);
    try {
      const repo = await getPlanRepo();
      for (const item of pending) {
        const choice = choices[item.id];
        if (choice === "quarter") await repo.updateItem(item.id, { quarter: (quarter + 1) as Quarter });
        else if (choice === "drop") await repo.updateItem(item.id, { status: "dropped" });
      }
      await carryToNextYear(repo, year, pending.filter((i) => choices[i.id] === "year"), data.custom);
      // সিদ্ধান্তের আগে পর্দায় যে রিপোর্ট ছিল সেটিই জমা হয়; সবশেষে, যাতে মাঝপথে ব্যর্থ হলে হোমের কার্ড থেকে যায়
      if (!data.saved) await repo.saveReview(year, quarter, data.live);
      setChoices({});
      setMessage({ ok: true, text: t.saved });
    } catch {
      setMessage({ ok: false, text: bn.plan.saveFailed });
    }
    setVersion((v) => v + 1);
    setBusy(false);
  }

  return (
    <>
      <h1 className="font-serif text-3xl font-bold">{t.title}</h1>
      <p className="text-sm text-muted">
        {bn.plan.quarterMonths[quarter - 1]} {num(year)}
      </p>

      {failed && (
        <div role="alert" className="mt-4 rounded-2xl border border-line p-4">
          <p>{bn.plan.loadFailed}</p>
          <button
            type="button"
            onClick={() => {
              setFailed(false);
              setVersion((v) => v + 1);
            }}
            className={`${chip} mt-2`}
          >
            {bn.ideas.retry}
          </button>
        </div>
      )}

      {!data ? (
        !failed && <p role="status" className="mt-4 text-muted">{bn.plan.loading}</p>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
          className="mt-4 space-y-4"
        >
          <p className="text-sm text-muted">{data.saved ? t.frozen(formatDate(data.saved.at, tz)) : ended ? "" : t.preview}</p>
          <ReportCard year={year} quarter={quarter} current={data.saved ?? data.live} previous={data.previous} />

          <h2 className="font-serif text-xl font-bold">{t.pendingTitle}</h2>
          {pending.length === 0 && <p className="text-sm text-muted">{t.nothingPending}</p>}
          {pending.map((i) => {
            const carried = data.carried.has(i.id);
            const picked = choices[i.id] ?? (carried ? "year" : undefined);
            return (
              <div key={i.id} role="group" aria-label={i.title} className="rounded-2xl border border-line bg-surface p-4">
                <p className="mb-3 break-words font-semibold">{i.title || bn.plan.linked}</p>
                <div className="flex gap-2">
                  {options.map((o) => (
                    <button
                      key={o}
                      type="button"
                      aria-pressed={picked === o}
                      disabled={busy || carried || !ended}
                      onClick={() =>
                        setChoices((c) => {
                          const rest = { ...c };
                          delete rest[i.id];
                          return c[i.id] === o ? rest : { ...rest, [i.id]: o };
                        })
                      }
                      className={`min-h-11 flex-1 rounded-2xl border border-line px-2 text-sm ${picked === o ? "bg-btn-bg font-semibold text-btn-tx" : ""}`}
                    >
                      {t.choice[o]}
                    </button>
                  ))}
                </div>
                {carried && <p className="mt-2 text-xs text-muted">{t.carried(num(year + 1))}</p>}
              </div>
            );
          })}

          {message && (
            <p role={message.ok ? "status" : "alert"} className="text-sm text-accent-text">
              {message.text}
            </p>
          )}
          {canSave && (
            <button type="submit" disabled={busy} className={primary}>
              {busy ? bn.plan.saving : data.saved ? t.apply : t.save}
            </button>
          )}
        </form>
      )}
    </>
  );
}
