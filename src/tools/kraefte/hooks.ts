"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { getDb } from "@/core/db/db";
import { einheitenDesEinsatzes } from "./repository";

export function useEinheiten(einsatzId: string | undefined) {
  return useLiveQuery(async () => (einsatzId ? einheitenDesEinsatzes(getDb(), einsatzId) : []), [einsatzId]);
}
