// firestore.rules.tpl-এর placeholder বসানো (Arch §৪, §৯); বাকি placeholder থাকলে বা uid ফাঁকা হলে ব্যর্থ
import {
  BOOK_STATUS,
  BOOK_VISIBILITY,
  SPECIAL_DAY_KIND,
  TRIP_STATUS,
  PLAN_STATUS,
  PLAN_RENAMABLE,
  PLAN_HIDEABLE,
  CHAPTER_STATUS,
  CHAPTER_VISIBILITY,
  MEDIA_DELIVERY,
  MEDIA_TYPE,
  MEDIA_VISIBILITY,
  PAGE_STATUS,
  POST_STATUS,
  POST_VISIBILITY,
  PROJECT_STATUS,
  PROJECT_VISIBILITY,
} from "./enums";

const list = (a: readonly string[]) => `[${a.map((v) => `'${v}'`).join(", ")}]`;

export function renderRules(tpl: string, ownerUid: string): string {
  if (!/^[A-Za-z0-9]{10,}$/.test(ownerUid)) throw new Error("OWNER_UID ফাঁকা বা অবৈধ");
  const out = tpl
    .replaceAll("__OWNER_UID__", ownerUid)
    .replaceAll("__POST_STATUS__", list(POST_STATUS))
    .replaceAll("__POST_VISIBILITY__", list(POST_VISIBILITY))
    .replaceAll("__PAGE_STATUS__", list(PAGE_STATUS))
    .replaceAll("__MEDIA_TYPE__", list(MEDIA_TYPE))
    .replaceAll("__MEDIA_DELIVERY__", list(MEDIA_DELIVERY))
    .replaceAll("__MEDIA_VISIBILITY__", list(MEDIA_VISIBILITY))
    .replaceAll("__PROJECT_STATUS__", list(PROJECT_STATUS))
    .replaceAll("__PROJECT_VISIBILITY__", list(PROJECT_VISIBILITY))
    .replaceAll("__CHAPTER_STATUS__", list(CHAPTER_STATUS))
    .replaceAll("__CHAPTER_VISIBILITY__", list(CHAPTER_VISIBILITY))
    .replaceAll("__BOOK_STATUS__", list(BOOK_STATUS))
    .replaceAll("__BOOK_VISIBILITY__", list(BOOK_VISIBILITY))
    .replaceAll("__TRIP_STATUS__", list(TRIP_STATUS))
    .replaceAll("__SPECIAL_DAY_KIND__", list(SPECIAL_DAY_KIND))
    .replaceAll("__PLAN_STATUS__", list(PLAN_STATUS))
    .replaceAll("__PLAN_RENAMABLE__", list(PLAN_RENAMABLE))
    .replaceAll("__PLAN_HIDEABLE__", list(PLAN_HIDEABLE));
  const left = out.match(/__[A-Z_]+__/);
  if (left) throw new Error(`অবসমাপ্ত placeholder: ${left[0]}`);
  return out;
}
