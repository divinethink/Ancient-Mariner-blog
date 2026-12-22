"use client";

// দিনলিপি-এডিটরের হেডারের বোতাম: এই লেখার থিম আর কে দেখতে পারবে (ব্যক্তিগত/প্রকাশিত)।
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/icons";
import { getPostRepo } from "@/data/postRepo.wire";
import type { PostRepo } from "@/data/postRepo";
import { snapshotOnPublish } from "@/data/revisionHooks";
import { bn } from "@/i18n/bn";
import { diaryVisOf, diaryVisPatch, type DiaryVis } from "@/lib/diary";
import type { DiaryTheme } from "@/lib/diaryLook";
import { DiarySheet } from "../../../diary/DiarySheet";
import { ThemePicker } from "../../../diary/ThemePicker";
import { useDiaryLook } from "../../../diary/useDiaryLook";
import type { PubInfo } from "./useRemoteSync";

type Props = {
  postId: string;
  published: boolean;
  currentWords: () => Promise<number>;
  write: (action: (repo: PostRepo) => Promise<PubInfo | null>, affectsSite: boolean) => Promise<boolean>;
};

export function DiaryControls({ postId, published, currentWords, write }: Props) {
  const { look } = useDiaryLook();
  const [meta, setMeta] = useState<{ visibility: string; theme?: DiaryTheme } | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let dead = false;
    getPostRepo()
      .then((r) => r.get(postId))
      .then((p) => {
        if (!dead && p) setMeta({ visibility: p.visibility, theme: p.diaryTheme });
      })
      .catch(() => undefined); // পড়া না গেলে সারিটা দেখানো হয় না; লেখা চলে আগের মতোই
    return () => {
      dead = true;
    };
  }, [postId]);

  if (!meta) return null;
  const vis: DiaryVis = diaryVisOf({ status: published ? "published" : "draft", visibility: meta.visibility });
  const theme = meta.theme ?? look.theme;

  async function changeVis(next: DiaryVis) {
    if (busy || next === vis || !confirm(next === "public" ? bn.diary.confirmPublic : bn.diary.confirmPrivate)) return;
    setBusy(true);
    const ok = await write(async (repo) => {
      await repo.applyDraft(postId, await currentWords());
      await repo.update(postId, next === "public" ? { ...diaryVisPatch(next), diaryTheme: theme } : diaryVisPatch(next));
      if (next === "public") await snapshotOnPublish(postId).catch(() => undefined);
      return { status: diaryVisPatch(next).status, hasUnpublished: false };
    }, true);
    if (ok) setMeta({ visibility: next, theme: next === "public" ? theme : meta!.theme });
    setBusy(false);
  }

  async function changeTheme(next: DiaryTheme | null) {
    if (busy) return;
    setBusy(true);
    const ok = await write(async (repo) => {
      await repo.update(postId, { diaryTheme: next });
      return null;
    }, vis === "public");
    if (ok) {
      setMeta({ visibility: meta!.visibility, theme: next ?? undefined });
      setOpen(false);
    }
    setBusy(false);
  }

  const isPublic = vis === "public";
  const visName = isPublic ? bn.diary.visPublic : bn.diary.visPrivate;
  return (
    <>
      <button type="button" disabled={busy} onClick={() => setOpen(true)} className="flex h-11 shrink-0 items-center rounded-full border border-line bg-surface px-3.5 text-sm font-semibold shadow-sm disabled:opacity-50">
        {bn.diary.entryTheme}
      </button>
      {/* এক বোতামে দুটোই; রঙিনটা বর্তমান অবস্থা, চাপলে নিশ্চিত করে বদলায় */}
      <button
        type="button"
        disabled={busy}
        aria-label={`${bn.diary.visLabel}: ${visName}`}
        title={visName}
        onClick={() => void changeVis(isPublic ? "private" : "public")}
        className="flex h-11 shrink-0 items-center gap-0.5 rounded-full border border-line bg-surface p-1 shadow-sm disabled:opacity-50"
      >
        {(["private", "public"] as const).map((v) => (
          <span key={v} aria-hidden className={`flex size-[34px] items-center justify-center rounded-full ${vis === v ? "bg-btn-bg text-btn-tx shadow" : "text-muted"}`}>
            <Icon name={v === "public" ? "globe" : "lock"} size={18} />
          </span>
        ))}
      </button>
      {/* হেডারের backdrop-blur fixed শিটকে আটকে ফেলে, তাই body-তে */}
      {open &&
        createPortal(
          <DiarySheet title={bn.diary.entryThemeTitle} closeLabel={bn.diary.look.close} onClose={() => setOpen(false)}>
            <ThemePicker label={bn.diary.entryThemeTitle} value={theme} onChange={(t) => void changeTheme(t)} />
            <button type="button" disabled={busy || !meta.theme} onClick={() => void changeTheme(null)} className="min-h-11 w-full rounded-full border border-line font-medium disabled:opacity-50">
              {bn.diary.siteTheme}
            </button>
          </DiarySheet>,
          document.body,
        )}
    </>
  );
}
