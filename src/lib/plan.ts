// পরিকল্পনা পাতার হিসাব (SDK/UI-মুক্ত)
import type { BookStatus, PlanStatus, TripStatus } from "./enums";

export const PLAN_TITLE_MAX = 150;
export const PLAN_LINE_MAX = 200;
export const PLAN_NOTE_MAX = 1000;
export const PLAN_COUNT_MAX = 9999;
export const PLAN_TARGET_MAX = 999;
export const PLAN_SECTION_NAME_MAX = 40;
export const PLAN_CUSTOM_MAX = 12;
export const PLAN_STAR_MAX = 3;
export const PLAN_YEAR_MIN = 2000;
export const PLAN_YEAR_MAX = 2100;
export const PLAN_LIST_MAX = 500;
/** পুরনো `siteSettings.readingGoal/travelGoal` শুধু এই বছরের fallback */
export const LEGACY_GOAL_YEAR = 2027;

export type Quarter = 1 | 2 | 3 | 4;

/** সাইট-timezone-এর দিন-key (`YYYY-MM-DD`) থেকে ত্রৈমাসিক */
export const quarterOf = (dayKey: string): Quarter => Math.ceil(Number(dayKey.slice(5, 7)) / 3) as Quarter;

export const reviewId = (year: number, quarter: Quarter): string => `${year}-q${quarter}`;

/**
 * পাতায় দেখানোর অবস্থা। সংযুক্ত বই/ভ্রমণে আসল ডকই সত্য: শেষ/গিয়েছি হলে সম্পন্ন;
 * নইলে পরিকল্পনায় দেওয়া স্থগিত/বাদ টিকে থাকে।
 */
export function effectiveStatus(own: PlanStatus, source?: { book: BookStatus } | { trip: TripStatus }): PlanStatus {
  if (!source) return own;
  const done = "book" in source ? source.book === "finished" : source.trip === "been";
  if (done) return "done";
  if (own === "paused" || own === "dropped") return own;
  if ("book" in source && source.book === "reading") return "doing";
  if ("book" in source && source.book === "paused") return "paused";
  return "pending";
}

/** সংখ্যার লক্ষ্যের অংশ ০–১; লক্ষ্য না থাকলে null (হিসাবে আসে না) */
export const targetFraction = (done: number, target: number | undefined): number | null =>
  target !== undefined && target > 0 ? Math.max(0, Math.min(1, done / target)) : null;

/** একটি লক্ষ্যের অংশ ০–১; স্থগিত/বাদ = null (হিসাবের বাইরে) */
export function itemFraction(status: PlanStatus, doneCount = 0, targetCount?: number): number | null {
  if (status === "paused" || status === "dropped") return null;
  if (status === "done") return 1;
  return targetFraction(doneCount, targetCount) ?? 0;
}

/** সব লক্ষ্যের ওজন সমান; গোনার কিছু না থাকলে null */
export function planPercent(fractions: readonly (number | null)[]): number | null {
  const counted = fractions.filter((f): f is number => f !== null);
  if (counted.length === 0) return null;
  return Math.round((counted.reduce((s, f) => s + f, 0) / counted.length) * 100);
}

/** বছরের সংখ্যা-লক্ষ্য; ০ = লক্ষ্য নেই (পুরনো মান আর ফিরে আসে না) */
export const yearTarget = (year: number, planValue: number | undefined, legacy: number | undefined): number =>
  planValue ?? (year === LEGACY_GOAL_YEAR ? (legacy ?? 0) : 0);

/** নতুন ★ দেওয়া যাবে কিনা (বাদ-দেওয়া লক্ষ্য জায়গা নেয় না) */
export const canStar = (items: readonly { starred: boolean; status: PlanStatus }[]): boolean =>
  items.filter((i) => i.starred && i.status !== "dropped").length < PLAN_STAR_MAX;

type SourceBook = { id: string; title: string; status: BookStatus };
type SourceTrip = { id: string; place: string; status: TripStatus };
type Linkable = { title: string; status: PlanStatus; bookId?: string | undefined; tripId?: string | undefined };

/** সংযুক্ত লক্ষ্যে নাম ও অবস্থা আসল ডক থেকে; ডক না থাকলে `missing` */
export function resolveItem<T extends Linkable>(item: T, books: readonly SourceBook[], trips: readonly SourceTrip[]) {
  if (item.bookId) {
    const book = books.find((b) => b.id === item.bookId);
    return book
      ? { ...item, title: book.title, status: effectiveStatus(item.status, { book: book.status }), missing: false }
      : { ...item, missing: true };
  }
  if (item.tripId) {
    const trip = trips.find((t) => t.id === item.tripId);
    return trip
      ? { ...item, title: trip.place, status: effectiveStatus(item.status, { trip: trip.status }), missing: false }
      : { ...item, missing: true };
  }
  return { ...item, missing: false };
}

/** সর্বশেষ যে ত্রৈমাসিক শেষ হয়েছে (দিন-key সাইট-timezone-এর) */
export function lastEndedQuarter(todayKey: string): { year: number; quarter: Quarter } {
  const year = Number(todayKey.slice(0, 4));
  const now = quarterOf(todayKey);
  return now === 1 ? { year: year - 1, quarter: 4 } : { year, quarter: (now - 1) as Quarter };
}

const QUARTER_END = ["03-31", "06-30", "09-30", "12-31"] as const;

/** পর্যালোচনার মতো কিছু ছিল কিনা: ত্রৈমাসিকটির লক্ষ্য, বা ত্রৈমাসিক ছাড়া এমন লক্ষ্য যা সময় শেষের আগেই যোগ হয়েছিল */
export function hasReviewable(items: readonly { quarter?: Quarter | undefined; createdDay: string }[], year: number, quarter: Quarter): boolean {
  const end = `${year}-${QUARTER_END[quarter - 1]}`;
  return items.some((i) => i.quarter === quarter || (i.quarter === undefined && i.createdDay <= end));
}

/** পরের বছরে কপির স্থির id — দুবার সেভেও একটাই কপি */
export const carryId = (itemId: string, toYear: number): string => `c${toYear}${itemId}`.slice(0, 40);

type Carryable = { id: string; bookId?: string | undefined; tripId?: string | undefined };

/** যেগুলো পরের বছরে আগেই আছে: আনা কপি, বা একই বই/ভ্রমণ */
export function carriedIds(items: readonly Carryable[], later: readonly (Carryable & { carriedFrom?: string | undefined })[]): Set<string> {
  const there = items.filter((i) => later.some((x) => x.carriedFrom === i.id || (i.bookId && x.bookId === i.bookId) || (i.tripId && x.tripId === i.tripId)));
  return new Set(there.map((i) => i.id));
}
