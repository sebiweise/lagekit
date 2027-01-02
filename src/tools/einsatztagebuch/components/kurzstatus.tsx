"use client";

import { useJetzt } from "@/lib/use-jetzt";
import { formatZeit } from "@/lib/zeit";
import { cn } from "@/lib/utils";
import { useEintraege, useWiedervorlagen } from "../hooks";
import { istFaellig, restText } from "../wiedervorlagen";

/** Kachel auf der Lage-Seite: Anzahl, letzter Eintrag und die nächste Wiedervorlage. */
export function TagebuchKurzstatus({ einsatzId }: { einsatzId: string }) {
  const eintraege = useEintraege(einsatzId);
  const naechste = useWiedervorlagen(einsatzId)?.[0];
  const jetzt = useJetzt();
  if (!eintraege) return null;
  const letzter = eintraege.length > 0 ? eintraege.reduce((a, b) => (b.erfasstAm > a.erfasstAm ? b : a)) : null;
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      {letzter ? (
        <>
          <p className="font-medium">{eintraege.length === 1 ? "1 Eintrag" : `${eintraege.length} Einträge`}</p>
          <p className="truncate text-sm text-muted-foreground">
            <span className="font-mono tabular-nums">{formatZeit(letzter.zeitpunkt)}</span> {letzter.inhalt}
          </p>
        </>
      ) : (
        <p className="text-muted-foreground">Noch keine Einträge</p>
      )}
      {naechste && jetzt && (
        <p className={cn("truncate text-sm", istFaellig(naechste, jetzt) && "font-semibold")} data-testid="naechste-wiedervorlage">
          Wiedervorlage {restText(naechste, jetzt)}: {naechste.text}
        </p>
      )}
    </div>
  );
}
