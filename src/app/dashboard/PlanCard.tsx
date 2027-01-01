"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getBookRepo } from "@/data/bookRepo.wire";
import { prefs } from "@/data/localStore";
import { getPlanRepo } from "@/data/planRepo.wire";
import { getTripRepo } from "@/data/tripRepo.wire";
import { loadYearGoal } from "@/data/yearGoal";
import { bn } from "@/i18n/bn";
import { finishedInYear } from "@/lib/books";
import { dayKey } from "@/lib/datetime";
import { hasReviewable, lastEndedQuarter, resolveItem, targetFraction, type Quarter } from "@/lib/plan";
import { beenInYear } from "@/lib/trips";
import { num, tally } from "./plan/shared";
import { useSiteTimezone } from "./SiteSettingsProvider";

const HIDDEN_KEY = "am.plan.monthCard"; // যে মাসে বন্ধ করা হয়েছে (প্রতি-ডিভাইস)

type Card = { kind: "review"; year: number; quarter: Quarter } | { kind: "month"; percent: number; total: number; done: number };

/** হোমে পরিকল্পনার একটাই কার্ড: শেষ হওয়া ত্রৈমাসিকের পর্যালোচনা বাকি থাকলে সেটি, নইলে মাসিক অগ্রগতি */
export function PlanCard({ monthly }: { monthly: boolean }) {
  const t = bn.plan.home;
  const tz = useSiteTimezone();
  const [today] = useState(() => dayKey(Date.now(), tz));
  const [card, setCard] = useState<Card | null>(null);

  useEffect(() => {
    let dead = false;
    async function load(): Promise<Card | null> {
      const repo = await getPlanRepo();
      const due = lastEndedQuarter(today);
      const [dueItems, reviews] = await Promise.all([repo.listItems(due.year), repo.listReviews(due.year)]);
      const dated = dueItems.map((i) => ({ quarter: i.quarter, createdDay: dayKey(i.createdAt, tz) }));
      if (!reviews.some((r) => r.quarter === due.quarter && r.report) && hasReviewable(dated, due.year, due.quarter)) return { kind: "review", ...due };
      if (!monthly || prefs.get(HIDDEN_KEY) === today.slice(0, 7)) return null;

      const year = Number(today.slice(0, 4));
      const items = year === due.year ? dueItems : await repo.listItems(year);
      const [bookTarget, tripTarget] = await Promise.all([loadYearGoal(year, "book"), loadYearGoal(year, "trip")]);
      // বই/ভ্রমণের তালিকা শুধু দরকার হলেই আনা হয় (ফ্রি কোটা)
      const [books, trips] = await Promise.all([
        bookTarget || items.some((i) => i.bookId) ? getBookRepo().then((r) => r.list()) : [],
        tripTarget || items.some((i) => i.tripId) ? getTripRepo().then((r) => r.list()) : [],
      ]);
      const { percent, total, done } = tally(
        items.map((i) => resolveItem(i, books, trips)),
        [targetFraction(finishedInYear(books, year), bookTarget), targetFraction(beenInYear(trips, year), tripTarget)],
      );
      return percent === null ? null : { kind: "month", percent, total, done };
    }
    load()
      .then((c) => !dead && setCard(c))
      .catch(() => undefined); // আনা না গেলে কার্ড থাকে না, লাইব্রেরি অক্ষত
    return () => {
      dead = true;
    };
  }, [today, tz, monthly]);

  if (!card || (card.kind === "month" && !monthly)) return null;
  const action = "inline-flex min-h-11 items-center rounded-full bg-btn-bg px-4 text-sm text-btn-tx";

  if (card.kind === "review")
    return (
      <section aria-label={bn.plan.review.title} className="rounded-2xl border border-line bg-surface p-4">
        <h2 className="mb-1 text-sm text-muted">📝 {bn.plan.review.title}</h2>
        <p className="font-serif text-lg font-bold">{t.reviewTitle(bn.plan.quarterMonths[card.quarter - 1], num(card.year))}</p>
        <p className="mb-2 text-sm text-muted">{t.reviewText}</p>
        <Link href={`/dashboard/plan/review?year=${card.year}&q=${card.quarter}`} className={action}>
          {t.reviewOpen}
        </Link>
      </section>
    );

  return (
    <section aria-label={t.monthTitle} className="rounded-2xl border border-line bg-surface p-4">
      <h2 className="mb-1 text-sm text-muted">🧭 {t.monthTitle}</h2>
      <p className="font-serif text-lg font-bold">
        {num(card.percent)}% <span className="text-sm font-normal text-muted">· {bn.plan.doneOf(num(card.total), num(card.done))}</span>
      </p>
      <span aria-hidden className="mt-1 block h-2 overflow-hidden rounded-full bg-line">
        <span className="block h-full rounded-full bg-btn-bg" style={{ width: `${card.percent}%` }} />
      </span>
      <div className="mt-2 flex flex-wrap gap-2">
        <Link href="/dashboard/plan" className={action}>
          {t.monthOpen}
        </Link>
        <button
          type="button"
          onClick={() => {
            prefs.set(HIDDEN_KEY, today.slice(0, 7));
            setCard(null);
          }}
          className="min-h-11 rounded-full border border-line px-4 text-sm"
        >
          {t.monthLater}
        </button>
      </div>
    </section>
  );
}
