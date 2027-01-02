"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Download, FileArchive, Lock, Pencil, RotateCcw, Trash2 } from "lucide-react";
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
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { anfrageOffen, useAnfrage } from "@/core/befehle/anfrage";
import { getDb } from "@/core/db/db";
import { exportHref } from "@/core/export/hooks";
import { t } from "@/i18n";
import { formatDatumZeit } from "@/lib/zeit";
import { useAktiverEinsatz, useEinsaetze } from "../hooks";
import {
  aktivenEinsatzSetzen,
  einsatzAbschliessen,
  einsatzLoeschen,
  einsatzWiederOeffnen,
  offeneVorgaenge,
} from "../repository";
import type { Einsatz } from "../schema";
import { EinsatzFormular } from "./einsatz-formular";
import { einsaetzeSichern } from "./sicherung";

export function EinsatzListe() {
  const einsaetze = useEinsaetze();
  const aktiver = useAktiverEinsatz();
  const [gerade, setGerade] = useState<string | null>(null);

  if (einsaetze === undefined) return null;
  if (einsaetze.length === 0) {
    return <p className="rounded-xl border border-dashed p-6 text-muted-foreground">{t.einsatz.leer}</p>;
  }

  return (
    <ul className="flex flex-col gap-4">
      {/* Der ausgewählte Einsatz steht immer oben. */}
      {[...einsaetze].sort((a, b) => Number(b.id === aktiver?.id) - Number(a.id === aktiver?.id)).map((einsatz) => (
        <li key={einsatz.id}>
          <EinsatzEintrag
            einsatz={einsatz}
            ausgewaehlt={aktiver?.id === einsatz.id}
            geradeAbgeschlossen={gerade === einsatz.id}
            onAbgeschlossen={() => setGerade(einsatz.id)}
          />
        </li>
      ))}
    </ul>
  );
}

function EinsatzEintrag({
  einsatz,
  ausgewaehlt,
  geradeAbgeschlossen,
  onAbgeschlossen,
}: {
  einsatz: Einsatz;
  ausgewaehlt: boolean;
  geradeAbgeschlossen: boolean;
  onAbgeschlossen: () => void;
}) {
  const [bearbeiten, setBearbeiten] = useState(() => ausgewaehlt && anfrageOffen("einsatz-bearbeiten"));
  const db = getDb();
  // Befehlspalette „Einsatz bearbeiten“: Formular des ausgewählten Einsatzes öffnen.
  useAnfrage(
    "einsatz-bearbeiten",
    () => {
      setBearbeiten(true);
      requestAnimationFrame(() => {
        const feld = document.getElementById(`einsatz-${einsatz.id}-stichwort`);
        feld?.scrollIntoView({ block: "center" });
        feld?.focus();
      });
    },
    ausgewaehlt,
  );
  const [offen, setOffen] = useState<string[]>([]);
  const [rueckfrage, setRueckfrage] = useState(false);

  /** Ohne laufende Vorgänge sofort; sonst erst zeigen, wer noch im Bereich ist. */
  async function abschliessen() {
    const laufend = await offeneVorgaenge(db, einsatz.id);
    if (laufend.length > 0) {
      setOffen(laufend);
      setRueckfrage(true);
      return;
    }
    await endgueltigAbschliessen();
  }

  async function endgueltigAbschliessen() {
    await einsatzAbschliessen(db, einsatz.id);
    onAbgeschlossen();
  }

  const abgeschlossen = einsatz.status === "abgeschlossen";

  return (
    <Card
      data-testid="einsatz-eintrag"
      className={ausgewaehlt ? "border-primary ring-2 ring-primary/30" : undefined}
    >
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle className="text-xl">{einsatz.stichwort}</CardTitle>
          {ausgewaehlt && <Badge>{t.einsatz.ausgewaehlt}</Badge>}
          <Badge variant={abgeschlossen ? "secondary" : "ok"}>
            {abgeschlossen ? t.einsatz.statusAbgeschlossen : t.einsatz.statusAktiv}
          </Badge>
        </div>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-1 text-sm text-muted-foreground sm:grid-cols-[auto_1fr]">
          {einsatz.ort && (
            <>
              <dt>{t.einsatz.ort}</dt>
              <dd className="text-foreground">{einsatz.ort}</dd>
            </>
          )}
          {einsatz.einheit && (
            <>
              <dt>{t.einsatz.einheit}</dt>
              <dd className="text-foreground">{einsatz.einheit}</dd>
            </>
          )}
          <dt>{t.einsatz.beginn}</dt>
          <dd className="text-foreground">{formatDatumZeit(einsatz.beginn)}</dd>
          {einsatz.ende && (
            <>
              <dt>{t.einsatz.ende}</dt>
              <dd className="text-foreground">{formatDatumZeit(einsatz.ende)}</dd>
            </>
          )}
        </dl>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {bearbeiten && (
          <div className="rounded-md border p-3 sm:p-4" data-testid="einsatz-bearbeiten">
            <h3 className="mb-3 font-semibold">{t.einsatz.bearbeitenTitel}</h3>
            <EinsatzFormular
              einsatz={einsatz}
              onGespeichert={() => setBearbeiten(false)}
              onAbbrechen={() => setBearbeiten(false)}
            />
          </div>
        )}
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          {!ausgewaehlt && (
            <Button variant="secondary" onClick={() => void aktivenEinsatzSetzen(db, einsatz.id)}>
              <CheckCircle2 /> {t.einsatz.auswaehlen}
            </Button>
          )}
          {abgeschlossen ? (
            <Button variant="outline" onClick={() => void einsatzWiederOeffnen(db, einsatz.id)}>
              <RotateCcw /> {t.einsatz.wiederOeffnen}
            </Button>
          ) : (
            <Button variant="outline" onClick={() => void abschliessen()}>
              <Lock /> {t.einsatz.abschliessen}
            </Button>
          )}
          {!bearbeiten && (
            <Button variant="outline" onClick={() => setBearbeiten(true)}>
              <Pencil /> {t.einsatz.bearbeiten}
            </Button>
          )}
          <Button variant="outline" onClick={() => void einsaetzeSichern([einsatz.id])}>
            <Download /> {t.einsatz.exportieren}
          </Button>
          <Link href={exportHref("/app/export/", einsatz.id)} className={buttonVariants({ variant: "outline" })}>
            <FileArchive /> Druck, ZIP, Mail
          </Link>
          <AlertDialog>
            <AlertDialogTrigger render={<Button variant="ghost" />}>
              <Trash2 /> {t.einsatz.loeschen}
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>„{einsatz.stichwort}“ löschen?</AlertDialogTitle>
                <AlertDialogDescription>{t.einsatz.loeschenFrage}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t.einsatz.abbrechen}</AlertDialogCancel>
                <AlertDialogAction onClick={() => void einsatzLoeschen(db, einsatz.id)}>
                  <Trash2 /> {t.einsatz.loeschenBestaetigen}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>

        <AlertDialog open={rueckfrage} onOpenChange={setRueckfrage}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t.einsatz.nochOffenTitel}</AlertDialogTitle>
              <AlertDialogDescription>{t.einsatz.nochOffenText}</AlertDialogDescription>
            </AlertDialogHeader>
            <ul className="flex max-h-60 list-disc flex-col gap-1 overflow-y-auto pl-5" data-testid="offene-vorgaenge">
              {offen.map((zeile) => (
                <li key={zeile}>{zeile}</li>
              ))}
            </ul>
            <AlertDialogFooter>
              <AlertDialogCancel>{t.einsatz.abbrechen}</AlertDialogCancel>
              <AlertDialogAction onClick={() => void endgueltigAbschliessen()}>
                <Lock /> {t.einsatz.beendenUndAbschliessen}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {geradeAbgeschlossen && abgeschlossen && (
          <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-warn bg-warn/10 p-3">
            <p>{t.einsatz.abgeschlossenHinweis}</p>
            <Button onClick={() => void einsaetzeSichern([einsatz.id])}>
              <Download /> {t.einsatz.jetztSichern}
            </Button>
          </div>
        )}

      </CardContent>
    </Card>
  );
}
