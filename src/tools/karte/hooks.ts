"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { getDb } from "@/core/db/db";
import { aufenthalte } from "@/tools/strahlenexposition/repository";
import { markierungenSortieren, odlWerte } from "./logic";
import { markierungenDesEinsatzes } from "./repository";

export function useMarkierungen(einsatzId: string | undefined) {
  return useLiveQuery(
    async () => (einsatzId ? markierungenSortieren(await markierungenDesEinsatzes(getDb(), einsatzId)) : []),
    [einsatzId],
  );
}

/** Messwerte aus der Strahlenexposition zum Übernehmen an einen Messpunkt. */
export function useOdlWerte(einsatzId: string) {
  return useLiveQuery(
    async () => odlWerte(await aufenthalte(getDb()).where("einsatzId").equals(einsatzId).toArray()),
    [einsatzId],
  );
}
