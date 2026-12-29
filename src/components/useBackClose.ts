"use client";

// ফোনের Back (ডেস্কটপে Esc) চাপলে পেজ বদল নয়, আগে খোলা শিট/মেনু বন্ধ হয়।
// ব্রাউজারের CloseWatcher ব্যবহার করে, তাই history-তে কিছু বসাতে হয় না; যে ব্রাউজারে নেই সেখানে আগের আচরণ থাকে।
import { useEffect, useRef } from "react";

type Watcher = { onclose: (() => void) | null; destroy: () => void };

export function useBackClose(active: boolean, onClose: () => void) {
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    const Ctor = (window as unknown as { CloseWatcher?: new () => Watcher }).CloseWatcher;
    if (!active || !Ctor) return;
    let watcher: Watcher;
    let timer: number | undefined;
    const arm = () => {
      watcher = new Ctor();
      watcher.onclose = () => {
        closeRef.current();
        // শিট খোলা থেকে গেলে (কাজ চলছে, বা "বাতিল করবেন?" সতর্কতা) পরের Back-এর জন্য আবার প্রস্তুত
        timer = window.setTimeout(arm, 0);
      };
    };
    arm();
    return () => {
      window.clearTimeout(timer);
      watcher.destroy();
    };
  }, [active]);
}
