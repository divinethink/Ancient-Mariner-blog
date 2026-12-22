"use client";

// সব দিনলিপি: নতুন তারিখ আগে, মাস ধরে ভাগ করা; ২০টি করে আসে।
import { useCallback, useEffect, useRef, useState } from "react";
import type { PostWithId } from "@/data/postRepo";
import { getPostRepo } from "@/data/postRepo.wire";
import { triggerSiteRebuild } from "@/data/rebuildClient";
import { bn } from "@/i18n/bn";
import { diaryVisOf, diaryVisPatch, monthOf } from "@/lib/diary";
import { useSiteTimezone } from "../../SiteSettingsProvider";
import { EntryList } from "../DiaryView";
import { useDiaryLook } from "../useDiaryLook";

const monthLabel = (ym: string) =>
  `${bn.diary.months[Number(ym.slice(5, 7)) - 1]} ${Number(ym.slice(0, 4)).toLocaleString("bn-BD", { useGrouping: false })}`;

export function AllDiaries() {
  const tz = useSiteTimezone();
  const { look } = useDiaryLook();
  const [items, setItems] = useState<PostWithId[]>([]);
  const [next, setNext] = useState<unknown>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [visErr, setVisErr] = useState(false);
  const loading = useRef(false);
  const started = useRef(false);

  const fetchPage = useCallback(async (cursor: unknown) => {
    if (loading.current) return; // double-tap-এ একই ভাগ দুবার নয়
    loading.current = true;
    try {
      const page = await (await getPostRepo()).listDiaryPage(cursor);
      setItems((old) => [...old, ...page.items.filter((p) => !old.some((o) => o.id === p.id))]);
      setNext(page.next);
      setState("ready");
    } catch {
      setState("failed");
    } finally {
      loading.current = false;
    }
  }, []);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void Promise.resolve().then(() => fetchPage(null));
  }, [fetchPage]);

  async function toggle(p: PostWithId) {
    if (busyId) return;
    const to = diaryVisOf(p) === "public" ? "private" : "public";
    if (!confirm(to === "public" ? bn.diary.confirmPublic : bn.diary.confirmPrivate)) return;
    setBusyId(p.id);
    setVisErr(false);
    try {
      const repo = await getPostRepo();
      if (to === "private") await repo.applyDraft(p.id, p.wordCount);
      await repo.update(p.id, to === "public" ? { ...diaryVisPatch(to), diaryTheme: p.diaryTheme ?? look.theme } : diaryVisPatch(to));
      void triggerSiteRebuild();
      const fresh = await repo.get(p.id);
      if (fresh) setItems((old) => old.map((o) => (o.id === p.id ? fresh : o)));
    } catch {
      setVisErr(true);
    } finally {
      setBusyId(null);
    }
  }

  const months = [...new Set(items.map((p) => monthOf(p.date ?? "")))];

  return (
    <div className="space-y-6">
      {months.map((m) => (
        <section key={m} aria-label={monthLabel(m)}>
          <h2 className="mb-3 border-b border-line pb-1 font-serif text-lg font-bold">{monthLabel(m)}</h2>
          <EntryList items={items.filter((p) => monthOf(p.date ?? "") === m)} look={look} tz={tz} busyId={busyId} onToggle={(p) => void toggle(p)} />
        </section>
      ))}
      {visErr && (
        <p role="alert" className="text-sm text-accent-text">
          {bn.diary.visFailed}
        </p>
      )}
      {state === "loading" ? (
        <p role="status" className="text-sm text-muted">
          {bn.diary.loading}
        </p>
      ) : state === "failed" ? (
        <p role="alert" className="text-sm text-accent-text">
          {bn.diary.loadFailed}{" "}
          <button
            type="button"
            className="min-h-11 underline"
            onClick={() => {
              setState("loading");
              void fetchPage(next);
            }}
          >
            {bn.diary.retry}
          </button>
        </p>
      ) : next ? (
        <button
          type="button"
          className="min-h-12 w-full rounded-full border border-line font-semibold"
          onClick={() => {
            setState("loading");
            void fetchPage(next);
          }}
        >
          {bn.diary.all.more}
        </button>
      ) : items.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">{bn.diary.all.empty}</p>
      ) : null}
    </div>
  );
}
