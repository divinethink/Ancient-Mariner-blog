// পাবলিক ভ্রমণ পাতা: শুধু জেলার id বাইরে যায়। জায়গার নাম, নোট, খরচ ও তারিখ কখনো নয়।
import { cleanDistricts, districtSets } from "./districts";

export const TRAVEL_PATH = "/travel";
export const TRAVEL_KEYS = ["been", "planned", "wish"] as const;
export type TravelKey = (typeof TRAVEL_KEYS)[number];
export type TravelSections = Record<TravelKey, boolean>;
export type PublicTravel = { sections: TravelSections } & Record<TravelKey, string[]>;

export const EMPTY_TRAVEL: PublicTravel = { sections: { been: false, planned: false, wish: false }, been: [], planned: [], wish: [] };

export const TRAVEL_FILL = {
  been: "var(--btn-bg)",
  planned: "color-mix(in srgb, var(--btn-bg) 60%, var(--surface))",
  wish: "color-mix(in srgb, var(--btn-bg) 28%, var(--surface))",
  none: "color-mix(in srgb, var(--text) 10%, var(--surface))",
};

/** বন্ধ অংশের তালিকা ফাঁকা থাকে, তাই সেটা পাবলিক ডকে লেখাই হয় না */
export function buildPublicTravel(trips: Parameters<typeof districtSets>[0], sections: TravelSections): PublicTravel {
  const sets = districtSets(trips);
  const pick = (k: TravelKey) => (sections[k] ? cleanDistricts([...sets[k]]) : []);
  return { sections: { ...sections }, been: pick("been"), planned: pick("planned"), wish: pick("wish") };
}

export const sameTravel = (a: PublicTravel, b: PublicTravel): boolean =>
  TRAVEL_KEYS.every((k) => a.sections[k] === b.sections[k] && a[k].join() === b[k].join());

export const hasTravel = (t: PublicTravel): boolean => TRAVEL_KEYS.some((k) => t[k].length > 0);
