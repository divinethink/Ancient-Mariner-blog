// ঘোরার তালিকা (দিনলিপি-চ): pure (SDK/UI-মুক্ত)। খরচ = পূর্ণসংখ্যা টাকা (Dev Rules §১৪ — floating নয়); তারিখ শুধু দিন-key।
export const TRIP_PLACE_MAX = 100;
export const TRIP_NOTE_MAX = 2000;
export const TRIP_COST_MAX = 100_000_000;
export const TRIP_LIST_MAX = 300;

export type TripStatusValue = "wish" | "planned" | "been";

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";

/** টাকার ইনপুট → পূর্ণসংখ্যা। বাংলা/ইংরেজি অঙ্ক, কমা, ফাঁকা ও ৳ চলে; ফাঁকা = খরচ নেই (ok, value নেই); অন্য কিছু (দশমিক, অক্ষর, ঋণাত্মক, সীমা-ছাড়া) = ব্যর্থ */
export function parseCost(raw: string): { ok: true; value?: number } | { ok: false } {
  const s = raw.replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d))).replace(/[\s,৳]/g, "");
  if (s === "") return { ok: true };
  if (!/^\d{1,9}$/.test(s)) return { ok: false };
  const n = Number(s);
  return n <= TRIP_COST_MAX ? { ok: true, value: n } : { ok: false };
}

export const formatTaka = (n: number): string => `৳ ${n.toLocaleString("bn-BD")}`;

/** গিয়েছি-ট্রিপগুলোর মোট খরচ (খরচ-না-থাকা বাদ) */
export const totalCost = (trips: readonly { status: string; costTaka?: number | undefined }[]): number =>
  trips.reduce((sum, t) => (t.status === "been" && typeof t.costTaka === "number" ? sum + t.costTaka : sum), 0);

/** গিয়েছি: তারিখ নতুন আগে (তারিখহীন শেষে); যেতে-চাই: যেভাবে এসেছে */
export function sortBeen<T extends { day?: string | undefined }>(trips: readonly T[]): T[] {
  return [...trips].sort((a, b) => (b.day ?? "").localeCompare(a.day ?? ""));
}

/** পরিকল্পনা: কাছের তারিখ আগে, তারিখহীন শেষে */
export function sortPlanned<T extends { day?: string | undefined }>(trips: readonly T[]): T[] {
  return [...trips].sort((a, b) => (a.day ?? "9999").localeCompare(b.day ?? "9999"));
}

/** সাল ধরে ভাগ; ইনপুট আগেই `sortBeen` করা। তারিখহীনগুলো শেষে (year = null) */
export function groupByYear<T extends { day?: string | undefined }>(trips: readonly T[]): { year: number | null; trips: T[] }[] {
  const groups: { year: number | null; trips: T[] }[] = [];
  for (const t of trips) {
    const year = t.day ? Number(t.day.slice(0, 4)) : null;
    const last = groups[groups.length - 1];
    if (last && last.year === year) last.trips.push(t);
    else groups.push({ year, trips: [t] });
  }
  return groups;
}

/** ওই বছরে তারিখ-সহ "গিয়েছি" ট্রিপ (তারিখহীন গোনা হয় না) */
export const beenInYear = (trips: readonly { status: string; day?: string | undefined }[], year: number): number =>
  trips.filter((t) => t.status === "been" && t.day?.startsWith(`${year}-`)).length;

/** "গিয়েছি" করার সময় দিন: পরিকল্পনার তারিখ পেরিয়ে থাকলে সেটাই, নইলে আজ */
export const visitDay = (t: { status: string; day?: string | undefined }, today: string): string =>
  t.status === "planned" && t.day && t.day <= today ? t.day : today;

/** স্থান, নোট ও জেলার নামে খোঁজ (NFC; ZWJ/ZWNJ উপেক্ষা) */
export function matchesTrip(query: string, texts: readonly string[]): boolean {
  const norm = (x: string) => x.normalize("NFC").replace(/[\u200c\u200d]/g, "").toLowerCase();
  const q = norm(query).trim();
  return q === "" || texts.some((x) => norm(x).includes(q));
}
