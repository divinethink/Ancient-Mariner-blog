import Link from "next/link";
import { bn } from "@/i18n/bn";
import { QuoteList } from "./QuoteList";

export default function QuotesPage() {
  return (
    <>
      <Link href="/dashboard/shelf" className="mb-1 inline-flex min-h-11 items-center gap-1 text-accent-text">
        {bn.shelf.back}
      </Link>
      <QuoteList />
    </>
  );
}
