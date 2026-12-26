// বাংলাদেশের ৬৪ জেলা (pure)। `id` স্থায়ী — সেভ হওয়া ট্রিপে থাকে, বদলাবেন না।
export const DIVISIONS = ["ঢাকা", "চট্টগ্রাম", "রাজশাহী", "খুলনা", "বরিশাল", "সিলেট", "রংপুর", "ময়মনসিংহ"] as const;
export type Division = (typeof DIVISIONS)[number];

export const DISTRICTS: readonly { id: string; name: string; division: Division }[] = [
  { id: "dhaka", name: "ঢাকা", division: "ঢাকা" },
  { id: "faridpur", name: "ফরিদপুর", division: "ঢাকা" },
  { id: "gazipur", name: "গাজীপুর", division: "ঢাকা" },
  { id: "gopalganj", name: "গোপালগঞ্জ", division: "ঢাকা" },
  { id: "kishoreganj", name: "কিশোরগঞ্জ", division: "ঢাকা" },
  { id: "madaripur", name: "মাদারীপুর", division: "ঢাকা" },
  { id: "manikganj", name: "মানিকগঞ্জ", division: "ঢাকা" },
  { id: "munshiganj", name: "মুন্সীগঞ্জ", division: "ঢাকা" },
  { id: "narayanganj", name: "নারায়াণগঞ্জ", division: "ঢাকা" },
  { id: "narsingdi", name: "নরসিংদী", division: "ঢাকা" },
  { id: "rajbari", name: "রাজবাড়ী", division: "ঢাকা" },
  { id: "shariatpur", name: "শরীয়তপুর", division: "ঢাকা" },
  { id: "tangail", name: "টাঙ্গাইল", division: "ঢাকা" },
  { id: "bandarban", name: "বান্দরবান", division: "চট্টগ্রাম" },
  { id: "brahmanbaria", name: "ব্রাহ্মণবাড়িয়া", division: "চট্টগ্রাম" },
  { id: "chandpur", name: "চাঁদপুর", division: "চট্টগ্রাম" },
  { id: "chattogram", name: "চট্টগ্রাম", division: "চট্টগ্রাম" },
  { id: "cumilla", name: "কুমিল্লা", division: "চট্টগ্রাম" },
  { id: "coxs-bazar", name: "কক্সবাজার", division: "চট্টগ্রাম" },
  { id: "feni", name: "ফেনী", division: "চট্টগ্রাম" },
  { id: "khagrachari", name: "খাগড়াছড়ি", division: "চট্টগ্রাম" },
  { id: "lakshmipur", name: "লক্ষ্মীপুর", division: "চট্টগ্রাম" },
  { id: "noakhali", name: "নোয়াখালী", division: "চট্টগ্রাম" },
  { id: "rangamati", name: "রাঙামাটি", division: "চট্টগ্রাম" },
  { id: "bogura", name: "বগুড়া", division: "রাজশাহী" },
  { id: "joypurhat", name: "জয়পুরহাট", division: "রাজশাহী" },
  { id: "naogaon", name: "নওগাঁ", division: "রাজশাহী" },
  { id: "natore", name: "নাটোর", division: "রাজশাহী" },
  { id: "chapainawabganj", name: "চাঁপাইনবাবগঞ্জ", division: "রাজশাহী" },
  { id: "pabna", name: "পাবনা", division: "রাজশাহী" },
  { id: "rajshahi", name: "রাজশাহী", division: "রাজশাহী" },
  { id: "sirajganj", name: "সিরাজগঞ্জ", division: "রাজশাহী" },
  { id: "bagerhat", name: "বাগেরহাট", division: "খুলনা" },
  { id: "chuadanga", name: "চুয়াডাঙ্গা", division: "খুলনা" },
  { id: "jashore", name: "যশোর", division: "খুলনা" },
  { id: "jhenaidah", name: "ঝিনাইদহ", division: "খুলনা" },
  { id: "khulna", name: "খুলনা", division: "খুলনা" },
  { id: "kushtia", name: "কুষ্টিয়া", division: "খুলনা" },
  { id: "magura", name: "মাগুরা", division: "খুলনা" },
  { id: "meherpur", name: "মেহেরপুর", division: "খুলনা" },
  { id: "narail", name: "নড়াইল", division: "খুলনা" },
  { id: "satkhira", name: "সাতক্ষীরা", division: "খুলনা" },
  { id: "barguna", name: "বরগুনা", division: "বরিশাল" },
  { id: "barishal", name: "বরিশাল", division: "বরিশাল" },
  { id: "bhola", name: "ভোলা", division: "বরিশাল" },
  { id: "jhalokati", name: "ঝালকাঠি", division: "বরিশাল" },
  { id: "patuakhali", name: "পটুয়াখালী", division: "বরিশাল" },
  { id: "pirojpur", name: "পিরোজপুর", division: "বরিশাল" },
  { id: "habiganj", name: "হবিগঞ্জ", division: "সিলেট" },
  { id: "maulvibazar", name: "মৌলভীবাজার", division: "সিলেট" },
  { id: "sunamganj", name: "সুনামগঞ্জ", division: "সিলেট" },
  { id: "sylhet", name: "সিলেট", division: "সিলেট" },
  { id: "dinajpur", name: "দিনাজপুর", division: "রংপুর" },
  { id: "gaibandha", name: "গাইবান্ধা", division: "রংপুর" },
  { id: "kurigram", name: "কুড়িগ্রাম", division: "রংপুর" },
  { id: "lalmonirhat", name: "লালমনিরহাট", division: "রংপুর" },
  { id: "nilphamari", name: "নীলফামারী", division: "রংপুর" },
  { id: "panchagarh", name: "পঞ্চগড়", division: "রংপুর" },
  { id: "rangpur", name: "রংপুর", division: "রংপুর" },
  { id: "thakurgaon", name: "ঠাকুরগাঁও", division: "রংপুর" },
  { id: "jamalpur", name: "জামালপুর", division: "ময়মনসিংহ" },
  { id: "mymensingh", name: "ময়মনসিংহ", division: "ময়মনসিংহ" },
  { id: "netrokona", name: "নেত্রকোনা", division: "ময়মনসিংহ" },
  { id: "sherpur", name: "শেরপুর", division: "ময়মনসিংহ" },
];

export const DISTRICT_COUNT = DISTRICTS.length;
const BY_ID = new Map(DISTRICTS.map((d) => [d.id, d]));

export const districtName = (id: string): string => BY_ID.get(id)?.name ?? id;

/** অচেনা ও পুনরাবৃত্ত id বাদ; তালিকার ক্রমে */
export function cleanDistricts(ids: readonly string[]): string[] {
  const set = new Set(ids);
  return DISTRICTS.filter((d) => set.has(d.id)).map((d) => d.id);
}

type TripLike = { status: string; districts?: readonly string[] | undefined };

/** ঘোরা, পরিকল্পনার ও যেতে-চাই জেলা; একটি জেলা শুধু সবচেয়ে এগোনো ভাগে */
export function districtSets(trips: readonly TripLike[]): { been: Set<string>; planned: Set<string>; wish: Set<string> } {
  const pick = (status: string) => cleanDistricts(trips.filter((t) => t.status === status).flatMap((t) => t.districts ?? []));
  const been = new Set(pick("been"));
  const planned = new Set(pick("planned").filter((id) => !been.has(id)));
  return { been, planned, wish: new Set(pick("wish").filter((id) => !been.has(id) && !planned.has(id))) };
}

/** ট্রিপের কোনো জেলা ওই বিভাগে কিনা */
export const inDivision = (ids: readonly string[], division: Division): boolean => ids.some((id) => BY_ID.get(id)?.division === division);

export const divisionProgress = (been: ReadonlySet<string>): { name: Division; total: number; done: number }[] =>
  DIVISIONS.map((name) => {
    const all = DISTRICTS.filter((d) => d.division === name);
    return { name, total: all.length, done: all.filter((d) => been.has(d.id)).length };
  });

/** দেওয়া জেলাগুলো বিভাগ ধরে; যে বিভাগে একটিও নেই সেটা বাদ */
export const byDivision = (ids: readonly string[]): { name: Division; total: number; ids: string[] }[] =>
  DIVISIONS.map((name) => {
    const all = DISTRICTS.filter((d) => d.division === name);
    return { name, total: all.length, ids: all.filter((d) => ids.includes(d.id)).map((d) => d.id) };
  }).filter((g) => g.ids.length > 0);
