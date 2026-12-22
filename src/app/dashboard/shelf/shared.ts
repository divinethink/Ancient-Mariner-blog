import { bn } from "@/i18n/bn";
import type { BookStatus } from "@/lib/enums";

export const bnNum = (n: number) => n.toLocaleString("bn-BD", { useGrouping: false });
export const field = "min-h-11 w-full rounded-xl border border-line bg-surface p-3 text-base";
export const pill = "min-h-11 rounded-full border border-line px-4 text-sm";
export const primaryPill = "min-h-11 rounded-full bg-btn-bg px-5 text-sm text-btn-tx aria-disabled:opacity-60";
export const STATUS_LABEL: Record<BookStatus, string> = {
  wishlist: bn.shelf.wishlist,
  reading: bn.shelf.reading,
  finished: bn.shelf.finished,
  paused: bn.shelf.paused,
};
