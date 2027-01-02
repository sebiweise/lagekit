"use client";

import { cn } from "@/lib/utils";
import { useAlleEinsaetze } from "../hooks";
import { ampel, formatDosis, jahressumme, restdosis } from "../logic";
import { UEBUNG_RICHTWERT_ID } from "../richtwerte";
import type { Person, Richtwert } from "../schema";

/**
 * Dosis im Kalenderjahr über alle Einsätze auf diesem Gerät. Erscheint nur, wenn es neben dem
 * angezeigten Einsatz weitere gibt. Der Übungswert gilt auch je Kalenderjahr, deshalb wird
 * nur gegen ihn geprüft.
 */
export function JahresHinweis({
  person,
  richtwert,
  jahr,
  jetzt,
}: {
  person: Person;
  richtwert: Richtwert;
  jahr: number;
  jetzt: Date;
}) {
  const alle = useAlleEinsaetze();
  if (!alle) return null;
  const summe = jahressumme(person, jahr, alle.personen, alle.aufenthalte, jetzt);
  if (summe.andereMsv <= 0) return null;
  const uebung = richtwert.id === UEBUNG_RICHTWERT_ID;
  const stufe = uebung ? ampel(summe.gesamtMsv, richtwert.grenzeMsv) : "gruen";
  const namen = summe.andereEinsaetze.map((id) => alle.stichwort.get(id) ?? "unbekannter Einsatz");

  return (
    <div
      data-testid="jahressumme"
      data-ampel={stufe}
      role={stufe === "gruen" ? undefined : "status"}
      className={cn("text-sm", stufe !== "gruen" && "rounded-md border border-warn bg-warn/10 p-3")}
    >
      <p>
        {stufe === "rot" && <strong>Übungswert für das Kalenderjahr erreicht. </strong>}
        {stufe === "gelb" && <strong>Übungswert für das Kalenderjahr fast erreicht. </strong>}
        Kalenderjahr {summe.jahr}: <span className="font-mono font-semibold tabular-nums">{formatDosis(summe.gesamtMsv)}</span>
        {uebung && ` von ${richtwert.grenzeMsv} mSv, noch ${formatDosis(restdosis(summe.gesamtMsv, richtwert.grenzeMsv))}`}. Davon{" "}
        {formatDosis(summe.andereMsv)} aus: {namen.join(", ")}.
      </p>
      <p className="text-muted-foreground">
        Zählt nur Einsätze auf diesem Gerät, in denen „{person.name}“ gleich geschrieben ist.
      </p>
    </div>
  );
}
