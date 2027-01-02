"use client";

import { useMarkierungen } from "../hooks";
import { ART } from "../logic";

/** Kachel auf der Lage-Seite: Zahl der Markierungen und welche Arten es gibt. */
export function KarteKurzstatus({ einsatzId }: { einsatzId: string }) {
  const liste = useMarkierungen(einsatzId);
  if (!liste) return null;
  if (liste.length === 0) return <p className="text-muted-foreground">Noch keine Markierungen</p>;
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <p className="font-medium">{liste.length === 1 ? "1 Markierung" : `${liste.length} Markierungen`}</p>
      <p className="truncate text-sm text-muted-foreground">{[...new Set(liste.map((m) => ART[m.art].name))].join(", ")}</p>
    </div>
  );
}
