"use client";

import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DruckenKnopf } from "@/core/export/components/drucken-knopf";
import { useAktiverEinsatz } from "@/core/einsatz/hooks";
import { APP_VERSION } from "@/core/version";
import { formatDatumZeit, formatDauer, formatZeitAmTag } from "@/lib/zeit";
import { useAufenthalte, usePersonen, useRichtwerte } from "../hooks";
import {
  ampel,
  aufenthaltDosis,
  dosimeterSumme,
  formatDosis,
  formatOdl,
  gesamtdosis,
  massgeblicheDosis,
  rechenweg,
} from "../logic";
import { JahresHinweis } from "./jahressumme";

const AMPEL_TEXT = { gruen: "unter 80 % des Richtwerts", gelb: "ab 80 % des Richtwerts", rot: "Richtwert erreicht" };

/**
 * Druckansicht: ein Dosisnachweis je Person, jeweils auf eigener Seite.
 * PDF entsteht über den Druckdialog des Browsers; das funktioniert offline.
 */
export function Dosisnachweis() {
  const einsatz = useAktiverEinsatz();
  const personen = usePersonen(einsatz?.id);
  const aufenthalte = useAufenthalte(einsatz?.id);
  const geltend = useRichtwerte(einsatz?.id);

  if (einsatz === undefined) return null;
  if (einsatz === null) {
    return (
      <p>
        Kein Einsatz aktiv. <Link href="/app/einsatz/">Einsatz auswählen</Link>
      </p>
    );
  }
  if (!personen || !aufenthalte || !geltend) return null;
  const { richtwerte } = geltend;
  const erstellt = new Date();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap gap-3 print:hidden">
        <DruckenKnopf />
        <Link href="/app/tools/strahlenexposition/" className={buttonVariants({ variant: "outline" })}>
          Zurück zur Dosisüberwachung
        </Link>
      </div>

      {personen.length === 0 && <p>Keine Personen erfasst.</p>}

      {personen.map((person) => {
        const liste = aufenthalte.filter((a) => a.personId === person.id);
        const richtwert = richtwerte.find((r) => r.id === person.richtwertId) ?? richtwerte[0];
        const gesamt = gesamtdosis(liste, erstellt);
        const gemessen = dosimeterSumme(liste);
        const massgeblich = massgeblicheDosis(liste, erstellt);
        return (
          <article
            key={person.id}
            data-testid="nachweis-person"
            className="flex flex-col gap-4 break-after-page rounded-xl border p-6 print:rounded-none print:border-0 print:p-0"
          >
            <header className="flex flex-col gap-1 border-b pb-3">
              <p className="text-sm text-muted-foreground">Dosisnachweis · Lagekit {APP_VERSION}</p>
              <h2 className="text-2xl font-bold">{person.name}</h2>
              <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
                <dt className="text-muted-foreground">Einsatz</dt>
                <dd>{einsatz.stichwort}</dd>
                {einsatz.ort && (
                  <>
                    <dt className="text-muted-foreground">Ort</dt>
                    <dd>{einsatz.ort}</dd>
                  </>
                )}
                {einsatz.einheit && (
                  <>
                    <dt className="text-muted-foreground">Einheit</dt>
                    <dd>{einsatz.einheit}</dd>
                  </>
                )}
                {person.trupp && (
                  <>
                    <dt className="text-muted-foreground">Trupp</dt>
                    <dd>{person.trupp}</dd>
                  </>
                )}
                <dt className="text-muted-foreground">Zeitraum</dt>
                <dd>
                  {formatDatumZeit(einsatz.beginn)} bis {einsatz.ende ? formatDatumZeit(einsatz.ende) : "laufend"}
                </dd>
                <dt className="text-muted-foreground">Richtwert</dt>
                <dd>
                  {richtwert.bezeichnung}: {richtwert.grenzeMsv} mSv
                </dd>
              </dl>
            </header>

            <Table>
              <TableHeader>
                <TableRow className="border-b">
                  <TableHead className="py-1 pr-2 font-medium">Ort</TableHead>
                  <TableHead className="py-1 pr-2 font-medium">Beginn</TableHead>
                  <TableHead className="py-1 pr-2 font-medium">Ende</TableHead>
                  <TableHead className="py-1 pr-2 font-medium">Dauer</TableHead>
                  <TableHead className="py-1 pr-2 font-medium">ODL</TableHead>
                  <TableHead className="py-1 pr-2 font-medium">Dosis (berechnet)</TableHead>
                  <TableHead className="py-1 font-medium">Dosimeter</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {liste.map((a) => {
                  const b = aufenthaltDosis(a, erstellt);
                  return (
                    <TableRow key={a.id} className="border-b align-top">
                      <TableCell className="py-1 pr-2">{a.ort}</TableCell>
                      <TableCell className="py-1 pr-2 tabular-nums">{formatDatumZeit(a.beginn)}</TableCell>
                      <TableCell className="py-1 pr-2 tabular-nums">{a.ende ? formatZeitAmTag(a.ende, a.beginn) : `läuft (Stand ${formatZeitAmTag(erstellt, a.beginn)})`}</TableCell>
                      <TableCell className="py-1 pr-2 tabular-nums">{formatDauer(b.dauerH * 60)}</TableCell>
                      <TableCell className="py-1 pr-2 tabular-nums">{formatOdl(a.odl, a.odlEinheit)}</TableCell>
                      <TableCell className="py-1 pr-2">
                        <span className="font-mono">{formatDosis(b.dosisMsv)}</span>
                        <span className="block font-mono text-xs text-muted-foreground">{rechenweg(b)}</span>
                      </TableCell>
                      <TableCell className="py-1 font-mono">{a.dosimeterMsv === null ? "–" : formatDosis(a.dosimeterMsv)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
              <TableFooter>
                <TableRow className="font-semibold">
                  <TableCell className="py-2 pr-2" colSpan={5}>
                    Gesamt
                  </TableCell>
                  <TableCell className="py-2 pr-2 font-mono" data-testid="nachweis-gesamt">
                    {formatDosis(gesamt)}
                  </TableCell>
                  <TableCell className="py-2 font-mono">{gemessen === null ? "–" : formatDosis(gemessen)}</TableCell>
                </TableRow>
              </TableFooter>
            </Table>

            <p className="text-sm">
              Bewertung: {AMPEL_TEXT[ampel(massgeblich, richtwert.grenzeMsv)]}, maßgeblich {formatDosis(massgeblich)} (je Aufenthalt
              der höhere Wert aus Berechnung und Dosimeter). Berechnung D = Ḣ × t je Aufenthalt bei gleichbleibender
              Ortsdosisleistung.
            </p>

            <JahresHinweis person={person} richtwert={richtwert} jahr={new Date(einsatz.beginn).getFullYear()} jetzt={erstellt} />

            <div className="mt-8 grid grid-cols-2 gap-8 text-sm">
              <div className="border-t pt-1">Datum, Unterschrift Einsatzkraft</div>
              <div className="border-t pt-1">Datum, Unterschrift Einsatzleitung / Strahlenschutz</div>
            </div>
            <p className="text-xs text-muted-foreground">
              Erstellt am {formatDatumZeit(erstellt)}. Hilfsmittel zur Dokumentation, ersetzt keine amtliche Dosimetrie.
            </p>
          </article>
        );
      })}
    </div>
  );
}
