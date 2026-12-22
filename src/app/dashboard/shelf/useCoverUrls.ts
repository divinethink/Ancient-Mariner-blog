"use client";

import { useEffect, useRef, useState } from "react";
import { getMediaRepo } from "@/data/mediaRepo.wire";
import { cldUrl, cloudFromUrl } from "@/lib/cloudinary";

/** মলাট-ছবির ঠিকানা (media-id → url): শুধু দেখানো বইগুলোর, প্রতিটা একবার। না পেলে রঙিন মলাটই থাকে */
export function useCoverUrls(ids: readonly string[]): ReadonlyMap<string, string> {
  const [urls, setUrls] = useState<ReadonlyMap<string, string>>(new Map());
  const asked = useRef(new Set<string>());
  const key = ids.join(",");

  useEffect(() => {
    const fresh = key.split(",").filter((id) => id && !asked.current.has(id));
    if (!fresh.length) return;
    fresh.forEach((id) => asked.current.add(id));
    void (async () => {
      const found: [string, string][] = [];
      await Promise.all(
        fresh.map(async (id) => {
          try {
            const m = await (await getMediaRepo()).get(id);
            const cloud = m && cloudFromUrl(m.cloudinaryUrl);
            const url = m && cloud ? cldUrl(cloud, m.cloudinaryPublicId, { w: 320 }) : null;
            if (url) found.push([id, url]);
          } catch {
            asked.current.delete(id); // নেট ফিরলে আবার চেষ্টা
          }
        }),
      );
      if (found.length) setUrls((p) => new Map([...p, ...found]));
    })();
  }, [key]);

  return urls;
}
