// বছরের বই/ভ্রমণ সংখ্যা-লক্ষ্য: `plans/{year}`; মান না থাকলে পুরনো siteSettings (শুধু পড়া, মোছা হয় না)।
import { getPlanRepo } from "@/data/planRepo.wire";
import { getSiteSettingsRepo } from "@/data/siteSettingsRepo.wire";
import { LEGACY_GOAL_YEAR, yearTarget } from "@/lib/plan";

export type GoalKind = "book" | "trip";

/** পুরনো মান; শুধু fallback-বছরে পড়ার দরকার হয় */
export async function loadLegacyGoal(year: number, kind: GoalKind): Promise<number | undefined> {
  if (year !== LEGACY_GOAL_YEAR) return undefined;
  const s = await (await getSiteSettingsRepo()).get();
  return kind === "book" ? s.readingGoal : s.travelGoal;
}

/** ০ = লক্ষ্য নেই */
export async function loadYearGoal(year: number, kind: GoalKind): Promise<number> {
  const plan = await (await getPlanRepo()).getPlan(year);
  const own = kind === "book" ? plan?.bookTarget : plan?.tripTarget;
  return yearTarget(year, own, own === undefined ? await loadLegacyGoal(year, kind) : undefined);
}

export async function saveYearGoal(year: number, kind: GoalKind, target: number): Promise<void> {
  await (await getPlanRepo()).setTarget(year, kind, target);
}
