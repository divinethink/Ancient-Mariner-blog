import type { Plan, PlanItemWithId } from "@/data/planRepo";
import { bn } from "@/i18n/bn";
import { formatBnNumber } from "@/lib/datetime";
import { PLAN_HIDEABLE, PLAN_RENAMABLE, PLAN_SECTION, type PlanStatus } from "@/lib/enums";
import { itemFraction, planPercent } from "@/lib/plan";

export const num = formatBnNumber;
export const field = "min-h-11 w-full rounded-xl border border-line bg-surface p-3 text-base";
export const primary = "min-h-12 w-full rounded-full bg-btn-bg px-5 text-base font-semibold text-btn-tx disabled:opacity-60";
export const chip = "min-h-11 rounded-full border border-line px-4 text-sm";

export const STATUS_LABEL: Record<PlanStatus, string> = bn.plan.status;

export type SectionInfo = { id: string; name: string; custom: boolean };

export function sectionList(custom: Plan["customSections"], items: readonly PlanItemWithId[], prefs?: Partial<Pick<Plan, "sectionNames" | "hiddenSections">> | null): SectionInfo[] {
  const renamed = (id: string) => PLAN_RENAMABLE.find((x) => x === id);
  // লুকানো খাতে কোনো লক্ষ্য থেকে গেলে (অন্য ট্যাব, আগের বছর থেকে আনা) খাতটি দেখাতেই হয়
  const hidden = (id: string) => PLAN_HIDEABLE.some((x) => x === id && prefs?.hiddenSections?.includes(x)) && !items.some((i) => i.section === id);
  const fixed: SectionInfo[] = PLAN_SECTION.filter((id) => !hidden(id)).map((id) => {
    const own = renamed(id);
    return { id, name: (own && prefs?.sectionNames?.[own]) || bn.plan.sections[id], custom: false };
  });
  const own = custom.map((c) => ({ ...c, custom: true }));
  const known = new Set([...fixed, ...own].map((s) => s.id));
  // তালিকায় নেই এমন ভাগের লক্ষ্য যেন হারিয়ে না যায়
  const lost = [...new Set(items.map((i) => i.section).filter((s) => !known.has(s)))];
  return [...fixed, ...own, ...lost.map((id) => ({ id, name: bn.plan.otherSection, custom: false }))];
}

export type Row = PlanItemWithId & { missing: boolean };

/** মুছে যাওয়া বই/ভ্রমণের লক্ষ্য হিসাবে আসে না */
export const fractionOf = (i: Row) => (i.missing ? null : itemFraction(i.status, i.doneCount, i.targetCount));

export const tally = (items: readonly Row[], extra: readonly (number | null)[] = []) => {
  const fractions = [...items.map(fractionOf), ...extra];
  return {
    total: fractions.filter((f) => f !== null).length,
    done: fractions.filter((f) => f === 1).length,
    percent: planPercent(fractions),
  };
};
