// পথ ক (owner-CSR)। শুধু dashboard থেকে dynamic import।
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { getOwnerDb } from "@/data/ownerDb";
import { PUBLIC_TRAVEL_DOC_ID, PUBLIC_TRAVEL_SCHEMA_VERSION, parsePublicTravel } from "@/data/publicTravel";
import type { PublicTravel } from "@/lib/publicTravel";

export async function createPublicTravelRepo() {
  const { db, uid } = await getOwnerDb();
  const ref = doc(db, "siteSettings", PUBLIC_TRAVEL_DOC_ID);
  return {
    async get(): Promise<PublicTravel> {
      const snap = await getDoc(ref);
      return parsePublicTravel(snap.exists() ? snap.data() : undefined);
    },
    async set(value: PublicTravel): Promise<void> {
      await setDoc(ref, { ...value, ownerUid: uid, schemaVersion: PUBLIC_TRAVEL_SCHEMA_VERSION, updatedAt: serverTimestamp() });
    },
  };
}
