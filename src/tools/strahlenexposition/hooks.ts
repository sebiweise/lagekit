"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { getDb } from "@/core/db/db";
import { aufenthalte, personen, richtwerteFuerEinsatz, richtwerteLesen } from "./repository";

export function usePersonen(einsatzId: string | undefined) {
  return useLiveQuery(
    async () =>
      einsatzId
        ? (await personen(getDb()).where("einsatzId").equals(einsatzId).toArray()).sort(
            (a, b) => a.trupp.localeCompare(b.trupp, "de") || a.name.localeCompare(b.name, "de"),
          )
        : [],
    [einsatzId],
  );
}

export function useAufenthalte(einsatzId: string | undefined) {
  return useLiveQuery(
    async () =>
      einsatzId
        ? (await aufenthalte(getDb()).where("einsatzId").equals(einsatzId).toArray()).sort((a, b) =>
            a.beginn.localeCompare(b.beginn),
          )
        : [],
    [einsatzId],
  );
}

/** Richtwerte, die für den Einsatz gelten; `uebernommen`, wenn sie vom Host oder aus einer Sicherung stammen. */
export function useRichtwerte(einsatzId: string | undefined) {
  return useLiveQuery(
    async () =>
      einsatzId
        ? await richtwerteFuerEinsatz(getDb(), einsatzId)
        : { richtwerte: await richtwerteLesen(getDb()), uebernommen: false },
    [einsatzId],
  );
}

/** Personen und Aufenthalte aller Einsätze auf diesem Gerät mit den Stichwörtern, für die Jahressumme. */
export function useAlleEinsaetze() {
  return useLiveQuery(async () => {
    const db = getDb();
    const [alle, zeiten, einsaetze] = await Promise.all([
      personen(db).toArray(),
      aufenthalte(db).toArray(),
      db.einsaetze.toArray(),
    ]);
    return { personen: alle, aufenthalte: zeiten, stichwort: new Map(einsaetze.map((e) => [e.id, e.stichwort])) };
  }, []);
}
