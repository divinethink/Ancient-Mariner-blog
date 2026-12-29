"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { bn } from "@/i18n/bn";
import { ImagePickerSheet } from "../posts/[postId]/edit/ImagePickerSheet";
import { useCoverUrls } from "./useCoverUrls";

type Props = { value: string | null; disabled: boolean; onChange: (id: string | null) => void };

/** নতুন বইয়ের মলাট: ক্যাটাগরি-ঘরের সমান উচ্চতার সাদামাটা বোতাম (বেশিরভাগ বইয়ে লাগে না)। ছবি থাকলে পাশে ✕ */
export function CoverTile({ value, disabled, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const src = useCoverUrls(value ? [value] : []).get(value ?? "");
  return (
    <div className="flex shrink-0 items-stretch gap-1">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={value ? bn.shelf.cover.change : bn.shelf.cover.choose}
        disabled={disabled}
        onClick={() => setOpen(true)}
        className="flex min-h-12 items-center gap-2 rounded-xl border border-line bg-surface px-3 text-base text-muted"
      >
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt="" className="h-8 w-6 rounded-sm object-cover" />
        ) : (
          <Icon name={value ? "check" : "image"} size={18} />
        )}
        {bn.shelf.coverShort}
      </button>
      {value && (
        <button type="button" aria-label={bn.shelf.cover.remove} disabled={disabled} onClick={() => onChange(null)} className="flex w-11 items-center justify-center text-muted">
          <Icon name="close" size={16} />
        </button>
      )}
      {open && <ImagePickerSheet hint={bn.shelf.cover.hint} onClose={() => setOpen(false)} onPick={(m) => onChange(m.id)} />}
    </div>
  );
}
