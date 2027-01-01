import { bn } from "@/i18n/bn";
import { MenuBack } from "../MenuBack";
import { YearView } from "./YearView";

export default async function YearPage({ searchParams }: { searchParams: Promise<{ year?: string }> }) {
  const year = Number((await searchParams).year);
  return (
    <>
      <MenuBack />
      <h1 className="mb-2 font-serif text-3xl font-bold">{bn.year.title}</h1>
      <p className="mb-4 text-sm text-muted">{bn.year.intro}</p>
      <YearView initialYear={Number.isInteger(year) && year >= 2000 ? year : undefined} />
    </>
  );
}
