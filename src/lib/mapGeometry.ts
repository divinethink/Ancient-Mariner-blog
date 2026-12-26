// মানচিত্রের হিসাব (pure): path থেকে সীমানা-বাক্স ও নাম বসানোর জায়গা। শুধু M, l, z কমান্ড।

export type Box = { x: number; y: number; w: number; h: number };
type Point = readonly [number, number];

function rings(path: string): Point[][] {
  const out: Point[][] = [];
  for (const part of path.split("M").slice(1)) {
    const n = (part.match(/-?(?:\d+\.?\d*|\.\d+)/g) ?? []).map(Number);
    let x = n[0] ?? 0;
    let y = n[1] ?? 0;
    const ring: Point[] = [[x, y]];
    for (let i = 2; i + 1 < n.length; i += 2) {
      x += n[i]!;
      y += n[i + 1]!;
      ring.push([x, y]);
    }
    out.push(ring);
  }
  return out;
}

/** সবচেয়ে বড় অংশের ভরকেন্দ্র (দ্বীপওয়ালা জেলায় নাম মূল ভূখণ্ডে থাকে) */
export function labelPoint(path: string): { x: number; y: number } {
  let best = { area: 0, x: 0, y: 0 };
  for (const ring of rings(path)) {
    let a = 0;
    let cx = 0;
    let cy = 0;
    ring.forEach(([x1, y1], i) => {
      const [x2, y2] = ring[(i + 1) % ring.length]!;
      const cross = x1 * y2 - x2 * y1;
      a += cross;
      cx += (x1 + x2) * cross;
      cy += (y1 + y2) * cross;
    });
    if (Math.abs(a) > best.area) best = { area: Math.abs(a), x: cx / (3 * a), y: cy / (3 * a) };
  }
  return { x: best.x, y: best.y };
}

/** সব path ধরে এমন বাক্স, যেটা খুব লম্বা বা খুব চ্যাপ্টা নয় */
export function zoomBox(paths: readonly string[]): Box {
  const points = paths.flatMap((p) => rings(p).flat());
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const pad = Math.max(right - left, bottom - top) * 0.05;
  let w = right - left + pad * 2;
  let h = bottom - top + pad * 2;
  w = Math.max(w, h * 0.8);
  h = Math.max(h, w * 0.7);
  return { x: (left + right - w) / 2, y: (top + bottom - h) / 2, w, h };
}
