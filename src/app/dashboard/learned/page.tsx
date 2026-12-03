import { bn } from "@/i18n/bn";
import { MenuBack } from "../MenuBack";
import { LearnedView } from "./LearnedView";

export default function LearnedPage() {
  return (
    <>
      <MenuBack to="library" />
      <h1 className="mb-2 font-serif text-3xl font-bold">{bn.learned.title}</h1>
      <p className="mb-4 text-sm text-muted">{bn.learned.intro}</p>
      <LearnedView />
    </>
  );
}
