// ব্রাউজারে owner-এর PlanRepo জোগান (lazy)
import { getOwnerDb } from "@/data/ownerDb";
import type { PlanRepo } from "@/data/planRepo";

export async function getPlanRepo(): Promise<PlanRepo> {
  const [{ db, uid }, { createPlanRepoClient }] = await Promise.all([
    getOwnerDb(),
    import("@/data/planRepo.client"),
  ]);
  return createPlanRepoClient(db, uid);
}
