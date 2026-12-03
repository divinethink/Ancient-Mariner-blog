import { bn } from "@/i18n/bn";
import { MenuBack } from "../MenuBack";
import { YearView } from "./YearView";

export default function YearPage() {
  return (
    <>
      <MenuBack to="library" />
      <h1 className="mb-2 font-serif text-3xl font-bold">{bn.year.title}</h1>
      <p className="mb-4 text-sm text-muted">{bn.year.intro}</p>
      <YearView />
    </>
  );
}
