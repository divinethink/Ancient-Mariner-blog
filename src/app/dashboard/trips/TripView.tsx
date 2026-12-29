"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AddToggle } from "@/components/ui/AddToggle";
import { ClampText } from "@/components/ui/ClampText";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusCards, type StatusCardOption } from "@/components/ui/StatusCards";
import type { TripWithId } from "@/data/tripRepo";
import { getTripRepo } from "@/data/tripRepo.wire";
import { getPostRepo } from "@/data/postRepo.wire";
import { getPublicTravelRepo } from "@/data/publicTravel.wire";
import { triggerSiteRebuild } from "@/data/rebuildClient";
import { bn } from "@/i18n/bn";
import { dayKey } from "@/lib/datetime";
import { DIVISIONS, districtName, districtSets, inDivision, type Division } from "@/lib/districts";
import { EMPTY_BODY } from "@/lib/editorDoc";
import type { TripStatus } from "@/lib/enums";
import { newId } from "@/lib/id";
import { TRAVEL_KEYS, buildPublicTravel, sameTravel } from "@/lib/publicTravel";
import { TRIP_NOTE_MAX, TRIP_PLACE_MAX, beenInYear, formatTaka, matchesTrip, parseCost, groupByYear, sortBeen, sortPlanned, totalCost, visitDay } from "@/lib/trips";
import { Stars, StarInput } from "../shelf/Stars";
import { ConfirmButton } from "../ConfirmButton";
import { useSiteTimezone } from "../SiteSettingsProvider";
import { DistrictPicker } from "./DistrictPicker";
import { TripGoal } from "./TripGoal";
import { useBackClose } from "@/components/useBackClose";

// মানচিত্রের ডেটা আলাদা chunk-এ — বাকি পাতা আগে খোলে
const DistrictMap = dynamic(() => import("./DistrictMap").then((m) => m.DistrictMap), { ssr: false });

const bnNum = (n: number) => n.toLocaleString("bn-BD", { useGrouping: false });
const field = "w-full rounded-xl border border-line bg-surface p-3 text-base";
const dayText = (k: string) => `${bnNum(Number(k.slice(8, 10)))} ${bn.diary.months[Number(k.slice(5, 7)) - 1]} ${bnNum(Number(k.slice(0, 4)))}`;
const LABEL: Record<TripStatus, string> = { wish: bn.trips.wish, planned: bn.trips.planned, been: bn.trips.been };

/** ঘোরার তালিকা (দিনলিপি-চ): যেতে চাই/গিয়েছি, নোট, খরচ (পূর্ণসংখ্যা টাকা), ভ্রমণ-লেখা শুরু। শুধু owner */
export function TripView() {
  const tz = useSiteTimezone();
  const router = useRouter();
  const [items, setItems] = useState<TripWithId[] | undefined>();
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);
  const [filter, setFilter] = useState<TripStatus>("wish");
  const [actionErr, setActionErr] = useState(false);
  const [editFor, setEditFor] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState("");
  const [division, setDivision] = useState<Division | null>(null);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  useBackClose(menuFor !== null, () => setMenuFor(null));
  const startingRef = useRef(false);
  const [today] = useState(() => dayKey(Date.now(), tz));

  useEffect(() => {
    let dead = false;
    getTripRepo()
      .then((r) => r.list())
      .then((l) => {
        if (dead) return;
        setItems(l);
        setFailed(false);
      })
      .catch(() => {
        if (dead) return;
        setFailed(true);
        setItems((p) => p ?? []);
      });
    return () => {
      dead = true;
    };
  }, [version]);

  const [publicFailed, setPublicFailed] = useState(false);
  // পাবলিক পাতা চালু থাকলে জেলা বদলানোর পর তার কপি মিলিয়ে নেওয়া (বদল না থাকলে কিছু লেখা হয় না)
  useEffect(() => {
    if (!items || failed) return;
    void (async () => {
      try {
        const repo = await getPublicTravelRepo();
        const current = await repo.get();
        if (!TRAVEL_KEYS.some((k) => current.sections[k])) return;
        const next = buildPublicTravel(items, current.sections);
        if (sameTravel(current, next)) return;
        await repo.set(next);
        setPublicFailed(!(await triggerSiteRebuild()));
      } catch {
        setPublicFailed(true);
      }
    })();
  }, [items, failed]);

  const reload = () => setVersion((v) => v + 1);
  const all = items ?? [];
  const wish = all.filter((t) => t.status === "wish");
  const been = sortBeen(all.filter((t) => t.status === "been"));
  const planned = sortPlanned(all.filter((t) => t.status === "planned"));
  const inStatus = { wish, planned, been }[filter];
  const list = inStatus.filter((t) => (division === null || inDivision(t.districts, division)) && matchesTrip(query, [t.place, t.note, ...t.districts.map(districtName)]));
  const options: StatusCardOption<TripStatus>[] = [
    { value: "wish", label: LABEL.wish, count: bnNum(wish.length) },
    { value: "planned", label: LABEL.planned, count: bnNum(planned.length) },
    { value: "been", label: LABEL.been, count: bnNum(been.length) },
  ];
  const total = totalCost(all);
  const visited = districtSets(all).been;

  /** প্রতিটি জেলা এক-একটি "গিয়েছি" ট্রিপ; স্থির id ⇒ double-tap/retry-তে duplicate নয়। তারিখ অজানা বলে বসে না */
  async function addDistricts(ids: readonly string[]) {
    const repo = await getTripRepo();
    for (const id of ids) {
      const t = await repo.create({ id: `district-${id}`, place: districtName(id), status: "been", districts: [id] });
      // আগে থেকে থাকা (যেমন "যেতে চাই"-এ ফেরানো) ডক: মুছে না লিখে শুধু অবস্থা ও জেলা মিলিয়ে দেওয়া
      if (t.status !== "been" || !t.districts.includes(id)) await repo.update(t.id, { status: "been", districts: [...t.districts, id] });
    }
  }

  async function act(fn: () => Promise<unknown>) {
    setActionErr(false);
    try {
      await fn();
      reload();
    } catch {
      setActionErr(true);
    }
  }

  async function startPost(t: TripWithId) {
    if (startingRef.current) return; // double-tap-এ দুটো খসড়া নয়
    startingRef.current = true;
    setActionErr(false);
    try {
      // ঐ জায়গার ভ্রমণ-খসড়া (স্থান ও শিরোনাম = জায়গার নাম; পরে বদলানো যায়)
      const post = await (await getPostRepo()).create({ id: newId(), title: t.place, body: EMPTY_BODY, contentType: "travel", location: t.place });
      router.push(`/dashboard/posts/${post.id}/edit`);
    } catch {
      setActionErr(true);
      startingRef.current = false;
    }
  }

  function card(t: TripWithId) {
    const open = menuFor === t.id;
    const backToWish = () => {
      setMenuFor(null);
      void act(async () => (await getTripRepo()).update(t.id, { status: "wish" }));
    };
    return (
      <li key={t.id} className="rounded-2xl border border-line border-l-4 border-l-btn-bg bg-surface p-4 shadow-sm">
        <div className="flex items-start gap-3">
          <span aria-hidden className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-line text-2xl">
            📍
          </span>
          <div className="min-w-0 flex-1">
            <p className="break-words font-serif text-xl font-bold leading-snug">{t.place}</p>
            {(t.status !== "wish" && t.day) || t.costTaka !== undefined ? (
              <p className="text-sm text-muted">
                {t.status !== "wish" && t.day && dayText(t.day)}
                {t.status !== "wish" && t.day && t.costTaka !== undefined && " · "}
                {t.costTaka !== undefined && (t.status === "been" ? formatTaka(t.costTaka) : bn.trips.budgetTag(formatTaka(t.costTaka)))}
              </p>
            ) : null}
            {t.status === "been" && t.rating !== undefined && <Stars value={t.rating} />}
          </div>
        </div>
        {t.districts.length > 0 && (
          <p className="mt-2 text-sm text-muted">
            🗺️ {t.districts.map(districtName).join(", ")}
          </p>
        )}
        {t.note && editFor !== t.id && <ClampText text={t.note} more={bn.ideas.more} less={bn.ideas.less} className="mt-3 font-serif text-base" />}
        {editFor === t.id && <TripEditor trip={t} onDone={() => { setEditFor(null); reload(); }} />}
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3">
          {t.status === "been" ? (
            <Btn primary label={bn.trips.startPost} onClick={() => void startPost(t)} />
          ) : (
            <Btn primary label={bn.trips.markBeen} onClick={() => void act(async () => (await getTripRepo()).update(t.id, { status: "been", day: visitDay(t, today) }))} />
          )}
          <button type="button" aria-label={bn.trips.more} aria-expanded={open} onClick={() => setMenuFor(open ? null : t.id)} className="size-11 shrink-0 rounded-full border border-line text-xl text-muted">
            ⋯
          </button>
        </div>
        {open && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {t.status === "wish" ? (
              <Btn
                label={bn.trips.markPlanned}
                onClick={() =>
                  void act(async () => {
                    await (await getTripRepo()).update(t.id, { status: "planned" });
                    // তারিখ ও বাজেট বসানোর ঘর সঙ্গে সঙ্গে খোলে
                    setFilter("planned");
                    setEditFor(t.id);
                    setMenuFor(null);
                  })
                }
              />
            ) : (
              <Btn label={bn.trips.backToWish} onClick={backToWish} />
            )}
            <Btn
              label={bn.trips.editBtn}
              onClick={() => {
                setEditFor(editFor === t.id ? null : t.id);
                setMenuFor(null);
              }}
            />
            <ConfirmButton
              label={bn.trips.remove}
              question={bn.trips.removeQ}
              onConfirm={() => void act(async () => (await getTripRepo()).delete(t.id))}
              className="min-h-11 rounded-full border border-line px-4 text-sm"
            />
          </div>
        )}
      </li>
    );
  }

  return (
    <>
      {items !== undefined && !failed && (
        <DistrictMap trips={all} onMark={(id) => void act(() => addDistricts([id]))}>
          <TripGoal year={Number(today.slice(0, 4))} done={beenInYear(all, Number(today.slice(0, 4)))} />
        </DistrictMap>
      )}
      <StatusCards label={bn.trips.filterLabel} value={filter} options={options} onChange={setFilter} />
      <input type="search" aria-label={bn.trips.searchLabel} placeholder={bn.trips.searchPlaceholder} value={query} onChange={(e) => setQuery(e.target.value)} className={`${field} mt-3 min-h-11`} />
      <div role="group" aria-label={bn.trips.divisionLabel} className="mt-3 flex gap-2 overflow-x-auto pb-1">
        {[null, ...DIVISIONS].map((d) => (
          <button key={d ?? "all"} type="button" aria-pressed={division === d} onClick={() => setDivision(d)} className={`min-h-11 shrink-0 rounded-full px-4 text-sm ${division === d ? "bg-btn-bg text-btn-tx" : "border border-line"}`}>
            {d ?? bn.trips.divisionAll}
          </button>
        ))}
      </div>
      <div className="mt-4">
        {adding ? (
          <TripForm status={filter} today={today} onAdded={() => { setAdding(false); reload(); }} onCancel={() => setAdding(false)} />
        ) : (
          <AddToggle label={bn.trips.addTitle} onClick={() => setAdding(true)} />
        )}
      </div>
      {items !== undefined && !failed && <BulkDistricts visited={visited} onAdd={async (ids) => { try { await addDistricts(ids); } finally { reload(); } }} />}
      {failed && <p role="alert" className="mt-4 text-accent-text">{bn.trips.loadFailed}</p>}
      {publicFailed && <p role="alert" className="mt-4 text-accent-text">{bn.trips.publicFailed}</p>}
      {actionErr && <p role="alert" className="mt-4 text-accent-text">{bn.trips.actionFailed}</p>}
      {items !== undefined && list.length === 0 && !failed && <EmptyState icon="globe" text={inStatus.length === 0 ? bn.trips.empty : bn.trips.noMatch} />}
      {filter === "been" && total > 0 && <p className="mt-4 text-sm text-muted">💰 {bn.trips.total(formatTaka(total))}</p>}
      {(filter === "been" ? groupByYear(list) : [{ year: null, trips: list }]).map((g) => (
        <section key={g.year ?? "none"}>
          {filter === "been" && <h2 className="mt-6 border-b border-line pb-1 font-serif text-lg font-bold">{g.year === null ? bn.trips.noYear : bnNum(g.year)}</h2>}
          <ul className="mt-4 space-y-4">
            {g.trips.map((t) => card(t))}
          </ul>
        </section>
      ))}
    </>
  );
}

function Btn({ label, onClick, primary = false }: { label: string; onClick: () => void; primary?: boolean }) {
  return (
    <button type="button" onClick={onClick} className={`min-h-11 rounded-full px-4 text-sm ${primary ? "bg-btn-bg text-btn-tx" : "border border-line"}`}>
      {label}
    </button>
  );
}

function TripEditor({ trip, onDone }: { trip: TripWithId; onDone: () => void }) {
  const [note, setNote] = useState(trip.note);
  const [cost, setCost] = useState(trip.costTaka === undefined ? "" : String(trip.costTaka));
  const [day, setDay] = useState(trip.day ?? "");
  const [districts, setDistricts] = useState<string[]>(trip.districts);
  const [rating, setRating] = useState(trip.rating ?? 0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function save() {
    if (busy) return;
    const c = parseCost(cost);
    if (!c.ok) {
      setErr(bn.trips.costInvalid);
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      await (await getTripRepo()).update(trip.id, { note, districts, costTaka: c.value ?? null, ...(day && trip.status !== "wish" ? { day } : {}), ...(trip.status === "been" ? { rating: rating || null } : {}) });
      onDone();
    } catch {
      setErr(bn.trips.saveFailed);
      setBusy(false);
    }
  }
  return (
    <div className="mt-2 space-y-3">
      <DistrictField value={districts} onChange={setDistricts} />
      <label className="block text-sm">
        {trip.status === "been" ? bn.trips.costLabel : bn.trips.budgetLabel}
        <input inputMode="numeric" value={cost} onChange={(e) => setCost(e.target.value)} className={`${field} mt-1`} />
      </label>
      {trip.status !== "wish" && (
        <label className="block text-sm">
          {trip.status === "been" ? bn.trips.dayLabel : bn.trips.planDayLabel}
          <input type="date" value={day} onChange={(e) => setDay(e.target.value)} className={`${field} mt-1`} />
        </label>
      )}
      <label className="block text-sm">
        {bn.trips.noteLabel}
        <textarea value={note} maxLength={TRIP_NOTE_MAX} rows={4} onChange={(e) => setNote(e.target.value)} className={`${field} mt-1 font-serif`} />
      </label>
      {trip.status === "been" && <StarInput value={rating} onChange={setRating} />}
      {err && <p role="alert" className="text-accent-text">{err}</p>}
      <button type="button" onClick={() => void save()} aria-disabled={busy} className="min-h-11 rounded-full bg-btn-bg px-4 text-sm text-btn-tx aria-disabled:opacity-60">
        {bn.trips.save}
      </button>
    </div>
  );
}

function TripForm({ status, today, onAdded, onCancel }: { status: TripStatus; today: string; onAdded: () => void; onCancel: () => void }) {
  const [place, setPlace] = useState("");
  const [detail, setDetail] = useState("");
  const [districts, setDistricts] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const idRef = useRef<string>("");

  async function submit() {
    if (busy) return;
    if (!place.trim()) {
      setErr(bn.trips.placeRequired);
      return;
    }
    if (!idRef.current) idRef.current = newId(); // ব্যর্থ হলে একই id-তে retry ⇒ duplicate হয় না
    setBusy(true);
    setErr(null);
    try {
      await (await getTripRepo()).create({ id: idRef.current, place, note: detail, status, districts, ...(status === "been" ? { day: today } : {}) });
      idRef.current = "";
      setPlace("");
      setDetail("");
      setDistricts([]);
      onAdded();
    } catch {
      setErr(bn.trips.saveFailed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label={bn.trips.addTitle} className="rounded-2xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="mb-3 text-sm text-muted">🧭 {bn.trips.addTitle}</h2>
      <label className="mb-3 block text-sm">
        {bn.trips.placeLabel}
        <input value={place} maxLength={TRIP_PLACE_MAX} onChange={(e) => setPlace(e.target.value)} className={`${field} mt-1`} />
      </label>
      <label className="mb-3 block text-sm">
        {bn.trips.detailLabel}
        <textarea value={detail} maxLength={TRIP_NOTE_MAX} rows={3} onChange={(e) => setDetail(e.target.value)} className={`${field} mt-1 font-serif`} />
      </label>
      <div className="mb-3">
        <DistrictField value={districts} onChange={setDistricts} />
      </div>
      <p className="mb-3 text-sm text-muted">{bn.trips.addsTo(LABEL[status])}</p>
      {err && <p role="alert" className="mb-3 text-accent-text">{err}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={() => void submit()} aria-disabled={busy} className="min-h-11 rounded-full bg-btn-bg px-5 text-btn-tx aria-disabled:opacity-60">
          {busy ? bn.trips.adding : bn.trips.add}
        </button>
        <button type="button" onClick={onCancel} className="min-h-11 rounded-full border border-line px-5">
          {bn.ideas.cancel}
        </button>
      </div>
    </section>
  );
}

function DistrictField({ value, onChange }: { value: string[]; onChange: (ids: string[]) => void }) {
  return (
    <details className="text-sm">
      <summary className="flex min-h-11 cursor-pointer items-center">{bn.trips.districtsPick(bnNum(value.length))}</summary>
      <DistrictPicker value={value} onChange={onChange} />
    </details>
  );
}

function BulkDistricts({ visited, onAdd }: { visited: ReadonlySet<string>; onAdd: (ids: string[]) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [ids, setIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function save() {
    if (busy || ids.length === 0) return;
    setBusy(true);
    setFailed(false);
    try {
      await onAdd(ids);
      setIds([]);
      setOpen(false);
    } catch {
      setFailed(true); // বাছাই থাকে; আবার চাপলে বাকিগুলো যোগ হয়
    } finally {
      setBusy(false);
    }
  }
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-3 min-h-11 rounded-full border border-line px-4 text-sm">
        🗺️ {bn.trips.bulkBtn}
      </button>
    );
  return (
    <section aria-label={bn.trips.bulkBtn} className="mt-3 space-y-3 rounded-2xl border border-line bg-surface p-4 shadow-sm">
      <p className="text-sm text-muted">{bn.trips.bulkHint}</p>
      <DistrictPicker value={ids} onChange={setIds} locked={visited} />
      {failed && <p role="alert" className="text-accent-text">{bn.trips.saveFailed}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={() => void save()} aria-disabled={busy || ids.length === 0} className="min-h-11 rounded-full bg-btn-bg px-4 text-sm text-btn-tx aria-disabled:opacity-60">
          {busy ? bn.trips.adding : bn.trips.bulkAdd(bnNum(ids.length))}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="min-h-11 rounded-full border border-line px-4 text-sm">
          {bn.ideas.cancel}
        </button>
      </div>
    </section>
  );
}
