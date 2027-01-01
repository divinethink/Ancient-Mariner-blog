"use client";

import { useState } from "react";
import type { BookWithId } from "@/data/bookRepo";
import { getBookRepo } from "@/data/bookRepo.wire";
import type { PlanItemWithId } from "@/data/planRepo";
import { getPlanRepo } from "@/data/planRepo.wire";
import { syncPublicTravel } from "@/data/publicSync";
import type { TripWithId } from "@/data/tripRepo";
import { getTripRepo } from "@/data/tripRepo.wire";
import { Icon } from "@/components/icons";
import { Segmented } from "@/components/ui/Segmented";
import { bn } from "@/i18n/bn";
import { newId } from "@/lib/id";
import { PLAN_COUNT_MAX, PLAN_LINE_MAX, PLAN_NOTE_MAX, PLAN_TITLE_MAX, type Quarter } from "@/lib/plan";
import { DiarySheet } from "../diary/DiarySheet";
import { SourcePicker, type Pick } from "./SourcePicker";
import { field, num, primary, type SectionInfo } from "./shared";

type Props = {
  year: number;
  /** না দিলে নতুন লক্ষ্য */
  item?: PlanItemWithId;
  sections: SectionInfo[];
  defaultSection: string;
  /** পাতায় বাছা ত্রৈমাসিক; null = মোট */
  defaultQuarter: Quarter | null;
  books: readonly BookWithId[];
  trips: readonly TripWithId[];
  /** এই বছরে আগেই সংযুক্ত বই/ভ্রমণ */
  taken: ReadonlySet<string>;
  onClose: () => void;
  onSaved: (section: string) => void;
};

/** বাংলা বা ইংরেজি অঙ্ক; খালি = null, ভুল = undefined */
function parseCount(text: string, min: number): number | null | undefined {
  const t = text.trim().replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d)));
  if (t === "") return null;
  const n = Number(t);
  return /^\d+$/.test(t) && n >= min && n <= PLAN_COUNT_MAX ? n : undefined;
}

/** লক্ষ্য যোগ ও সম্পাদনার শিট। নতুন লক্ষ্যের id আগে বানানো — দুবার চাপলেও একটাই */
export function ItemSheet({ year, item, sections, defaultSection, defaultQuarter, books, trips, taken, onClose, onSaved }: Props) {
  const t = bn.plan;
  const [id] = useState(() => item?.id ?? newId());
  const [section, setSection] = useState(item?.section ?? defaultSection);
  const [title, setTitle] = useState(item?.title ?? "");
  const [why, setWhy] = useState(item?.why ?? "");
  const [nextStep, setNextStep] = useState(item?.nextStep ?? "");
  const [note, setNote] = useState(item?.note ?? "");
  const [quarter, setQuarter] = useState<Quarter | null>(item ? (item.quarter ?? null) : defaultQuarter);
  const [target, setTarget] = useState(item?.targetCount ? num(item.targetCount) : "");
  const [done, setDone] = useState(item?.doneCount ? num(item.doneCount) : "");
  const [busy, setBusy] = useState(false);
  /** নতুন লক্ষ্যে শুরুতে শুধু নাম; বাকি ঘর "আরও"-তে */
  const [more, setMore] = useState(Boolean(item));
  const [error, setError] = useState("");
  const linked = Boolean(item?.bookId || item?.tripId);
  const [plain, setPlain] = useState(false);
  const [query, setQuery] = useState("");
  const [pick, setPick] = useState<Pick | null>(null);
  // নতুন বই/ভ্রমণের id আগে বানানো — আবার চাপলে দুটো হয় না
  const [newSourceId] = useState(() => newId());
  const source = section === "book" || section === "travel" ? section : null;
  const linking = !item && source !== null && !plain;

  async function save() {
    if (busy) return;
    if (linking && !pick) return setError(t.needPick);
    if (!linked && !linking && title.trim() === "") return setError(t.needTitle);
    const targetCount = linking ? null : parseCount(target, 1);
    const doneCount = linking ? null : parseCount(done, 0);
    if (targetCount === undefined || doneCount === undefined) {
      setMore(true);
      return setError(t.badCount);
    }
    setBusy(true);
    setError("");
    try {
      const repo = await getPlanRepo();
      if (!item) {
        let link: { bookId?: string; tripId?: string } = {};
        if (linking && pick) {
          if (source === "book") {
            if (pick.isNew) await (await getBookRepo()).create({ id: pick.id, title: pick.name, status: "wishlist" });
            link = { bookId: pick.id };
          } else {
            if (pick.isNew) {
              const tripRepo = await getTripRepo();
              await tripRepo.create({ id: pick.id, place: pick.name, status: "wish" });
              await syncPublicTravel(await tripRepo.list());
            }
            link = { tripId: pick.id };
          }
        }
        const fields = { why, nextStep, note, quarter: quarter ?? undefined, ...link };
        await repo.createItem({ id, year, section, title: linking ? "" : title, ...fields, ...(linking ? {} : { targetCount: targetCount ?? undefined }) });
      }
      // নতুন হলেও আবার লেখা হয়: আগের আধা-সফল চেষ্টার ডক থাকলে শেষের লেখাটাই থাকে
      const own = linked || linking ? {} : { title, targetCount, doneCount: doneCount ?? 0 };
      await repo.updateItem(id, { section, why, nextStep, note, quarter, ...own });
      onSaved(section);
    } catch {
      setError(t.saveFailed);
      setBusy(false);
    }
  }

  const text = (label: string, value: string, set: (v: string) => void, max: number) => (
    <label className="block text-sm">
      {label}
      <input value={value} maxLength={max} onChange={(e) => set(e.target.value)} className={`${field} mt-1`} />
    </label>
  );

  return (
    <DiarySheet
      title={item ? t.editItem : t.newItem}
      closeLabel={bn.ideas.close}
      onClose={onClose}
      busy={busy}
      footer={
        <>
              {error && (
                <p role="alert" className="text-sm text-accent-text">
                  {error}
                </p>
              )}
              <button type="button" disabled={busy} onClick={() => void save()} className={primary}>
                {busy ? t.saving : t.save}
              </button>
        </>
      }
    >
      {!linked && (
        <label className="block text-sm">
          {t.fieldSection}
          <select
            value={section}
            onChange={(e) => {
              setSection(e.target.value);
              setPick(null);
              setQuery("");
            }}
            className={`${field} mt-1`}
          >
            {sections.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {!item && source && (
        <Segmented
          label={t.linkMode.label}
          value={plain ? "plain" : "source"}
          options={[
            { value: "source", label: t.linkMode[source] },
            { value: "plain", label: t.linkMode.plain },
          ]}
          onChange={(v) => setPlain(v === "plain")}
        />
      )}
      {linking && source && (
        <SourcePicker
          kind={source}
          choices={source === "book" ? books.map((b) => ({ id: b.id, name: b.title })) : trips.map((x) => ({ id: x.id, name: x.place }))}
          taken={taken}
          query={query}
          onQuery={setQuery}
          pick={pick}
          onPick={(c) => setPick(c ? { ...c, isNew: false } : null)}
          onAddNew={() => setPick({ id: newSourceId, name: query.trim(), isNew: true })}
        />
      )}
      {!linked && !linking && text(t.fieldTitle, title, setTitle, PLAN_TITLE_MAX)}
      <button
        type="button"
        aria-expanded={more}
        onClick={() => setMore(!more)}
        className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-line px-4 text-sm text-accent-text"
      >
        <span className="text-left">{more ? t.less : quarter === null ? t.moreFields : t.moreWithQuarter(t.quarterShort[quarter - 1])}</span>
        <Icon name="chevron" size={18} className={more ? "-rotate-90" : "rotate-90"} />
      </button>
      {more && (
        <>
      {text(t.fieldWhy, why, setWhy, PLAN_LINE_MAX)}
      {text(t.fieldNext, nextStep, setNextStep, PLAN_LINE_MAX)}
      <label className="block text-sm">
        {t.fieldQuarter}
        <select
          value={quarter ?? ""}
          onChange={(e) => setQuarter(e.target.value === "" ? null : (Number(e.target.value) as Quarter))}
          className={`${field} mt-1`}
        >
          <option value="">{t.wholeYear}</option>
          {([1, 2, 3, 4] as const).map((q) => (
            <option key={q} value={q}>
              {t.quarterShort[q - 1]} ({t.quarterMonths[q - 1]})
            </option>
          ))}
        </select>
      </label>
      <div className={linked || linking ? "hidden" : "grid grid-cols-2 gap-2"}>
        <label className="block text-sm">
          {t.fieldTarget}
          <input value={target} inputMode="numeric" maxLength={4} onChange={(e) => setTarget(e.target.value)} className={`${field} mt-1`} />
        </label>
        <label className="block text-sm">
          {t.fieldDone}
          <input value={done} inputMode="numeric" maxLength={4} onChange={(e) => setDone(e.target.value)} className={`${field} mt-1`} />
        </label>
      </div>
      <label className="block text-sm">
        {t.fieldNote}
        <textarea value={note} rows={3} maxLength={PLAN_NOTE_MAX} onChange={(e) => setNote(e.target.value)} className={`${field} mt-1`} />
      </label>
        </>
      )}
    </DiarySheet>
  );
}
