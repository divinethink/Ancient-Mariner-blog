import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/public/PublicShell";
import { safeSiteUrl } from "@/components/public/worksRoute";
import { hasDefaultOgImage } from "@/data/publicAssets";
import { getPublicSettings } from "@/data/publicSnapshot";
import { getPublicTravel } from "@/data/travelSnapshot";
import { bn } from "@/i18n/bn";
import { TRAVEL_PATH, hasTravel, type PublicTravel } from "@/lib/publicTravel";
import { buildSeo } from "@/lib/seo";
import { TravelView } from "./TravelView";

// build-সময়ে static; ডেটা `.build-data/travel.json` (শুধু জেলার id)
export const dynamic = "force-static";

// শুধু "গিয়েছি" দেখালে উপশিরোনামে "যাব" থাকে না
const travelDesc = (t: PublicTravel) => (t.been.length > 0 && t.planned.length === 0 && t.wish.length === 0 ? bn.public.travelDescBeen : bn.public.travelDesc);

export async function generateMetadata(): Promise<Metadata> {
  const { siteTitle, allowIndexing } = await getPublicSettings();
  return buildSeo({
    siteUrl: safeSiteUrl(),
    siteName: siteTitle,
    title: `${bn.public.travelTitle} — ${siteTitle}`,
    description: travelDesc(await getPublicTravel()),
    path: TRAVEL_PATH,
    allowIndexing,
    type: "website",
    hasOgImage: hasDefaultOgImage(),
  }) as Metadata;
}

export default async function TravelPage() {
  const travel = await getPublicTravel();
  return (
    <PublicShell>
      <Link href="/" prefetch={false} className="mb-3 inline-flex min-h-11 items-center text-accent-text">
        ← {bn.public.home}
      </Link>
      <h1 className="font-serif text-3xl font-bold">{bn.public.travelTitle}</h1>
      <p className="mt-1 text-muted">{travelDesc(travel)}</p>
      {!hasTravel(travel) ? (
        <p className="mt-6 text-muted">{bn.public.travelEmpty}</p>
      ) : (
        <TravelView travel={travel} />
      )}
    </PublicShell>
  );
}
