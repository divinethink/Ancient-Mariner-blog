// বছর ফিরে দেখা (pure): এক বছরের লেখা/দিনলিপির হিসাব। কিছু সংরক্ষণ হয় না।
import { dayKey } from "./datetime";

export type YearPost = {
  contentType: string;
  status: string;
  visibility: string;
  wordCount: number;
  createdAt: Date;
  publishedAt?: Date;
  date?: string;
  importSource?: { originalDate?: Date };
};

export type YearSummary = {
  written: number;
  published: number;
  words: number;
  /** জানুয়ারি…ডিসেম্বর: নতুন লেখার সংখ্যা */
  months: number[];
  /** [ধরন, সংখ্যা], বেশি আগে */
  types: [string, number][];
  diaryDays: number;
};

/** লেখার তারিখ: ইমপোর্ট করা লেখায় মূল তারিখ, নইলে তৈরির সময় */
const writtenAt = (p: YearPost): Date => p.importSource?.originalDate ?? p.createdAt;

export function summarizeYear(posts: YearPost[], year: number, timeZone: string): YearSummary {
  const prefix = `${year}-`;
  const months = Array<number>(12).fill(0);
  const types = new Map<string, number>();
  const diary = new Set<string>();
  let written = 0;
  let published = 0;
  let words = 0;
  for (const p of posts) {
    if (p.status === "trashed") continue;
    if (p.contentType === "diary") {
      const day = p.date ?? dayKey(writtenAt(p), timeZone);
      if (day.startsWith(prefix)) diary.add(day);
      continue;
    }
    if (p.status === "published" && p.visibility !== "private" && p.publishedAt && dayKey(p.publishedAt, timeZone).startsWith(prefix)) published++;
    const day = dayKey(writtenAt(p), timeZone);
    if (!day.startsWith(prefix)) continue;
    written++;
    words += p.wordCount;
    const m = Number(day.slice(5, 7)) - 1;
    months[m] = (months[m] ?? 0) + 1;
    types.set(p.contentType, (types.get(p.contentType) ?? 0) + 1);
  }
  return { written, published, words, months, types: [...types].sort((a, b) => b[1] - a[1]), diaryDays: diary.size };
}
