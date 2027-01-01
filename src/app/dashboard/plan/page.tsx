import { bn } from "@/i18n/bn";
import { MenuBack } from "../MenuBack";
import { PlanView } from "./PlanView";

export default function PlanPage() {
  return (
    <>
      <MenuBack to="library" />
      <PlanView title={bn.plan.title} />
    </>
  );
}
