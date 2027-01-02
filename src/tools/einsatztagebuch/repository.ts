import type { Table } from "dexie";
import type { LagekitDB } from "@/core/db/db";
import { naechsteNummer } from "./logic";
import { faelligkeit, offene, SPAETER_MIN, wiedervorlageSchema, type Wann, type Wiedervorlage } from "./wiedervorlagen";
import { eintragSchema, type Eintrag, type EintragArt } from "./schema";

export const TABELLE_EINTRAEGE = "tagebuchEintraege";
export const TABELLE_WIEDERVORLAGEN = "tagebuchWiedervorlagen";
const VERFASSER_SCHLUESSEL = "einsatztagebuch.verfasser";

export function eintraege(db: LagekitDB): Table<Eintrag, string> {
  return db.table(TABELLE_EINTRAEGE);
}

export function wiedervorlagen(db: LagekitDB): Table<Wiedervorlage, string> {
  return db.table(TABELLE_WIEDERVORLAGEN);
}

export interface EintragEingabe {
  einsatzId: string;
  art: EintragArt;
  inhalt: string;
  von?: string;
  an?: string;
  verfasser?: string;
  /** Ereigniszeit; ohne Angabe die Erfassungszeit. */
  zeitpunkt?: Date;
  /** Id des Eintrags, der hiermit korrigiert wird. */
  korrigiertEintragId?: string | null;
}

/**
 * Hängt einen Eintrag an. Es gibt bewusst keine Funktion zum Ändern oder Löschen:
 * Das Tagebuch ist fortlaufend und nachvollziehbar.
 */
export async function eintragHinzufuegen(
  db: LagekitDB,
  eingabe: EintragEingabe,
  jetzt: Date = new Date(),
): Promise<Eintrag> {
  return db.transaction("rw", eintraege(db), async () => {
    const vorhandene = await eintraege(db).where("einsatzId").equals(eingabe.einsatzId).toArray();
    if (eingabe.korrigiertEintragId) {
      const alt = vorhandene.find((e) => e.id === eingabe.korrigiertEintragId);
      if (!alt) throw new Error("Zu korrigierender Eintrag nicht gefunden");
    }
    const eintrag = eintragSchema.parse({
      id: crypto.randomUUID(),
      einsatzId: eingabe.einsatzId,
      nr: naechsteNummer(vorhandene),
      zeitpunkt: (eingabe.zeitpunkt ?? jetzt).toISOString(),
      erfasstAm: jetzt.toISOString(),
      art: eingabe.art,
      von: eingabe.von ?? "",
      an: eingabe.an ?? "",
      inhalt: eingabe.inhalt,
      verfasser: eingabe.verfasser ?? "",
      korrigiertEintragId: eingabe.korrigiertEintragId ?? null,
    });
    await eintraege(db).add(eintrag);
    return eintrag;
  });
}

/** Verfasser wird je Gerät gemerkt, damit er nicht bei jedem Eintrag neu getippt wird. */
export async function verfasserLesen(db: LagekitDB): Promise<string> {
  const wert = (await db.einstellungen.get(VERFASSER_SCHLUESSEL))?.wert;
  return typeof wert === "string" ? wert : "";
}

export async function verfasserSpeichern(db: LagekitDB, verfasser: string): Promise<void> {
  await db.einstellungen.put({ schluessel: VERFASSER_SCHLUESSEL, wert: verfasser.trim() });
}

/** Legt eine Wiedervorlage an; mit `wiederholen` beginnt sie nach jedem Erledigen neu. */
export async function wiedervorlageAnlegen(
  db: LagekitDB,
  eingabe: { einsatzId: string; text: string; wann: Wann; wiederholen?: boolean },
  jetzt: Date = new Date(),
): Promise<Wiedervorlage> {
  const { einsatzId, text, wann, wiederholen = false } = eingabe;
  const neu = wiedervorlageSchema.parse({
    id: crypto.randomUUID(),
    einsatzId,
    text,
    faelligAm: faelligkeit(jetzt, wann).toISOString(),
    intervallMin: wiederholen && wann.art === "minuten" ? wann.minuten : null,
    erstelltAm: jetzt.toISOString(),
    erledigtAm: null,
  });
  await wiedervorlagen(db).add(neu);
  return neu;
}

function wiedervorlageAendern(db: LagekitDB, id: string, aenderung: (w: Wiedervorlage) => Partial<Wiedervorlage>): Promise<void> {
  return db.transaction("rw", wiedervorlagen(db), async () => {
    const alt = await wiedervorlagen(db).get(id);
    // Hat ein anderes Gerät sie gerade erledigt, bleibt sie erledigt.
    if (!alt || alt.erledigtAm !== null) return;
    await wiedervorlagen(db).put(wiedervorlageSchema.parse({ ...alt, ...aenderung(alt) }));
  });
}

/** Erledigt die Wiedervorlage. Eine wiederkehrende läuft ab jetzt neu, sonst ist sie abgeschlossen. */
export function wiedervorlageErledigen(db: LagekitDB, id: string, jetzt: Date = new Date()): Promise<void> {
  return wiedervorlageAendern(db, id, (w) =>
    w.intervallMin
      ? { faelligAm: faelligkeit(jetzt, { art: "minuten", minuten: w.intervallMin }).toISOString() }
      : { erledigtAm: jetzt.toISOString() },
  );
}

/** Erinnert in einigen Minuten erneut, gerechnet ab jetzt oder ab der späteren Fälligkeit. */
export function wiedervorlageVerschieben(
  db: LagekitDB,
  id: string,
  jetzt: Date = new Date(),
  minuten: number = SPAETER_MIN,
): Promise<void> {
  return wiedervorlageAendern(db, id, (w) => {
    const ab = new Date(Math.max(jetzt.getTime(), Date.parse(w.faelligAm)));
    return { faelligAm: faelligkeit(ab, { art: "minuten", minuten }).toISOString() };
  });
}

/** Beendet die Wiedervorlage endgültig, auch eine wiederkehrende. */
export function wiedervorlageBeenden(db: LagekitDB, id: string, jetzt: Date = new Date()): Promise<void> {
  return wiedervorlageAendern(db, id, () => ({ erledigtAm: jetzt.toISOString() }));
}

/** Offene Wiedervorlagen eines Einsatzes, die nächste zuerst. */
export async function offeneWiedervorlagen(db: LagekitDB, einsatzId: string): Promise<Wiedervorlage[]> {
  return offene(await wiedervorlagen(db).where("einsatzId").equals(einsatzId).toArray());
}
