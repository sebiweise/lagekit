"use client";

import { Trash2 } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleZeile } from "@/components/ui/collapsible";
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
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getDb } from "@/core/db/db";
import { formatDauer, formatZeitAmTag } from "@/lib/zeit";
import {
  ampel,
  aufenthaltDosis,
  dosimeterSumme,
  formatDosis,
  formatOdl,
  gesamtdosis,
  massgeblicheDosis,
  maxAufenthaltStunden,
  rechenweg,
  restdosis,
  richtwertErreichtUm,
  ueberschneidungen,
} from "../logic";
import {
  aufenthaltLoeschen,
  personLoeschen,
} from "../repository";
import type { Aufenthalt, Person, Richtwert } from "../schema";
import { AmpelBadge } from "./ampel-badge";
import { DosimeterFeld } from "./dosimeter-feld";
import { AufenthaltBeenden } from "./aufenthalt-beenden";
import { AufenthaltNachtragen } from "./aufenthalt-nachtragen";
import { AufenthaltStart } from "./aufenthalt-start";
import { PersonFormular } from "./person-formular";
import { JahresHinweis } from "./jahressumme";

export function PersonKarte({
  person,
  aufenthalte,
  richtwerte,
  trupps,
  jahr,
  jetzt,
}: {
  person: Person;
  aufenthalte: Aufenthalt[];
  richtwerte: Richtwert[];
  /** Vorhandene Trupps als Vorschläge beim Bearbeiten. */
  trupps: string[];
  /** Kalenderjahr des Einsatzes, für die Jahressumme. */
  jahr: number;
  jetzt: Date;
}) {
  const db = getDb();
  const richtwert = richtwerte.find((r) => r.id === person.richtwertId) ?? richtwerte[0];
  const gesamt = gesamtdosis(aufenthalte, jetzt);
  const gemessen = dosimeterSumme(aufenthalte);
  const laufend = aufenthalte.find((a) => a.ende === null);
  const massgeblich = massgeblicheDosis(aufenthalte, jetzt);
  const zustand = ampel(massgeblich, richtwert.grenzeMsv);
  const rest = restdosis(massgeblich, richtwert.grenzeMsv);
  const doppelt = ueberschneidungen(aufenthalte, jetzt);
  return (
    <Card id={`person-${person.id}`} data-testid="person-karte" data-person={person.name} className="scroll-mt-32">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="text-xl">{person.name}</CardTitle>
            {person.trupp && <p className="text-sm text-muted-foreground">{person.trupp}</p>}
          </div>
          <AmpelBadge ampel={zustand} />
        </div>
        <dl className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Kennzahl titel="Gesamtdosis (berechnet)" wert={formatDosis(gesamt)} testId="gesamtdosis" gross />
          <Kennzahl titel="Dosimeter (Summe)" wert={gemessen === null ? "–" : formatDosis(gemessen)} />
          <Kennzahl titel="Richtwert" wert={`${richtwert.grenzeMsv} mSv`} />
          <Kennzahl titel="Restdosis" wert={formatDosis(rest)} />
        </dl>
        {/* Nur wenn ein Dosimeterwert über der Berechnung liegt; sonst wäre es dieselbe Zahl noch einmal. */}
        {massgeblich > gesamt && (
          <p className="text-sm" data-testid="massgebliche-dosis">
            Für Ampel und Restdosis zählt: <span className="font-mono font-semibold tabular-nums">{formatDosis(massgeblich)}</span>{" "}
            (je Aufenthalt der höhere Wert aus Berechnung und Dosimeter)
          </p>
        )}
        <JahresHinweis person={person} richtwert={richtwert} jahr={jahr} jetzt={jetzt} />
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {laufend ? (
          <LaufenderAufenthalt aufenthalt={laufend} rest={rest} jetzt={jetzt} personId={person.id} />
        ) : (
          <AufenthaltStart idPrefix={`start-${person.id}`} personIds={[person.id]} beschriftung="Aufenthalt starten" />
        )}
        {doppelt.length > 0 && (
          <p role="status" className="rounded-md border border-warn bg-warn/10 p-3 text-sm" data-testid="ueberschneidung">
            Aufenthalte überschneiden sich: {doppelt.map((a) => `${a.ort} ab ${formatZeitAmTag(a.beginn, jetzt)}`).join(", ")}. Die Zeit zählt
            dort doppelt. Bitte prüfen und den falschen Aufenthalt löschen.
          </p>
        )}
        {aufenthalte.length > 0 && <AufenthaltTabelle aufenthalte={aufenthalte} jetzt={jetzt} />}
        <Collapsible className="rounded-md border px-3 py-1">
          <CollapsibleZeile className="font-medium">Aufenthalt nachtragen</CollapsibleZeile>
          <CollapsibleContent className="pb-2">
            <div className="mt-3">
              <AufenthaltNachtragen idPrefix={`nachtrag-${person.id}`} personIds={[person.id]} />
            </div>
          </CollapsibleContent>
        </Collapsible>
        <Collapsible className="rounded-md border px-3 py-1">
          <CollapsibleZeile className="font-medium">Person bearbeiten oder löschen</CollapsibleZeile>
          <CollapsibleContent className="pb-2">
            <div className="mt-3 flex flex-col gap-3">
              <PersonFormular person={person} einsatzId={person.einsatzId} richtwerte={richtwerte} trupps={trupps} />
              {richtwert.hinweis && <p className="text-sm text-muted-foreground">{richtwert.hinweis}</p>}
              <AlertDialog>
                <AlertDialogTrigger render={<Button variant="outline" className="w-fit" />}>
                  <Trash2 /> Person löschen
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>{person.name} löschen?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Die Person wird mit allen Aufenthalten und Dosiswerten aus diesem Einsatz gelöscht. Das lässt sich nicht
                      rückgängig machen.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Abbrechen</AlertDialogCancel>
                    <AlertDialogAction onClick={() => void personLoeschen(db, person.id)}>
                      <Trash2 /> Endgültig löschen
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </CollapsibleContent>
        </Collapsible>
      </CardContent>
    </Card>
  );
}

function Kennzahl({ titel, wert, testId, gross }: { titel: string; wert: string; testId?: string; gross?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{titel}</dt>
      <dd data-testid={testId} className={gross ? "font-mono text-2xl font-semibold tabular-nums" : "font-mono text-lg tabular-nums"}>
        {wert}
      </dd>
    </div>
  );
}

function LaufenderAufenthalt({
  aufenthalt,
  rest,
  jetzt,
  personId,
}: {
  aufenthalt: Aufenthalt;
  rest: number;
  jetzt: Date;
  personId: string;
}) {
  const b = aufenthaltDosis(aufenthalt, jetzt);
  const restStunden = maxAufenthaltStunden(rest, b.odlMsvH);
  const erreicht = richtwertErreichtUm(jetzt, rest, b.odlMsvH);
  return (
    <div className="flex flex-col gap-3 rounded-md border-2 border-warn bg-warn/10 p-4" data-testid="laufender-aufenthalt">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">
            Laufender Aufenthalt seit {formatZeitAmTag(aufenthalt.beginn, jetzt)} · {aufenthalt.ort} ·{" "}
            {formatOdl(aufenthalt.odl, aufenthalt.odlEinheit)}
          </p>
          <p className="font-mono text-3xl font-semibold tabular-nums" data-testid="laufende-dosis">
            {formatDosis(b.dosisMsv)}
          </p>
          <p className="font-mono text-sm text-muted-foreground">{rechenweg(b)}</p>
        </div>
        <AufenthaltBeenden personIds={[personId]}>Aufenthalt beenden</AufenthaltBeenden>
      </div>
      <Collapsible className="rounded-md border bg-background px-3 py-1">
        <CollapsibleZeile className="font-medium">Neuer Messwert oder Ortswechsel</CollapsibleZeile>
        <CollapsibleContent className="pb-2">
          <div className="mt-3">
            <AufenthaltStart
              idPrefix={`wechsel-${personId}`}
              personIds={[personId]}
              beschriftung="Neuen Wert übernehmen"
              wechseln
              ortVorgabe={aufenthalt.ort}
            />
          </div>
        </CollapsibleContent>
      </Collapsible>
      <p className="text-lg" data-testid="restzeit">
        {restStunden === 0
          ? "Richtwert erreicht: Bereich sofort verlassen."
          : Number.isFinite(restStunden)
            ? `Verbleibende Zeit bis zum Richtwert: ${formatDauer(restStunden * 60)} (um ${formatZeitAmTag(erreicht!, jetzt)} Uhr)`
            : "Keine Dosisleistung: keine Zeitbegrenzung."}
      </p>
    </div>
  );
}

function AufenthaltTabelle({ aufenthalte, jetzt }: { aufenthalte: Aufenthalt[]; jetzt: Date }) {
  return (
    <>
      {/* Handy: je Aufenthalt ein Block statt einer breiten Tabelle. */}
      <ul className="flex flex-col divide-y rounded-md border sm:hidden">
        {aufenthalte.map((a) => (
          <AufenthaltBlock key={a.id} aufenthalt={a} jetzt={jetzt} />
        ))}
      </ul>
      <div className="hidden overflow-x-auto sm:block">
      <Table className="min-w-[640px]">
        <TableHeader className="text-muted-foreground">
          <TableRow className="border-b">
            <TableHead className="py-2 pr-3 font-medium">Ort</TableHead>
            <TableHead className="py-2 pr-3 font-medium">Beginn</TableHead>
            <TableHead className="py-2 pr-3 font-medium">Ende</TableHead>
            <TableHead className="py-2 pr-3 font-medium">Dauer</TableHead>
            <TableHead className="py-2 pr-3 font-medium">ODL</TableHead>
            <TableHead className="py-2 pr-3 font-medium">Dosis (berechnet)</TableHead>
            <TableHead className="py-2 pr-3 font-medium">Dosimeter (mSv)</TableHead>
            <TableHead className="py-2 font-medium">
              <span className="sr-only">Aktionen</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {aufenthalte.map((a) => (
            <AufenthaltZeile key={a.id} aufenthalt={a} jetzt={jetzt} />
          ))}
        </TableBody>
      </Table>
      </div>
    </>
  );
}

function AufenthaltZeile({ aufenthalt, jetzt }: { aufenthalt: Aufenthalt; jetzt: Date }) {
  const b = aufenthaltDosis(aufenthalt, jetzt);
  return (
    <TableRow className="border-b align-top" data-testid="aufenthalt-zeile">
      <TableCell className="py-2 pr-3">{aufenthalt.ort}</TableCell>
      <TableCell className="py-2 pr-3 tabular-nums">{formatZeitAmTag(aufenthalt.beginn, jetzt)}</TableCell>
      <TableCell className="py-2 pr-3 tabular-nums">{aufenthalt.ende ? formatZeitAmTag(aufenthalt.ende, aufenthalt.beginn) : "läuft"}</TableCell>
      <TableCell className="py-2 pr-3 tabular-nums">{formatDauer(b.dauerH * 60)}</TableCell>
      <TableCell className="py-2 pr-3 tabular-nums">{formatOdl(aufenthalt.odl, aufenthalt.odlEinheit)}</TableCell>
      <TableCell className="py-2 pr-3">
        <span className="font-mono tabular-nums">{formatDosis(b.dosisMsv)}</span>
        <span className="block font-mono text-xs text-muted-foreground">{rechenweg(b)}</span>
      </TableCell>
      <TableCell className="py-2 pr-3">
        <DosimeterFeld aufenthalt={aufenthalt} aria-label={`Dosimeterwert für ${aufenthalt.ort}`} className="h-10 w-28" />
      </TableCell>
      <TableCell className="py-2">
        <AufenthaltLoeschen aufenthalt={aufenthalt} />
      </TableCell>
    </TableRow>
  );
}

function AufenthaltBlock({ aufenthalt, jetzt }: { aufenthalt: Aufenthalt; jetzt: Date }) {
  const b = aufenthaltDosis(aufenthalt, jetzt);
  return (
    <li className="flex flex-col gap-2 p-3" data-testid="aufenthalt-block">
      <div className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 font-semibold break-words">{aufenthalt.ort}</span>
        <span className="shrink-0 font-mono text-lg font-semibold tabular-nums">{formatDosis(b.dosisMsv)}</span>
      </div>
      <p className="text-sm text-muted-foreground tabular-nums">
        {formatZeitAmTag(aufenthalt.beginn, jetzt)}–{aufenthalt.ende ? formatZeitAmTag(aufenthalt.ende, aufenthalt.beginn) : "läuft"} ·{" "}
        {formatDauer(b.dauerH * 60)} · {formatOdl(aufenthalt.odl, aufenthalt.odlEinheit)}
      </p>
      <p className="font-mono text-xs break-words text-muted-foreground">{rechenweg(b)}</p>
      <div className="flex items-center gap-2">
        <label className="flex flex-1 items-center gap-2 text-sm">
          Dosimeter (mSv)
          <DosimeterFeld aufenthalt={aufenthalt} className="h-11 w-24" />
        </label>
        <AufenthaltLoeschen aufenthalt={aufenthalt} />
      </div>
    </li>
  );
}

/** Papierkorb mit Rückfrage; der Tooltip nennt am PC, was der Knopf tut. */
function AufenthaltLoeschen({ aufenthalt }: { aufenthalt: Aufenthalt }) {
  return (
    <AlertDialog>
      <Tooltip>
        <TooltipTrigger
          render={<AlertDialogTrigger render={<Button size="icon" variant="ghost" aria-label="Aufenthalt löschen" />} />}
        >
          <Trash2 />
        </TooltipTrigger>
        <TooltipContent>Aufenthalt löschen</TooltipContent>
      </Tooltip>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Aufenthalt „{aufenthalt.ort}“ löschen?</AlertDialogTitle>
          <AlertDialogDescription>
            Die Dosis dieses Aufenthalts fällt aus der Summe der Person. Das lässt sich nicht rückgängig machen.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Abbrechen</AlertDialogCancel>
          <AlertDialogAction onClick={() => void aufenthaltLoeschen(getDb(), aufenthalt.id)}>
            <Trash2 /> Löschen
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
