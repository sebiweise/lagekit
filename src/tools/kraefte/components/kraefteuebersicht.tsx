"use client";

import Link from "next/link";
import { useState } from "react";
import { Copy, Download, NotebookPen, Pencil, Plus } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleZeile } from "@/components/ui/collapsible";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useAnfrage } from "@/core/befehle/anfrage";
import { getDb } from "@/core/db/db";
import { useAktiverEinsatz } from "@/core/einsatz/hooks";
import { csvHerunterladen } from "@/core/export/download";
import { fehlerText } from "@/lib/formular";
import { formatZeitAmTag } from "@/lib/zeit";
import { cn } from "@/lib/utils";
import { eintragHinzufuegen, verfasserLesen } from "@/tools/einsatztagebuch/repository";
import { kraefteCsv, kraefteCsvDateiname } from "../export";
import { useEinheiten } from "../hooks";
import { anzahlText, aufteilen, formatStaerke, nachAbschnitt, staerkemeldung, STATUS_TEXT, summe } from "../logic";
import { statusSetzen } from "../repository";
import { STATUS, type Einheit, type Status } from "../schema";
import { EinheitBearbeiten, EinheitNeu } from "./einheit-formular";

export function Kraefteuebersicht() {
  const einsatz = useAktiverEinsatz();
  const einheiten = useEinheiten(einsatz?.id);
  const [formular, setFormular] = useState(false);
  // Befehlspalette „Einheit erfassen“.
  useAnfrage("einheit-neu", () => setFormular(true));

  if (einsatz === undefined) return null;
  if (einsatz === null) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Kein Einsatz aktiv</CardTitle>
          <CardDescription>Die Kräfteübersicht gehört immer zu einem Einsatz.</CardDescription>
        </CardHeader>
        <CardContent>
          <Link href="/app/einsatz/" className={buttonVariants()}>
            Einsatz anlegen oder auswählen
          </Link>
        </CardContent>
      </Card>
    );
  }
  if (!einheiten) return null;

  const { vorOrt, anfahrt, abgerueckt } = aufteilen(einheiten);
  const gruppen = nachAbschnitt(einheiten);
  const abschnitte = [...new Set(einheiten.map((e) => e.abschnitt).filter(Boolean))].sort((a, b) => a.localeCompare(b, "de"));

  return (
    <div className="@container flex flex-col gap-5">
      {einheiten.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>An der Einsatzstelle</CardTitle>
            <p className="font-mono text-4xl font-semibold tabular-nums" data-testid="gesamtstaerke">
              {formatStaerke(summe(vorOrt))}
            </p>
            <CardDescription>
              {anzahlText(vorOrt.length)} vor Ort
              {anfahrt.length > 0 && `, ${anzahlText(anfahrt.length)} in Anfahrt (${formatStaerke(summe(anfahrt))})`}. Führer, Unterführer,
              Mannschaft, Gesamt.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Staerkemeldung key={einsatz.id} einsatzId={einsatz.id} einheiten={einheiten} />
          </CardContent>
        </Card>
      )}

      {formular || einheiten.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Einheit erfassen</CardTitle>
          </CardHeader>
          <CardContent>
            <EinheitNeu
              einsatzId={einsatz.id}
              abschnitte={abschnitte}
              onErfassen={() => setFormular(true)}
              onSchliessen={einheiten.length > 0 ? () => setFormular(false) : undefined}
            />
          </CardContent>
        </Card>
      ) : (
        <Button size="lg" className="w-full sm:w-fit" onClick={() => setFormular(true)}>
          <Plus /> Einheit erfassen
        </Button>
      )}

      {gruppen.map((g) => (
        <section key={g.name} aria-label={g.name || "Ohne Abschnitt"} className="flex flex-col gap-2" data-testid="abschnitt">
          <h2 className="flex flex-wrap items-baseline justify-between gap-x-4 text-lg font-semibold">
            {g.name || (gruppen.length > 1 ? "Ohne Abschnitt" : "Einheiten")}
            <span className="font-mono tabular-nums">{formatStaerke(g.vorOrt)}</span>
          </h2>
          <Liste einheiten={g.einheiten} abschnitte={abschnitte} />
        </section>
      ))}

      {abgerueckt.length > 0 && (
        <Collapsible className="rounded-xl border px-4 py-1">
          <CollapsibleZeile>Abgerückt ({abgerueckt.length})</CollapsibleZeile>
          <CollapsibleContent className="pb-3">
            <Liste einheiten={abgerueckt} abschnitte={abschnitte} />
          </CollapsibleContent>
        </Collapsible>
      )}

      {einheiten.length > 0 && (
        <Button
          variant="outline"
          className="w-full sm:w-fit"
          onClick={() => csvHerunterladen(kraefteCsvDateiname(einsatz), kraefteCsv(einheiten))}
        >
          <Download /> Kräfte als CSV
        </Button>
      )}
    </div>
  );
}

/** Stärkemeldung als Text: ins Tagebuch eintragen oder kopieren. */
function Staerkemeldung({ einsatzId, einheiten }: { einsatzId: string; einheiten: Einheit[] }) {
  const [meldung, setMeldung] = useState<string | null>(null);
  const text = staerkemeldung(einheiten);

  async function eintragen() {
    try {
      const db = getDb();
      const eintrag = await eintragHinzufuegen(db, { einsatzId, art: "Meldung", inhalt: text, verfasser: await verfasserLesen(db) });
      setMeldung(`Als Nr. ${eintrag.nr} ins Tagebuch eingetragen.`);
    } catch (e) {
      setMeldung(fehlerText(e));
    }
  }

  async function kopieren() {
    try {
      await navigator.clipboard.writeText(text);
      setMeldung("Kopiert.");
    } catch {
      setMeldung("Kopieren nicht möglich. Bitte den Text markieren.");
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="rounded-md bg-muted p-3 text-sm select-all" data-testid="staerkemeldung">
        {text}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" onClick={() => void eintragen()}>
          <NotebookPen /> Ins Tagebuch eintragen
        </Button>
        <Button variant="ghost" onClick={() => void kopieren()}>
          <Copy /> Kopieren
        </Button>
        <p role="status" className="text-sm text-muted-foreground">
          {meldung}
        </p>
      </div>
    </div>
  );
}

function Liste({ einheiten, abschnitte }: { einheiten: Einheit[]; abschnitte: string[] }) {
  return (
    <ul className="flex flex-col divide-y overflow-hidden rounded-xl border bg-card">
      {einheiten.map((e) => (
        <Zeile key={e.id} einheit={e} abschnitte={abschnitte} />
      ))}
    </ul>
  );
}

function Zeile({ einheit: e, abschnitte }: { einheit: Einheit; abschnitte: string[] }) {
  const [bearbeiten, setBearbeiten] = useState(false);
  const jetzt = new Date();
  const zeiten = [
    e.angekommenAm && `an ${formatZeitAmTag(e.angekommenAm, jetzt)}`,
    e.abgeruecktAm && `ab ${formatZeitAmTag(e.abgeruecktAm, jetzt)}`,
  ].filter(Boolean);

  return (
    <li className="flex flex-col gap-3 p-3" data-testid="einheit" data-rufname={e.rufname}>
      <div className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2 @2xl:grid-cols-[1fr_8rem_12rem_auto]">
        <div className="min-w-0">
          <p className={cn("font-semibold break-words", e.status === "anfahrt" && "text-muted-foreground")}>{e.rufname}</p>
          <p className="text-sm break-words text-muted-foreground tabular-nums">{[...zeiten, e.bemerkung].filter(Boolean).join(" · ")}</p>
        </div>
        <p className="text-right font-mono text-lg tabular-nums @2xl:text-left">{formatStaerke(e.staerke)}</p>
        <NativeSelect
          aria-label={`Status ${e.rufname}`}
          value={e.status}
          onChange={(ev) => void statusSetzen(getDb(), e.id, ev.target.value as Status)}
        >
          {STATUS.map((s) => (
            <NativeSelectOption key={s} value={s}>
              {STATUS_TEXT[s]}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <Button
          size="icon"
          variant="ghost"
          className="justify-self-end"
          aria-label={`${e.rufname} bearbeiten`}
          aria-expanded={bearbeiten}
          onClick={() => setBearbeiten(!bearbeiten)}
        >
          <Pencil />
        </Button>
      </div>
      {bearbeiten && <EinheitBearbeiten einheit={e} abschnitte={abschnitte} onFertig={() => setBearbeiten(false)} />}
    </li>
  );
}
