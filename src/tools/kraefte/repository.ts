import type { Table } from "dexie";
import type { LagekitDB } from "@/core/db/db";
import { statusWechsel } from "./logic";
import { einheitSchema, type Einheit, type Staerke, type Status } from "./schema";

export const TABELLE_EINHEITEN = "kraefteEinheiten";

export function einheiten(db: LagekitDB): Table<Einheit, string> {
  return db.table(TABELLE_EINHEITEN);
}

export function einheitenDesEinsatzes(db: LagekitDB, einsatzId: string): Promise<Einheit[]> {
  return einheiten(db).where("einsatzId").equals(einsatzId).toArray();
}

export async function einheitAnlegen(
  db: LagekitDB,
  eingabe: { einsatzId: string; rufname: string; staerke: Staerke; status: Status; abschnitt?: string; bemerkung?: string },
  jetzt: Date = new Date(),
): Promise<Einheit> {
  const { status, ...rest } = eingabe;
  const neu = einheitSchema.parse({
    ...rest,
    id: crypto.randomUUID(),
    ...statusWechsel({ angekommenAm: null }, status, jetzt),
    erstelltAm: jetzt.toISOString(),
  });
  await einheiten(db).add(neu);
  return neu;
}

function aendern(db: LagekitDB, id: string, aenderung: (e: Einheit) => Partial<Einheit>): Promise<void> {
  return db.transaction("rw", einheiten(db), async () => {
    const alt = await einheiten(db).get(id);
    if (!alt) throw new Error("Einheit nicht gefunden");
    await einheiten(db).put(einheitSchema.parse({ ...alt, ...aenderung(alt) }));
  });
}

export function einheitAendern(
  db: LagekitDB,
  id: string,
  aenderung: Partial<Pick<Einheit, "rufname" | "staerke" | "abschnitt" | "bemerkung" | "angekommenAm" | "abgeruecktAm">>,
): Promise<void> {
  return aendern(db, id, () => aenderung);
}

/** Setzt den Status und dazu Ankunft bzw. Abrücken. Derselbe Status noch einmal ändert nichts. */
export function statusSetzen(db: LagekitDB, id: string, status: Status, jetzt: Date = new Date()): Promise<void> {
  return aendern(db, id, (e) => {
    if (e.status === status) return {};
    // Hat ein Gerät mit vorgehender Uhr die Ankunft gesetzt, endet der Einsatz nicht vor der Ankunft.
    const ab = e.angekommenAm ? new Date(Math.max(jetzt.getTime(), Date.parse(e.angekommenAm))) : jetzt;
    return statusWechsel(e, status, ab);
  });
}

export async function einheitLoeschen(db: LagekitDB, id: string): Promise<void> {
  await einheiten(db).delete(id);
}
