import Link from "next/link";
import { bn } from "@/i18n/bn";
import { MenuBack } from "../MenuBack";
import { ShelfDownload } from "./ShelfDownload";
import { ShelfView } from "./ShelfView";

export default function ShelfPage() {
  return (
    <>
      <MenuBack to="library" />
      <h1 className="mb-2 font-serif text-3xl font-bold">{bn.shelf.title}</h1>
      <p className="mb-2 text-sm text-muted">{bn.shelf.intro}</p>
      <div className="mb-4 flex flex-wrap items-center gap-x-5">
        <Link href="/dashboard/shelf/quotes" className="inline-flex min-h-11 items-center text-accent-text underline">
          {bn.shelf.quotesLink}
        </Link>
        <ShelfDownload />
      </div>
      <ShelfView />
    </>
  );
}
