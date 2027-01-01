// ড্যাশবোর্ডের যে পাতা থেকেই ভ্রমণ বদলাক, পাবলিক কপি এখান থেকে মেলানো হয়।
import { getPublicTravelRepo } from "@/data/publicTravel.wire";
import { triggerSiteRebuild } from "@/data/rebuildClient";
import { TRAVEL_KEYS, buildPublicTravel, sameTravel } from "@/lib/publicTravel";

/** "same" = কিছু লেখার দরকার হয়নি */
export async function syncPublicTravel(trips: Parameters<typeof buildPublicTravel>[0]): Promise<"same" | "ok" | "failed"> {
  try {
    const repo = await getPublicTravelRepo();
    const current = await repo.get();
    if (!TRAVEL_KEYS.some((k) => current.sections[k])) return "same";
    const next = buildPublicTravel(trips, current.sections);
    if (sameTravel(current, next)) return "same";
    await repo.set(next);
    return (await triggerSiteRebuild()) ? "ok" : "failed";
  } catch {
    return "failed";
  }
}
