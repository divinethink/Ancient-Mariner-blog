"use client";

import { useState, type ReactNode } from "react";
import type { TripWithId } from "@/data/tripRepo";
import { DistrictZoomMap } from "@/components/DistrictZoomMap";
import { bn } from "@/i18n/bn";
import { DISTRICTS, DISTRICT_COUNT, districtName, districtSets, divisionProgress } from "@/lib/districts";
import { TRAVEL_FILL } from "@/lib/publicTravel";
import { shareMapImage } from "./shareMapImage";

const bnNum = (n: number) => n.toLocaleString("bn-BD", { useGrouping: false });

/** ঘোরা জেলার মানচিত্র ও অগ্রগতি। শুধু owner-এর dashboard-এ */
export function DistrictMap({ trips, onMark, children }: { trips: readonly TripWithId[]; onMark: (id: string) => void; children?: ReactNode }) {
  const [picked, setPicked] = useState<string | null>(null);
  const [share, setShare] = useState<"idle" | "busy" | "failed">("idle");
  const { been, planned, wish } = districtSets(trips);
  const kind = (id: string) => (been.has(id) ? "been" : planned.has(id) ? "planned" : wish.has(id) ? "wish" : "none");
  const LABEL = { been: bn.trips.been, planned: bn.trips.planned, wish: bn.trips.wish, none: bn.trips.notVisited };
  const percent = Math.round((been.size / DISTRICT_COUNT) * 100);
  const here = picked ? trips.filter((t) => t.districts.includes(picked)) : [];

  return (
    <section aria-label={bn.trips.mapLabel} className="mb-4 overflow-hidden rounded-3xl border border-line bg-surface shadow-sm">
      <div className="flex items-end justify-between gap-3 p-5 pb-2">
        <p className="min-w-0 text-sm">
          <span className="block font-serif text-xl font-bold">{bn.trips.mapTitle}</span>
          <span className="text-muted">{bn.trips.mapCount(bnNum(been.size), bnNum(DISTRICT_COUNT))}</span>
        </p>
        <p className="font-serif text-5xl font-bold leading-none text-accent-text">{bnNum(percent)}<span className="text-2xl">%</span></p>
      </div>

      {children}

      <div className="px-3">
        <DistrictZoomMap fills={Object.fromEntries(DISTRICTS.map((d) => [d.id, TRAVEL_FILL[kind(d.id)]]))} label={bn.trips.mapLabel} picked={picked} onPick={setPicked} />
      </div>

      <p className="flex flex-wrap justify-center gap-x-4 gap-y-1 px-5 py-2 text-xs text-muted">
        {(["been", "planned", "wish", "none"] as const).map((k) => (
          <span key={k} className="flex items-center gap-1.5">
            <span aria-hidden className="size-3 rounded-sm" style={{ background: TRAVEL_FILL[k] }} />
            {LABEL[k]}
          </span>
        ))}
      </p>

      <div className="px-5 pb-3 text-center text-sm">
        <button
          type="button"
          disabled={share === "busy"}
          onClick={(e) => {
            const host = e.currentTarget.parentElement!;
            setShare("busy");
            shareMapImage(host, been, bn.trips.mapCount(bnNum(been.size), bnNum(DISTRICT_COUNT)), `${bnNum(percent)}%`).then(
              () => setShare("idle"),
              () => setShare("failed"),
            );
          }}
          className="min-h-11 rounded-full border border-line px-4 disabled:opacity-60"
        >
          {share === "busy" ? bn.trips.mapSharing : bn.trips.mapShare}
        </button>
        {share === "failed" && <p role="alert" className="mt-2 text-accent-text">{bn.trips.mapShareFailed}</p>}
      </div>

      <div aria-live="polite" className="border-t border-line px-5 py-3 text-sm">
        {picked ? (
          <>
            <p className="font-semibold">
              {districtName(picked)} · {LABEL[kind(picked)]}
            </p>
            {here.length > 0 && <p className="break-words text-muted">{here.map((t) => t.place).join(", ")}</p>}
            {!been.has(picked) && (
              <button type="button" onClick={() => onMark(picked)} className="mt-2 min-h-11 rounded-full border border-line px-4">
                {bn.trips.markDistrict}
              </button>
            )}
          </>
        ) : (
          <p className="text-muted">{bn.trips.mapHint}</p>
        )}
      </div>

      <details className="border-t border-line">
        <summary className="flex min-h-12 cursor-pointer items-center px-5 text-sm font-semibold">{bn.trips.divisionProgress}</summary>
        <ul className="space-y-2 px-5 pb-4 text-sm">
          {divisionProgress(been).map((d) => (
            <li key={d.name}>
              <span className="mb-1 flex justify-between">
                <span>{d.name}</span>
                <span className="text-muted">{bnNum(d.done)}/{bnNum(d.total)}</span>
              </span>
              <span aria-hidden className="block h-1.5 overflow-hidden rounded-full bg-line">
                <span className="block h-full rounded-full bg-btn-bg" style={{ width: `${(d.done / d.total) * 100}%` }} />
              </span>
            </li>
          ))}
        </ul>
      </details>
      <p className="border-t border-line px-5 py-2 text-xs text-muted">{bn.trips.mapCredit}</p>
    </section>
  );
}
