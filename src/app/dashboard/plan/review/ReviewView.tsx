"use client";

import { useEffect, useState } from "react";
import { getBookRepo } from "@/data/bookRepo.wire";
import type { Plan, PlanReviewInput } from "@/data/planRepo";
import { getPlanRepo } from "@/data/planRepo.wire";
import { carryToNextYear } from "@/data/planCarry";
import { getTripRepo } from "@/data/tripRepo.wire";
import { bn } from "@/i18n/bn";
import { PLAN_NOTE_MAX, PLAN_YEAR_MAX, carriedIds, resolveItem, type Quarter } from "@/lib/plan";
import { chip, field, num, primary, tally, type Row } from "../shared";

type Choice = "quarter" | "year" | "drop";
type Data = { items: Row[]; carried: Set<string>; custom: Plan["customSections"] };

const EMPTY: PlanReviewInput = { good: "", blocked: "", next: "" };

/** ত্রৈমাসিক পর্যালোচনা। বাছাইগুলো সেভ চাপলে তবেই কাজে লাগে; দুবার সেভেও কপি একটাই */
export function ReviewView({ year, quarter }: { year: number; quarter: Quarter }) {
  const t = bn.plan.review;
  const [data, setData] = useState<Data | null>(null);
  const [text, setText] = useState<PlanReviewInput>(EMPTY);
  const [choices, setChoices] = useState<Record<string, Choice>>({});
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  // লেখার ঘর শুধু প্রথমবার ভরে — তালিকা নতুন করে আনলে টাইপ করা লেখা থাকে
  useEffect(() => {
    let dead = false;
    getPlanRepo()
      .then((r) => r.listReviews(year))
      .then((list) => {
        const own = list.find((x) => x.quarter === quarter);
        if (!dead && own) setText({ good: own.good, blocked: own.blocked, next: own.next });
        if (!dead) setVersion((v) => v || 1);
      })
      .catch(() => !dead && setFailed(true));
    return () => {
      dead = true;
    };
  }, [year, quarter, attempt]);

  useEffect(() => {
    if (version === 0) return;
    let dead = false;
    getPlanRepo()
      .then((r) =>
        Promise.all([
          r.getPlan(year),
          r.listItems(year),
          year < PLAN_YEAR_MAX ? r.listItems(year + 1) : Promise.resolve([]),
          getBookRepo().then((b) => b.list()),
          getTripRepo().then((x) => x.list()),
        ]),
      )
      .then(([plan, items, later, books, trips]) => {
        if (dead) return;
        const own = items.filter((i) => i.quarter === quarter).map((i) => resolveItem(i, books, trips));
        setData({
          items: own,
          carried: carriedIds(own, later),
          custom: plan?.customSections ?? [],
        });
      })
      .catch(() => !dead && setFailed(true));
    return () => {
      dead = true;
    };
  }, [year, quarter, version]);

  const pending = (data?.items ?? []).filter((i) => !i.missing && (i.status === "pending" || i.status === "doing"));
  const count = tally(data?.items ?? []);
  const options: Choice[] = [
    ...(quarter < 4 ? (["quarter"] as const) : []),
    ...(year < PLAN_YEAR_MAX ? (["year"] as const) : []),
    "drop",
  ];

  async function save() {
    if (busy || !data) return;
    setBusy(true);
    setMessage(null);
    try {
      const repo = await getPlanRepo();
      for (const item of pending) {
        const choice = choices[item.id];
        if (choice === "quarter") await repo.updateItem(item.id, { quarter: (quarter + 1) as Quarter });
        else if (choice === "drop") await repo.updateItem(item.id, { status: "dropped" });
      }
      await carryToNextYear(repo, year, pending.filter((i) => choices[i.id] === "year"), data.custom);
      // সবশেষে, যাতে মাঝপথে ব্যর্থ হলে হোমের কার্ড থেকে যায়
      await repo.saveReview(year, quarter, text);
      setChoices({});
      setMessage({ ok: true, text: t.saved });
    } catch {
      setMessage({ ok: false, text: bn.plan.saveFailed });
    }
    setVersion((v) => v + 1);
    setBusy(false);
  }

  return (
    <>
      <h1 className="font-serif text-3xl font-bold">{t.title}</h1>
      <p className="text-sm text-muted">
        {bn.plan.quarterMonths[quarter - 1]} {num(year)}
        {count.total > 0 ? ` · ${bn.plan.doneOf(num(count.total), num(count.done))}` : ""}
      </p>

      {failed && (
        <div role="alert" className="mt-4 rounded-2xl border border-line p-4">
          <p>{bn.plan.loadFailed}</p>
          <button
            type="button"
            onClick={() => {
              setFailed(false);
              if (version === 0) setAttempt((a) => a + 1);
              else setVersion((v) => v + 1);
            }}
            className={`${chip} mt-2`}
          >
            {bn.ideas.retry}
          </button>
        </div>
      )}

      {!data ? (
        !failed && <p role="status" className="mt-4 text-muted">{bn.plan.loading}</p>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
          className="mt-4 space-y-4"
        >
          <h2 className="font-serif text-xl font-bold">{t.pendingTitle}</h2>
          {pending.length === 0 && <p className="text-sm text-muted">{t.nothingPending}</p>}
          {pending.map((i) => {
            const carried = data.carried.has(i.id);
            const picked = choices[i.id] ?? (carried ? "year" : undefined);
            return (
              <div key={i.id} role="group" aria-label={i.title} className="rounded-2xl border border-line bg-surface p-4">
                <p className="mb-3 break-words font-semibold">{i.title || bn.plan.linked}</p>
                <div className="flex gap-2">
                  {options.map((o) => (
                    <button
                      key={o}
                      type="button"
                      aria-pressed={picked === o}
                      disabled={busy || carried}
                      onClick={() =>
                        setChoices((c) => {
                          const rest = { ...c };
                          delete rest[i.id];
                          return c[i.id] === o ? rest : { ...rest, [i.id]: o };
                        })
                      }
                      className={`min-h-11 flex-1 rounded-2xl border border-line px-2 text-sm ${picked === o ? "bg-btn-bg font-semibold text-btn-tx" : ""}`}
                    >
                      {t.choice[o]}
                    </button>
                  ))}
                </div>
                {carried && <p className="mt-2 text-xs text-muted">{t.carried(num(year + 1))}</p>}
              </div>
            );
          })}

          {(["good", "blocked", "next"] as const).map((k) => (
            <label key={k} className="block">
              <span className="mb-1 block font-semibold">{t.fields[k]}</span>
              <textarea
                rows={4}
                maxLength={PLAN_NOTE_MAX}
                value={text[k]}
                onChange={(e) => setText((v) => ({ ...v, [k]: e.target.value }))}
                className={field}
              />
            </label>
          ))}

          {message && (
            <p role={message.ok ? "status" : "alert"} className="text-sm text-accent-text">
              {message.text}
            </p>
          )}
          <button type="submit" disabled={busy} className={primary}>
            {busy ? bn.plan.saving : t.save}
          </button>
        </form>
      )}
    </>
  );
}
