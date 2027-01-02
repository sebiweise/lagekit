import type { Table } from "dexie";
import type { LagekitDB } from "@/core/db/db";
import { markierungSchema, type Markierung } from "./schema";

export const TABELLE_MARKIERUNGEN = "kartenMarkierungen";

export function markierungen(db: LagekitDB): Table<Markierung, string> {
  return db.table(TABELLE_MARKIERUNGEN);
}

export function markierungenDesEinsatzes(db: LagekitDB, einsatzId: string): Promise<Markierung[]> {
  return markierungen(db).where("einsatzId").equals(einsatzId).toArray();
}

export type MarkierungEingabe = Omit<Markierung, "id" | "einsatzId" | "erstelltAm">;

export async function markierungAnlegen(
  db: LagekitDB,
  einsatzId: string,
  eingabe: MarkierungEingabe,
  jetzt: Date = new Date(),
): Promise<Markierung> {
  const neu = markierungSchema.parse({ ...eingabe, id: crypto.randomUUID(), einsatzId, erstelltAm: jetzt.toISOString() });
  await markierungen(db).add(neu);
  return neu;
}

export function markierungAendern(db: LagekitDB, id: string, eingabe: MarkierungEingabe): Promise<void> {
  return db.transaction("rw", markierungen(db), async () => {
    const alt = await markierungen(db).get(id);
    if (!alt) throw new Error("Markierung nicht gefunden");
    await markierungen(db).put(markierungSchema.parse({ ...alt, ...eingabe }));
  });
}

export async function markierungLoeschen(db: LagekitDB, id: string): Promise<void> {
  await markierungen(db).delete(id);
}
