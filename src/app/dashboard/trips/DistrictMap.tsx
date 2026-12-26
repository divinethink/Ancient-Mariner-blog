"use client";

import { useState, type ReactNode } from "react";
import type { TripWithId } from "@/data/tripRepo";
import { bn } from "@/i18n/bn";
import { DISTRICTS, DISTRICT_COUNT, DIVISIONS, districtName, districtSets, divisionProgress, type Division } from "@/lib/districts";
import { labelPoint, zoomBox } from "@/lib/mapGeometry";
import { TRAVEL_FILL } from "@/lib/publicTravel";
import { DISTRICT_PATHS, MAP_VIEWBOX } from "./districtPaths";
import { shareMapImage } from "./shareMapImage";

const bnNum = (n: number) => n.toLocaleString("bn-BD", { useGrouping: false });

/** ঘোরা জেলার মানচিত্র ও অগ্রগতি। শুধু owner-এর dashboard-এ */
export function DistrictMap({ trips, onMark, children }: { trips: readonly TripWithId[]; onMark: (id: string) => void; children?: ReactNode }) {
  const [picked, setPicked] = useState<string | null>(null);
  const [zoom, setZoom] = useState<Division | null>(null);
  const zoomed = zoom ? DISTRICTS.filter((d) => d.division === zoom) : [];
  const box = zoom ? zoomBox(zoomed.map((d) => DISTRICT_PATHS[d.id]!)) : null;
  // বড় করলে রেখার পুরুত্ব যাতে পর্দায় একই দেখায়
  const scale = box ? box.w / 700 : 1;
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

      <div role="group" aria-label={bn.trips.mapZoomLabel} className="flex gap-2 overflow-x-auto px-5 py-2">
        {[null, ...DIVISIONS].map((d) => (
          <button key={d ?? "all"} type="button" aria-pressed={zoom === d} onClick={() => { setZoom(d); setPicked(null); }} className={`min-h-11 shrink-0 rounded-full px-4 text-sm ${zoom === d ? "bg-btn-bg text-btn-tx" : "border border-line"}`}>
            {d ?? bn.trips.mapWhole}
          </button>
        ))}
      </div>

      <svg viewBox={box ? `${box.x} ${box.y} ${box.w} ${box.h}` : MAP_VIEWBOX} role="group" aria-label={bn.trips.mapLabel} className="mx-auto block w-full max-w-md px-3">
        {DISTRICTS.map((d) => (
          <path
            key={d.id}
            d={DISTRICT_PATHS[d.id]}
            fill={TRAVEL_FILL[kind(d.id)]}
            opacity={zoom && d.division !== zoom ? 0.2 : 1}
            stroke={picked === d.id ? "var(--text)" : "var(--surface)"}
            strokeWidth={(picked === d.id ? 4 : 1.5) * scale}
            strokeLinejoin="round"
            onClick={() => setPicked(d.id)}
            className="cursor-pointer"
          >
            <title>{d.name}</title>
          </path>
        ))}
        {box &&
          zoomed.map((d) => {
            const at = labelPoint(DISTRICT_PATHS[d.id]!);
            return (
              <text key={d.id} x={at.x} y={at.y} textAnchor="middle" dominantBaseline="middle" fontSize={box.w / 32} fontWeight={600} fill="var(--text)" stroke="var(--surface)" strokeWidth={box.w / 130} strokeLinejoin="round" paintOrder="stroke" className="pointer-events-none select-none">
                {d.name}
              </text>
            );
          })}
      </svg>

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
