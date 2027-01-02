"use client";

import { Crosshair, Pencil, Trash2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { getDb } from "@/core/db/db";
import { entfernungText } from "@/core/standort/standort";
import { formatZeitAmTag } from "@/lib/zeit";
import { formatOdl } from "@/tools/strahlenexposition/logic";
import { ART, groesseText, lageText, mitte } from "../logic";
import { markierungLoeschen } from "../repository";
import type { Markierung, Punkt } from "../schema";

/** Alle Markierungen als Liste: ohne Kartenbild nutzbar und für Screenreader lesbar. */
export function MarkierungenListe({
  liste,
  einsatzort,
  onZeigen,
  onBearbeiten,
}: {
  liste: readonly Markierung[];
  einsatzort: Punkt | null;
  onZeigen: (m: Markierung) => void;
  onBearbeiten: (m: Markierung) => void;
}) {
  if (liste.length === 0) return null;
  return (
    <section aria-labelledby="markierungen-titel" className="@container flex flex-col gap-2">
      <h2 id="markierungen-titel" className="text-lg font-semibold">
        Markierungen ({liste.length})
      </h2>
      <ul className="flex flex-col divide-y overflow-hidden rounded-xl border bg-card">
        {liste.map((m) => (
          <li key={m.id} className="flex flex-col gap-2 p-3 @xl:flex-row @xl:items-center" data-testid="markierung">
            <div className="flex min-w-0 flex-1 items-start gap-3">
              <span className="mt-1.5 size-3 shrink-0 rounded-full" style={{ backgroundColor: ART[m.art].farbe }} aria-hidden />
              <div className="min-w-0">
                <p className="font-medium break-words">
                  {m.bezeichnung}
                  {m.messung && (
                    <span className="font-mono tabular-nums">
                      {" "}
                      {formatOdl(m.messung.odl, m.messung.odlEinheit)}
                      <span className="text-sm font-normal text-muted-foreground"> um {formatZeitAmTag(m.messung.zeitpunkt, new Date())}</span>
                    </span>
                  )}
                </p>
                <p className="text-sm break-words text-muted-foreground">
                  {[
                    m.bezeichnung.startsWith(ART[m.art].name) ? null : ART[m.art].name,
                    groesseText(m),
                    einsatzort && `vom Einsatzort ${entfernungText(einsatzort, mitte(m.punkte))}`,
                    m.bemerkung,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <p className="font-mono text-sm">{lageText(m)}</p>
              </div>
            </div>
            <div className="flex gap-1">
              <Button size="icon" variant="ghost" aria-label={`${m.bezeichnung} auf der Karte zeigen`} onClick={() => onZeigen(m)}>
                <Crosshair />
              </Button>
              <Button size="icon" variant="ghost" aria-label={`${m.bezeichnung} bearbeiten`} onClick={() => onBearbeiten(m)}>
                <Pencil />
              </Button>
              <AlertDialog>
                <AlertDialogTrigger render={<Button size="icon" variant="ghost" aria-label={`${m.bezeichnung} löschen`} />}>
                  <Trash2 />
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>„{m.bezeichnung}“ löschen?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Die Markierung verschwindet von der Karte, aus dem Bericht und von allen Geräten der Sitzung. Das lässt sich
                      nicht rückgängig machen.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Abbrechen</AlertDialogCancel>
                    <AlertDialogAction onClick={() => void markierungLoeschen(getDb(), m.id)}>
                      <Trash2 /> Löschen
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
