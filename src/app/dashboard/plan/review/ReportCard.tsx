import { bn } from "@/i18n/bn";
import type { Quarter } from "@/lib/plan";
import { newlyDone, quarterGain, rate, type PlanReport } from "@/lib/planReport";
import { num } from "../shared";

export type ReportData = { percent: number | null; report: PlanReport };

function Bar({ percent }: { percent: number }) {
  return (
    <span aria-hidden className="mt-2 block h-2 overflow-hidden rounded-full bg-line">
      <span className="block h-full rounded-full bg-btn-bg" style={{ width: `${percent}%` }} />
    </span>
  );
}

/** বছরের অগ্রগতি, ৩ মাসের মূল্যায়ন, সম্পন্ন ও বাকি */
export function ReportCard({ year, quarter, current, previous }: { year: number; quarter: Quarter; current: ReportData; previous: ReportData | undefined }) {
  const t = bn.plan.review;
  const { percent, report } = current;
  if (percent === null) return <p className="text-sm text-muted">{t.noGoals}</p>;
  const gain = quarterGain(quarter, percent, previous?.percent ?? undefined);
  const done = newlyDone(quarter, report, previous?.report);

  return (
    <div className="space-y-4">
      <section className="rounded-3xl border border-line bg-surface p-5">
        <div className="flex items-start justify-between gap-2">
          <h2 className="font-serif text-lg font-bold">{t.yearSoFar(num(year))}</h2>
          <p className="font-serif text-3xl font-bold text-accent-text">{num(percent)}%</p>
        </div>
        <Bar percent={percent} />
        {gain === null ? (
          <p className="mt-3 text-sm text-muted">{t.noRating}</p>
        ) : (
          <p className="mt-3">
            {t.gain(num(gain))}: <strong>{t.rating[rate(gain)]}</strong>
          </p>
        )}
      </section>

      {done && (
        <section>
          <h2 className="mb-2 font-serif text-xl font-bold">{t.doneTitle}</h2>
          {done.length === 0 ? (
            <p className="text-sm text-muted">{t.doneNone}</p>
          ) : (
            <ul className="list-disc space-y-1 pl-5">
              {done.map((d) => (
                <li key={d.id} className="break-words">
                  {d.title}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section>
        <h2 className="mb-2 font-serif text-xl font-bold">{t.sectionsTitle}</h2>
        <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
          {report.sections.map((s) => (
            <li key={s.id} className="p-4">
              <div className="flex justify-between gap-2">
                <span className="break-words font-semibold">{s.name}</span>
                <span className="shrink-0 font-semibold text-accent-text">{num(s.percent)}%</span>
              </div>
              <p className="text-sm text-muted">{bn.plan.doneOf(num(s.total), num(s.done))}</p>
              <Bar percent={s.percent} />
              {s.remaining.length > 0 && (
                <>
                  <p className="mt-3 text-sm font-semibold">{t.remaining}</p>
                  <ul className="list-disc pl-5 text-sm text-muted">
                    {s.remaining.map((name, index) => (
                      <li key={index} className="break-words">
                        {name}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
