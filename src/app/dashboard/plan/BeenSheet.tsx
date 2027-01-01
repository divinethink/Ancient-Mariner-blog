"use client";

import { useState } from "react";
import type { TripWithId } from "@/data/tripRepo";
import { bn } from "@/i18n/bn";
import { visitDay } from "@/lib/trips";
import { DiarySheet } from "../diary/DiarySheet";
import { DistrictPicker } from "../trips/DistrictPicker";
import { field, num, primary } from "./shared";

type Props = {
  trip: TripWithId;
  today: string;
  busy: boolean;
  error: string;
  onSave: (day: string, districts: string[]) => void;
  onClose: () => void;
};

/** ভ্রমণে টিক দিলে তারিখ ও জেলা */
export function BeenSheet({ trip, today, busy, error, onSave, onClose }: Props) {
  const t = bn.plan;
  const [day, setDay] = useState(() => visitDay(trip, today));
  const [districts, setDistricts] = useState<string[]>(trip.districts);
  return (
    <DiarySheet
      title={t.beenTitle}
      closeLabel={bn.ideas.close}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          {(error || !day) && (
            <p role="alert" className="text-sm text-accent-text">
              {day ? error : t.needDay}
            </p>
          )}
          <button type="button" disabled={busy || !day} onClick={() => onSave(day, districts)} className={primary}>
            {busy ? t.saving : t.beenSave}
          </button>
        </>
      }
    >
      <p className="break-words font-serif text-lg font-bold">{trip.place}</p>
      <label className="block text-sm">
        {t.beenDay}
        <input type="date" value={day} max={today} onChange={(e) => setDay(e.target.value)} className={`${field} mt-1`} />
      </label>
      <p className="text-sm">{bn.trips.districtsPick(num(districts.length))}</p>
      <DistrictPicker value={districts} onChange={setDistricts} />
    </DiarySheet>
  );
}
