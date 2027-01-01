import { PlanYearSchema } from "@/data/planRepo";
import { bn } from "@/i18n/bn";
import { MenuBack } from "../MenuBack";
import { PlanView } from "./PlanView";

export default async function PlanPage({ searchParams }: { searchParams: Promise<{ year?: string }> }) {
  const year = PlanYearSchema.safeParse(Number((await searchParams).year));
  return (
    <>
      <MenuBack to="library" />
      <PlanView title={bn.plan.title} initialYear={year.success ? year.data : undefined} />
    </>
  );
}
