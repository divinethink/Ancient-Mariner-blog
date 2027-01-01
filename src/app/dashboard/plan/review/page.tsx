import Link from "next/link";
import { redirect } from "next/navigation";
import { PlanQuarterSchema, PlanYearSchema } from "@/data/planRepo";
import { bn } from "@/i18n/bn";
import { ReviewView } from "./ReviewView";

export default async function PlanReviewPage({ searchParams }: { searchParams: Promise<{ year?: string; q?: string }> }) {
  const params = await searchParams;
  const year = PlanYearSchema.safeParse(Number(params.year));
  const quarter = PlanQuarterSchema.safeParse(Number(params.q));
  if (!year.success || !quarter.success) redirect("/dashboard/plan");
  return (
    <>
      <Link href={`/dashboard/plan?year=${year.data}`} className="mb-3 inline-flex min-h-11 items-center gap-1 text-accent-text">
        <span aria-hidden="true">‹</span> {bn.plan.title}
      </Link>
      <ReviewView key={`${year.data}-${quarter.data}`} year={year.data} quarter={quarter.data} />
    </>
  );
}
