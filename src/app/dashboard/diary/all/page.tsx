import Link from "next/link";
import { bn } from "@/i18n/bn";
import { AllDiaries } from "./AllDiaries";

export default function AllDiariesPage() {
  return (
    <>
      <Link href="/dashboard/diary" className="mb-3 inline-flex min-h-11 items-center gap-1 text-accent-text">
        <span aria-hidden>‹</span> {bn.diary.all.back}
      </Link>
      <h1 className="mb-4 font-serif text-3xl font-bold">{bn.diary.all.title}</h1>
      <AllDiaries />
    </>
  );
}
