"use client";

// আজ কী শিখলাম: ওপরে ছোট নোট, নিচে সপ্তাহ/মাস ধরে দিন-অনুযায়ী তালিকা। সংরক্ষণ ideaRepo দিয়ে (type "learned")।
import { useEffect, useRef, useState, type FormEvent } from "react";
import { IdeaTextSchema, type IdeaWithId } from "@/data/ideaRepo";
import { getIdeaRepo } from "@/data/ideaRepo.wire";
import { listLearned } from "@/data/learnedRepo.client";
import { EmptyState } from "@/components/ui/EmptyState";
import { bn } from "@/i18n/bn";
import { dayKey, formatMonthName } from "@/lib/datetime";
import { IDEA_TEXT_MAX } from "@/lib/idea";
import { newId } from "@/lib/id";
import { inRange, monthRange, weekRange } from "@/lib/week";
import { ConfirmButton } from "../ConfirmButton";
import { useSiteTimezone } from "../SiteSettingsProvider";

const bnNum = (n: number) => n.toLocaleString("bn-BD", { useGrouping: false });
const dayText = (k: string) => `${bnNum(Number(k.slice(8, 10)))} ${bn.diary.months[Number(k.slice(5, 7)) - 1]}`;

const area = "w-full rounded-xl border border-line bg-surface p-3 text-base";
const ghost = "min-h-11 rounded-full border border-line px-4 text-sm disabled:opacity-50";
const quiet = "min-h-11 rounded-full px-3 text-sm text-muted hover:bg-line disabled:opacity-50";
const primary = "min-h-11 rounded-full bg-btn-bg px-6 text-sm font-semibold text-btn-tx shadow-sm disabled:opacity-40";
const nav = "flex size-11 items-center justify-center rounded-full text-2xl text-accent-text hover:bg-line disabled:opacity-30";
const tab = "min-h-11 flex-1 rounded-full text-base transition-colors";

type Period = "week" | "month";

export function LearnedView() {
  const t = bn.learned;
  const tz = useSiteTimezone();
  const [today] = useState(() => dayKey(Date.now(), tz));
  const [items, setItems] = useState<IdeaWithId[] | undefined>();
  const [failed, setFailed] = useState(false);
  const [tick, setTick] = useState(0);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [period, setPeriod] = useState<Period>("week");
  const [offset, setOffset] = useState(0);
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const idRef = useRef(""); // retry/double-tap-এ একই id ⇒ দ্বিতীয় নোট হয় না

  useEffect(() => {
    let dead = false;
    listLearned()
      .then((l) => {
        if (dead) return;
        setItems(l);
        setFailed(false);
      })
      .catch(() => {
        if (!dead) setFailed(true);
      });
    return () => {
      dead = true;
    };
  }, [tick]);

  async function run(job: () => Promise<void>, failText: string) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await job();
    } catch {
      setError(failText);
    }
    setBusy(false);
  }

  function add(e: FormEvent) {
    e.preventDefault();
    const v = IdeaTextSchema.safeParse(text);
    if (!v.success) {
      setError(t.invalid);
      return;
    }
    const sent = text;
    void run(async () => {
      idRef.current ||= newId();
      const repo = await getIdeaRepo();
      let saved = await repo.create({ id: idRef.current, text: v.data, type: "learned" });
      // আগের চেষ্টা আসলে সেভ হয়ে থাকলে ও লেখা বদলে থাকলে নতুন লেখাটাই রাখা হয়
      if (saved.text !== v.data) saved = await repo.update(saved.id, { text: v.data });
      idRef.current = "";
      setText((cur) => (cur === sent ? "" : cur));
      setItems((l) => l && [saved, ...l.filter((x) => x.id !== saved.id)]);
      setOffset(0);
    }, t.saveFailed);
  }

  function saveEdit() {
    if (!editing) return;
    const v = IdeaTextSchema.safeParse(editing.text);
    if (!v.success) {
      setError(t.invalid);
      return;
    }
    void run(async () => {
      const next = await (await getIdeaRepo()).update(editing.id, { text: v.data });
      setItems((l) => l?.map((x) => (x.id === next.id ? next : x)));
      setEditing(null);
    }, t.saveFailed);
  }

  function remove(id: string) {
    void run(async () => {
      await (await getIdeaRepo()).delete(id);
      setItems((l) => l?.filter((x) => x.id !== id));
    }, t.deleteFailed);
  }

  const range = period === "week" ? weekRange(today, offset) : monthRange(today, offset);
  const label =
    period === "week"
      ? `${dayText(range.from)} – ${dayText(range.to)} ${bnNum(Number(range.to.slice(0, 4)))}`
      : `${formatMonthName(Number(range.from.slice(5, 7)))} ${bnNum(Number(range.from.slice(0, 4)))}`;
  const days = new Map<string, IdeaWithId[]>();
  for (const it of items ?? []) {
    const k = dayKey(it.createdAt, tz);
    if (inRange(k, range.from, range.to)) days.set(k, [...(days.get(k) ?? []), it]);
  }
  const count = [...days.values()].reduce((n, l) => n + l.length, 0);

  return (
    <>
      <form onSubmit={add} className="rounded-3xl border border-line bg-surface p-3 shadow-sm focus-within:border-btn-bg">
        <textarea
          rows={3}
          value={text}
          maxLength={IDEA_TEXT_MAX}
          onChange={(e) => setText(e.target.value)}
          placeholder={t.placeholder}
          aria-label={t.title}
          className="w-full resize-none bg-transparent px-2 py-1 font-serif text-lg leading-relaxed outline-none focus-visible:outline-none"
        />
        <div className="flex justify-end border-t border-line pt-3">
          <button type="submit" disabled={busy || text.trim() === ""} className={primary}>
            {t.save}
          </button>
        </div>
      </form>
      {error && (
        <p role="alert" className="mt-2 text-sm text-accent-text">
          {error}
        </p>
      )}

      <div className="mt-7 flex gap-1 rounded-full border border-line bg-surface p-1">
        {(["week", "month"] as const).map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={period === p}
            onClick={() => {
              setPeriod(p);
              setOffset(0);
            }}
            className={`${tab} ${period === p ? "bg-btn-bg font-semibold text-btn-tx shadow-sm" : "text-muted hover:bg-line"}`}
          >
            {t[p]}
          </button>
        ))}
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <button type="button" aria-label={t.prev} onClick={() => setOffset((o) => o - 1)} className={nav}>
          ‹
        </button>
        <p className="text-center font-serif text-base font-semibold" aria-live="polite">
          {label}
          {count > 0 && <span className="block font-sans text-sm font-normal text-muted">{t.count(bnNum(count))}</span>}
        </p>
        <button type="button" aria-label={t.next} disabled={offset >= 0} onClick={() => setOffset((o) => Math.min(0, o + 1))} className={nav}>
          ›
        </button>
      </div>

      {failed && (
        <div role="alert" className="mt-4">
          <p className="mb-2 text-accent-text">{t.loadFailed}</p>
          <button type="button" onClick={() => setTick((n) => n + 1)} className={ghost}>
            {t.retry}
          </button>
        </div>
      )}
      {!items && !failed && <p className="mt-4 text-muted">{t.loading}</p>}
      {items && count === 0 && <EmptyState icon="idea" text={t.empty} />}
      {[...days].map(([day, list]) => (
        <section key={day} className="mt-6" aria-label={dayText(day)}>
          <h2 className="mb-3 flex items-center gap-3 text-sm font-semibold text-accent-text">
            {day === today ? `${t.today} · ${dayText(day)}` : dayText(day)}
            <span aria-hidden className="h-px flex-1 bg-line" />
          </h2>
          <ul className="space-y-3">
            {list.map((it) => (
              <li key={it.id} className="rounded-2xl border border-line border-l-4 border-l-btn-bg bg-surface p-4 shadow-sm">
                {editing?.id === it.id ? (
                  <>
                    <textarea
                      rows={4}
                      value={editing.text}
                      maxLength={IDEA_TEXT_MAX}
                      onChange={(e) => setEditing({ id: it.id, text: e.target.value })}
                      aria-label={t.edit}
                      className={area}
                    />
                    <div className="mt-2 flex gap-2">
                      <button type="button" disabled={busy} onClick={saveEdit} className={primary}>
                        {t.save}
                      </button>
                      <button type="button" disabled={busy} onClick={() => setEditing(null)} className={ghost}>
                        {t.cancel}
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    {it.title && <h3 className="mb-1 font-serif text-lg font-bold">{it.title}</h3>}
                    <p className="whitespace-pre-wrap break-words font-serif text-lg leading-relaxed">{it.text}</p>
                    <div className="mt-2 flex flex-wrap justify-end gap-1">
                      <button type="button" disabled={busy} onClick={() => setEditing({ id: it.id, text: it.text })} className={quiet}>
                        {t.edit}
                      </button>
                      <ConfirmButton label={t.delete} question={t.confirmDelete} onConfirm={() => remove(it.id)} disabled={busy} className={quiet} />
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
