import type { BookStatus } from "./enums";
// পড়ার তাক (দিনলিপি-ঘ): pure (SDK/UI-মুক্ত)। বই = পড়ব/পড়ছি/শেষ; তারিখ শুধু দিন-key ("YYYY-MM-DD", সাইট-timezone — Dev Rule ১৫)।
export const BOOK_TITLE_MAX = 150;
export const BOOK_AUTHOR_MAX = 100;
export const BOOK_NOTE_MAX = 2000;
export const BOOK_LIST_MAX = 500;
export const BOOK_CATEGORY_MAX = 60;
export const UP_NEXT_MAX = 5;
export const BOOK_REVIEW_MAX = 500;
export const READING_GOAL_MAX = 999;
export const BOOK_CATEGORY_PRESETS = ["সাহিত্য", "দর্শন", "ইতিহাস", "জীবনী", "প্রোডাক্টিভিটি"] as const;
export const QUOTE_MAX = 500;
export const QUOTE_PAGE_MAX = 20;
export const QUOTE_LIST_MAX = 200;

export type BookStatusValue = "wishlist" | "reading" | "finished" | "paused";

export const isDayKey = (s: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(s);

/** যে বছরে শেষ হওয়া বইয়ের সংখ্যা (`endDay` না থাকলে গোনা হয় না) */
export function finishedInYear(books: readonly { status: string; endDay?: string | undefined }[], year: number): number {
  return books.filter((b) => b.status === "finished" && b.endDay !== undefined && Number(b.endDay.slice(0, 4)) === year).length;
}

/** লক্ষ্যের ঘরের লেখা (বাংলা/ইংরেজি সংখ্যা) → ১…৯৯৯; খালি বা ০ = লক্ষ্য নেই (০); অন্য কিছু = null */
export function parseGoal(text: string): number | null {
  const t = text.trim().replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d)));
  if (t === "") return 0;
  return /^\d{1,3}$/.test(t) ? Number(t) : null;
}

/** অবস্থা-অনুযায়ী সংখ্যা (বাছাই-chip-এর জন্য) */
export function countByStatus(books: readonly { status: string }[]): Record<BookStatusValue, number> {
  const out: Record<BookStatusValue, number> = { wishlist: 0, reading: 0, finished: 0, paused: 0 };
  for (const b of books) if (Object.hasOwn(out, b.status)) out[b.status as BookStatusValue] += 1;
  return out;
}

/** শেষ-করা বই নতুন আগে (`endDay` desc; না থাকলে শেষে); বাকিগুলো যেভাবে এসেছে (updatedAt desc) */
export function sortFinished<T extends { endDay?: string | undefined }>(books: readonly T[]): T[] {
  return [...books].sort((a, b) => (b.endDay ?? "").localeCompare(a.endDay ?? ""));
}

export const SHELF_PATH = "/shelf";

/** পাবলিক তাক: শুধু `visibility==='public'` (query ও rules-এর পরও আরেক স্তর); পড়ছি/পড়ব সাম্প্রতিক আগে, শেষ-করা `endDay` নতুন আগে */
export function publicShelf<T extends { status: string; visibility: string; endDay?: string | undefined; updatedAt: Date }>(
  books: readonly T[],
): { reading: T[]; finished: T[]; wishlist: T[] } {
  const pub = books.filter((b) => b.visibility === "public");
  const recent = (a: T, b: T) => b.updatedAt.getTime() - a.updatedAt.getTime();
  return {
    reading: pub.filter((b) => b.status === "reading").sort(recent),
    wishlist: pub.filter((b) => b.status === "wishlist").sort(recent),
    finished: pub.filter((b) => b.status === "finished").sort((a, b) => (b.endDay ?? "").localeCompare(a.endDay ?? "") || recent(a, b)),
  };
}

/** খোঁজ ও মিল-যাচাইয়ের জন্য: NFC, অদৃশ্য ZWJ/ZWNJ বাদ, ছোট হাতের, বাড়তি ফাঁক বাদ */
export const foldText = (s: string): string => s.normalize("NFC").replace(/[\u200B-\u200D\u00AD]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

export const cleanCategory = (s: string): string => s.normalize("NFC").replace(/\s+/g, " ").trim().slice(0, BOOK_CATEGORY_MAX);

/** একই বই কিনা: নাম + লেখক (একই নামের ভিন্ন লেখকের বই আলাদা) */
export const bookKey = (title: string, author = ""): string => `${foldText(title)}|${foldText(author)}`;

/** ক্যাটাগরি-প্রতি মোট ও পড়া-শেষ; নাম অনুযায়ী সাজানো, ক্যাটাগরি-হীন বাদ */
export function categoryStats(books: readonly { status: string; category: string }[]): { name: string; total: number; finished: number }[] {
  const map = new Map<string, { name: string; total: number; finished: number }>();
  for (const b of books) {
    if (!b.category) continue;
    const row = map.get(b.category) ?? { name: b.category, total: 0, finished: 0 };
    row.total += 1;
    if (b.status === "finished") row.finished += 1;
    map.set(b.category, row);
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, "bn"));
}

export function matchesBook(b: { title: string; author: string; category: string }, query: string): boolean {
  const hay = foldText(`${b.title} ${b.author} ${b.category}`);
  return foldText(query).split(" ").every((w) => hay.includes(w));
}

export type BookSort = "priority" | "recent" | "title" | "author";
export function sortBooks<T extends { title: string; author: string; createdAt: Date; priority?: number | undefined }>(books: readonly T[], by: BookSort): T[] {
  // তারকা বেশি আগে; তারকা-হীন শেষে; সমান হলে যেভাবে এসেছে
  if (by === "priority") return [...books].sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
  if (by === "recent") return [...books].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  return [...books].sort((a, b) => a[by].localeCompare(b[by], "bn") || a.title.localeCompare(b.title, "bn"));
}

/** 'এরপর পড়ব' সারি: শুধু পড়ব-তালিকার বই, ছোট নম্বর আগে */
export function upNextQueue<T extends { status: string; upNext?: number | undefined }>(books: readonly T[]): T[] {
  return books.filter((b) => b.status === "wishlist" && b.upNext !== undefined).sort((a, b) => (a.upNext ?? 0) - (b.upNext ?? 0));
}

export type ListedBook = { title: string; author: string; category: string; note: string; priority?: number; summary?: boolean };

/** নাম/লেখকের শেষের `***` (বা ★) ও `(সামারি)` আলাদা করা */
function takeMarks(text: string): { rest: string; priority: number; summary: boolean } {
  let rest = text.trim();
  let priority = 0;
  let summary = false;
  for (;;) {
    const m = /\s*(?:\(\s*সামারি\s*\)|(\*{1,3}|★{1,3}))$/.exec(rest);
    if (!m) return { rest, priority, summary };
    if (m[1]) priority = m[1].length;
    else summary = true;
    rest = rest.slice(0, m.index);
  }
}

/** আগের আমদানিতে নোটে বসা তারকা/সামারি-লেখা সরানো (ফিল্ডে তোলার পর) */
export const stripMarkNote = (note: string): string =>
  note.split(";").map((s) => s.trim()).filter((s) => s && !/^অগ্রাধিকার: ★{1,3}$/.test(s) && s !== "সামারি পড়লেই হবে").join("; ");

/**
 * পেস্ট-করা তালিকা → বই। `## ক্যাটাগরি` (বা শেষে ':') = ক্যাটাগরি; বাকি প্রতি লাইন = `নাম — লেখক *** (সামারি) | নোট`।
 * লাইনের শুরুর ক্রমিক/বুলেট বাদ। সাধারণ হাইফেনে ভাগ হয় না (বইয়ের নামে থাকে)।
 */
export function parseBookList(text: string): { books: ListedBook[]; tooLong: number } {
  const books: ListedBook[] = [];
  let category = "";
  let tooLong = 0;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("#") || line.endsWith(":")) {
      category = cleanCategory(line.replace(/^#+/, "").replace(/:$/, "").replace(/\*/g, "").replace(/^\s*[0-9০-৯]+[.)।]\s+/, ""));
      continue;
    }
    const [main = "", ...rest] = line.replace(/^(?:[-*•]\s+|[0-9০-৯]+[.)।]\s+)/, "").split("|");
    const marks = takeMarks(main);
    const [title = "", ...authors] = marks.rest.split(/\s+[—–]\s+/);
    const t = title.trim();
    const author = authors.join(" — ").trim();
    const note = rest.join("|").trim();
    if (!t) continue;
    if (t.length > BOOK_TITLE_MAX || author.length > BOOK_AUTHOR_MAX || note.length > BOOK_NOTE_MAX) tooLong += 1;
    else books.push({ title: t, author, category, note, ...(marks.priority ? { priority: marks.priority } : {}), ...(marks.summary ? { summary: true } : {}) });
  }
  return { books, tooLong };
}

/** পাবলিক সাইটে তাকের কোন অংশ দেখাবে (শুধু প্রদর্শন; বই গোপন রাখতে বইটিই প্রাইভেট করতে হয়) */
export type ShelfVisibility = { reading: boolean; finished: boolean; wishlist: boolean };
export const ALL_SHELF_SECTIONS: ShelfVisibility = { reading: true, finished: true, wishlist: true };

/** বন্ধ অংশের তালিকা খালি করে দেয়; সেটিং না থাকলে সব দেখায় */
export function shownShelf<T>(groups: { reading: T[]; finished: T[]; wishlist: T[] }, show: ShelfVisibility = ALL_SHELF_SECTIONS) {
  return {
    reading: show.reading ? groups.reading : [],
    finished: show.finished ? groups.finished : [],
    wishlist: show.wishlist ? groups.wishlist : [],
  };
}

type Markable = { status: BookStatus; startDay?: string | undefined; endDay?: string | undefined; upNext?: number | undefined };

/** অবস্থা বদলের সাথে তারিখ ও 'এরপর পড়ব' সারি (তাক ও পরিকল্পনা পাতা দুটোতেই একই) */
export const bookStatusPatch = (b: Markable, status: BookStatus, today: string) => ({
  status,
  ...(status === "reading" && !b.startDay ? { startDay: today } : {}),
  ...(status === "finished" ? { endDay: today } : {}),
  ...(status !== "wishlist" && b.upNext !== undefined ? { upNext: null } : {}),
});

/** টিক ফিরিয়ে নিতে আগের মান */
export const bookBackPatch = (b: Markable) => ({ status: b.status, endDay: b.endDay ?? null, upNext: b.upNext ?? null });
