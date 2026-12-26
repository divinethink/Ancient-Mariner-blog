// `siteSettings/publicTravel`: ভ্রমণের পাবলিক কপি (public-read, owner-write; বিদ্যমান siteSettings rule)।
// আলাদা doc, যাতে সেটিংস সেভ করলে পুরনো কপি ভুলে ফিরে না আসে।
import { z } from "zod";
import { cleanDistricts } from "@/lib/districts";
import { EMPTY_TRAVEL, type PublicTravel } from "@/lib/publicTravel";

export const PUBLIC_TRAVEL_DOC_ID = "publicTravel";
export const PUBLIC_TRAVEL_SCHEMA_VERSION = 1;

const ids = z.array(z.string()).catch([]);
const Schema = z.object({
  sections: z.object({ been: z.boolean(), planned: z.boolean(), wish: z.boolean() }).catch(EMPTY_TRAVEL.sections),
  been: ids,
  planned: ids,
  wish: ids,
});

/** অচেনা বা বিকৃত মান ⇒ ফাঁকা (fail-closed); বন্ধ অংশের id পড়ার সময়েও বাদ */
export function parsePublicTravel(raw: unknown): PublicTravel {
  const r = Schema.safeParse(raw);
  if (!r.success) return EMPTY_TRAVEL;
  const { sections } = r.data;
  const pick = (on: boolean, list: string[]) => (on ? [...cleanDistricts(list)] : []);
  return { sections, been: pick(sections.been, r.data.been), planned: pick(sections.planned, r.data.planned), wish: pick(sections.wish, r.data.wish) };
}
