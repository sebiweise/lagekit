"use client";

import { useEinheiten } from "../hooks";
import { anzahlText, aufteilen, formatStaerke, summe } from "../logic";

/** Kachel auf der Lage-Seite: Gesamtstärke an der Einsatzstelle. */
export function KraefteKurzstatus({ einsatzId }: { einsatzId: string }) {
  const einheiten = useEinheiten(einsatzId);
  if (!einheiten) return null;
  if (einheiten.length === 0) return <p className="text-muted-foreground">Noch keine Einheiten erfasst</p>;
  const { vorOrt, anfahrt } = aufteilen(einheiten);
  return (
    <div className="flex min-w-0 flex-col gap-0.5" data-testid="kraefte-kurz">
      <p className="font-mono text-lg font-semibold tabular-nums">{formatStaerke(summe(vorOrt))}</p>
      <p className="truncate text-sm text-muted-foreground">
        {anzahlText(vorOrt.length)} vor Ort{anfahrt.length > 0 && ` · ${anfahrt.length} in Anfahrt`}
      </p>
    </div>
  );
}
