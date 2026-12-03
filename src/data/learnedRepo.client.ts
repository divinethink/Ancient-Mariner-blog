// পথ ক (owner-CSR): "আজ কী শিখলাম" = `ideas`-এর type "learned"। আলাদা ছোট adapter (IdeaRepo-র interface অপরিবর্তিত)।
// query: শুধু type == "learned" (single-field auto index; composite লাগে না); সাজানো client-এ।
import { collection, getDocs, query, where } from "firebase/firestore";
import { parseIdea, type IdeaWithId } from "@/data/ideaRepo";
import { getOwnerDb } from "@/data/ownerDb";

/** নতুন আগে */
export async function listLearned(): Promise<IdeaWithId[]> {
  const { db } = await getOwnerDb();
  const snap = await getDocs(query(collection(db, "ideas"), where("type", "==", "learned")));
  const out: IdeaWithId[] = [];
  for (const d of snap.docs) {
    try {
      out.push(parseIdea(d.id, d.data()));
    } catch {
      // বিকৃত doc বাদ
    }
  }
  return out.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}
