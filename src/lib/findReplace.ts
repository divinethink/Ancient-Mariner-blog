// লেখার ভেতরে খুঁজুন ও বদলান (pure): এক টেক্সট-ব্লকে মিল-এর শুরুর অবস্থান। সাধারণ মিল (regex নয়), ছোট-বড় হাতের ভেদ নেই।
export const FIND_MAX = 200;

export function findInText(text: string, query: string): number[] {
  if (!query || query.length > FIND_MAX || !text) return [];
  const lt = text.toLowerCase();
  const lq = query.toLowerCase();
  // toLowerCase দৈর্ঘ্য বদলালে (বিরল) অবস্থান গুলিয়ে যায় — তখন হুবহু মিল
  const same = lt.length === text.length && lq.length === query.length;
  const t = same ? lt : text;
  const q = same ? lq : query;
  const out: number[] = [];
  let i = t.indexOf(q);
  while (i !== -1) {
    out.push(i);
    i = t.indexOf(q, i + q.length);
  }
  return out;
}
