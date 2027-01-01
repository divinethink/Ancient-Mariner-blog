// বাকি লক্ষ্য পরের বছরে কপি। আগের বছরের ডক বদলায় না; স্থির id, তাই দুবার চাপলেও কপি একটাই।
import type { Plan, PlanItemWithId, PlanRepo } from "@/data/planRepo";
import { PLAN_CUSTOM_MAX, carriedIds, carryId } from "@/lib/plan";

export async function carryToNextYear(
  repo: Pick<PlanRepo, "getPlan" | "listItems" | "setCustomSections" | "createItem">,
  year: number,
  items: readonly PlanItemWithId[],
  custom: Plan["customSections"],
): Promise<void> {
  if (items.length === 0) return;
  const next = year + 1;
  const already = carriedIds(items, await repo.listItems(next));
  const fresh = items.filter((i) => !already.has(i.id));
  if (fresh.length === 0) return;

  // নিজের ভাগের লক্ষ্য থাকলে ভাগটিও পরের বছরে যোগ হয়
  const existing = (await repo.getPlan(next))?.customSections ?? [];
  const missing = custom.filter((c) => fresh.some((i) => i.section === c.id) && !existing.some((e) => e.id === c.id));
  if (missing.length > 0) await repo.setCustomSections(next, [...existing, ...missing].slice(0, PLAN_CUSTOM_MAX));

  for (const i of fresh) {
    await repo.createItem({
      id: carryId(i.id, next),
      year: next,
      section: i.section,
      // সংযুক্ত লক্ষ্যে নাম আসল ডক থেকে পড়া হয়, তাই কপি রাখা হয় না
      title: i.bookId || i.tripId ? "" : i.title,
      why: i.why,
      nextStep: i.nextStep,
      note: i.note,
      targetCount: i.targetCount,
      bookId: i.bookId,
      tripId: i.tripId,
      carriedFrom: i.id,
    });
  }
}
