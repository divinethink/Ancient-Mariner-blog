// পথ খ (build-time, unauthenticated REST)। doc নেই (404) = ফাঁকা; অন্য ব্যর্থতায় build থামে।
import { getEnv } from "@/config/env";
import { decodeDocument, type RestDocument } from "@/data/firestoreRest";
import { PUBLIC_TRAVEL_DOC_ID, parsePublicTravel } from "@/data/publicTravel";
import { withRetry } from "@/data/retry";
import { EMPTY_TRAVEL, type PublicTravel } from "@/lib/publicTravel";

export async function readPublicTravelRemote(): Promise<PublicTravel> {
  const env = getEnv();
  // key URL-এ — কখনো log/error-বার্তায় যায় না
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(env.FIREBASE_PROJECT_ID)}/databases/(default)/documents/siteSettings/${PUBLIC_TRAVEL_DOC_ID}?key=${encodeURIComponent(env.FIREBASE_SERVER_API_KEY)}`;
  const res = await withRetry(async (signal) => {
    const r = await fetch(url, { signal });
    if (r.status !== 404 && !r.ok) throw new Error(`Firestore REST ${r.status}`);
    return r;
  });
  if (res.status === 404) return EMPTY_TRAVEL;
  return parsePublicTravel(decodeDocument((await res.json()) as RestDocument).data);
}
