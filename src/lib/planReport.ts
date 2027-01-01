// ত্রৈমাসিক অগ্রগতি রিপোর্ট (SDK/UI-মুক্ত)
import { planPercent, type Quarter } from "./plan";

export type ReportSection = { id: string; name: string; done: number; total: number; percent: number; remaining: string[] };
export type PlanReport = { sections: ReportSection[]; done: { id: string; title: string }[] };

export type ReportGoal = {
  id: string;
  section: string;
  title: string;
  /** ০–১; null = হিসাবের বাইরে (স্থগিত/বাদ/মুছে ফেলা) */
  fraction: number | null;
};

export function buildReport(sections: readonly { id: string; name: string }[], goals: readonly ReportGoal[]): { percent: number | null; report: PlanReport } {
  const counted = goals.filter((g): g is ReportGoal & { fraction: number } => g.fraction !== null);
  return {
    percent: planPercent(counted.map((g) => g.fraction)),
    report: {
      sections: sections.flatMap((s) => {
        const own = counted.filter((g) => g.section === s.id);
        if (own.length === 0) return [];
        return {
          id: s.id,
          name: s.name,
          done: own.filter((g) => g.fraction === 1).length,
          total: own.length,
          percent: planPercent(own.map((g) => g.fraction)) ?? 0,
          remaining: own.filter((g) => g.fraction < 1).map((g) => g.title),
        };
      }),
      done: counted.filter((g) => g.fraction === 1).map((g) => ({ id: g.id, title: g.title })),
    },
  };
}

/** এই ৩ মাসে বার্ষিক প্ল্যানের কত % হলো। ১ম ত্রৈমাসিকে আগের মান ০; আগের রিপোর্ট না থাকলে null */
export function quarterGain(quarter: Quarter, percent: number | null, previous: number | undefined): number | null {
  const before = quarter === 1 ? 0 : previous;
  return percent === null || before === undefined ? null : Math.max(0, percent - before);
}

export type Rating = "excellent" | "good" | "fair" | "low" | "poor";

export const rate = (gain: number): Rating => (gain >= 21 ? "excellent" : gain >= 16 ? "good" : gain >= 11 ? "fair" : gain >= 6 ? "low" : "poor");

/** আগের রিপোর্টের পরে যেগুলো সম্পন্ন হলো; তুলনা করার মতো রিপোর্ট না থাকলে null */
export function newlyDone(quarter: Quarter, report: PlanReport, previous: PlanReport | undefined): PlanReport["done"] | null {
  if (quarter === 1) return report.done;
  if (!previous) return null;
  const before = new Set(previous.done.map((d) => d.id));
  return report.done.filter((d) => !before.has(d.id));
}
