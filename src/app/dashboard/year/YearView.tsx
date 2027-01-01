"use client";

// বছর ফিরে দেখা: এক বছরের লেখা ও জীবনের সারাংশ। শুধু পড়া; লক্ষ্য/তুলনা নেই।
import { useEffect, useState } from "react";
import type { BookWithId } from "@/data/bookRepo";
import { getBookRepo } from "@/data/bookRepo.wire";
import type { IdeaWithId } from "@/data/ideaRepo";
import { listLearned } from "@/data/learnedRepo.client";
import type { PostWithId } from "@/data/postRepo";
import { getPostRepo } from "@/data/postRepo.wire";
import type { TripWithId } from "@/data/tripRepo";
import { getTripRepo } from "@/data/tripRepo.wire";
import { bn } from "@/i18n/bn";
import { dayKey, formatMonthName } from "@/lib/datetime";
import { summarizeYear } from "@/lib/yearReview";
import { useSiteTimezone } from "../SiteSettingsProvider";

const num = (n: number) => n.toLocaleString("bn-BD");
const yearText = (y: number) => y.toLocaleString("bn-BD", { useGrouping: false });
const card = "mt-4 rounded-2xl border border-line bg-surface p-4 shadow-sm";
const heading = "mb-3 font-serif text-lg font-bold";
const nav = "flex size-11 items-center justify-center rounded-full text-2xl text-accent-text hover:bg-line disabled:opacity-30";

type Data = { posts: PostWithId[]; books: BookWithId[]; trips: TripWithId[]; learned: IdeaWithId[] };

export function YearView({ initialYear }: { initialYear?: number | undefined }) {
  const t = bn.year;
  const tz = useSiteTimezone();
  const [thisYear] = useState(() => Number(dayKey(Date.now(), tz).slice(0, 4)));
  const [year, setYear] = useState(() => Math.min(initialYear ?? thisYear, thisYear));
  const [data, setData] = useState<Data | undefined>();
  const [failed, setFailed] = useState(false);
  const [tick, setTick] = useState(0);

  // সব বছরের ডেটা একবারই আনা হয়; বছর বদলালে নতুন read নেই
  useEffect(() => {
    let dead = false;
    Promise.all([
      getPostRepo().then((r) => r.list({ all: true, limit: 200 })),
      getBookRepo().then((r) => r.list()),
      getTripRepo().then((r) => r.list()),
      listLearned(),
    ])
      .then(([posts, books, trips, learned]) => {
        if (dead) return;
        setData({ posts, books, trips, learned });
        setFailed(false);
      })
      .catch(() => {
        if (!dead) setFailed(true);
      });
    return () => {
      dead = true;
    };
  }, [tick]);

  const prefix = `${year}-`;
  const s = data && summarizeYear(data.posts, year, tz);
  const books = data?.books.filter((b) => b.status === "finished" && b.endDay?.startsWith(prefix)) ?? [];
  const trips = data?.trips.filter((x) => x.status !== "wish" && x.day?.startsWith(prefix)) ?? [];
  const learned = data?.learned.filter((x) => dayKey(x.createdAt, tz).startsWith(prefix)).length ?? 0;
  const empty = s && s.written + s.published + s.diaryDays + books.length + trips.length + learned === 0;
  const peak = s ? Math.max(1, ...s.months) : 1;

  return (
    <>
      <div className="flex items-center justify-between">
        <button type="button" aria-label={t.prev} onClick={() => setYear((y) => y - 1)} className={nav}>
          ‹
        </button>
        <p className="font-serif text-2xl font-bold" aria-live="polite">
          {yearText(year)}
        </p>
        <button type="button" aria-label={t.next} disabled={year >= thisYear} onClick={() => setYear((y) => y + 1)} className={nav}>
          ›
        </button>
      </div>

      {failed && (
        <div role="alert" className="mt-4">
          <p className="mb-2 text-accent-text">{t.loadFailed}</p>
          <button type="button" onClick={() => setTick((n) => n + 1)} className="min-h-11 rounded-full border border-line px-4 text-sm">
            {t.retry}
          </button>
        </div>
      )}
      {!data && !failed && <p className="mt-4 text-muted">{t.loading}</p>}
      {empty && <p className="mt-4 text-muted">{t.empty}</p>}

      {s && !empty && (
        <>
          <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
            {(
              [
                [t.written, s.written],
                [t.published, s.published],
                [t.words, s.words],
              ] as const
            ).map(([label, n]) => (
              <div key={label} className="flex flex-col-reverse rounded-2xl border border-line bg-surface px-2 py-4 shadow-sm">
                <dt className="text-sm text-muted">{label}</dt>
                <dd className="break-words font-serif text-2xl font-bold text-accent-text">{num(n)}</dd>
              </div>
            ))}
          </dl>

          {s.written > 0 && (
            <section className={card}>
              <h2 className={heading}>{t.byMonth}</h2>
              <ul className="space-y-2">
                {s.months.map((n, i) => (
                  <li key={i} className="flex items-center gap-3 text-sm">
                    <span className="w-24 shrink-0 text-muted">{formatMonthName(i + 1)}</span>
                    <span aria-hidden className="h-2 flex-1 rounded-full bg-line">
                      <span className="block h-2 rounded-full bg-btn-bg" style={{ width: `${(n / peak) * 100}%` }} />
                    </span>
                    <span className="w-8 shrink-0 text-right">{num(n)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {s.types.length > 0 && (
            <section className={card}>
              <h2 className={heading}>{t.byType}</h2>
              <ul>
                {s.types.map(([k, n]) => (
                  <li key={k} className="flex justify-between border-b border-dashed border-line py-2 last:border-0">
                    <span>{bn.org.types[k] ?? k}</span>
                    <span className="text-muted">{num(n)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className={card}>
            <h2 className={heading}>{t.life}</h2>
            <ul className="space-y-2">
              <li>📔 {t.diaryDays(num(s.diaryDays))}</li>
              <li>
                📖 {t.books(num(books.length))}
                {books.length > 0 && <span className="block text-sm text-muted">{books.map((b) => b.title).join(", ")}</span>}
              </li>
              <li>
                🧭 {t.trips(num(trips.length))}
                {trips.length > 0 && <span className="block text-sm text-muted">{trips.map((x) => x.place).join(", ")}</span>}
              </li>
              <li>💡 {t.learned(num(learned))}</li>
            </ul>
          </section>
        </>
      )}
    </>
  );
}
