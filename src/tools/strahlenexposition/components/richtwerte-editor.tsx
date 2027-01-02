"use client";

// Sitzungen sind veränderliche Objekte; der React Compiler darf hier nichts zwischenspeichern.
"use no memo";

import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getDb } from "@/core/db/db";
import { useSitzung } from "@/core/sync/hooks";
import { richtwerteSpeichern, uebernommeneRichtwerteVerwerfen } from "../repository";
import { richtwerteFormularSchema, type Richtwert, type RichtwerteFormularWerte } from "../schema";

function alsText(richtwerte: Richtwert[]): RichtwerteFormularWerte {
  return { werte: richtwerte.map((r) => ({ grenzeMsv: String(r.grenzeMsv).replace(".", ",") })) };
}

/**
 * Richtwerte anpassen; gilt für alle Einsätze auf diesem Gerät. Hat der Einsatz Richtwerte vom Host
 * oder aus einer Sicherung (`uebernommenFuer`), sind sie hier nur zu sehen und lassen sich verwerfen.
 * Ein Gast in laufender Sitzung kann das nicht, sonst wichen die Ampeln wieder ab.
 */
export function RichtwerteEditor({
  richtwerte,
  uebernommenFuer = null,
}: {
  richtwerte: Richtwert[];
  uebernommenFuer?: string | null;
}) {
  const sitzung = useSitzung();
  const vomHost = sitzung?.rolle === "gast" && sitzung.status !== "abgelehnt" && sitzung.einsatz?.id === uebernommenFuer;
  const [meldung, setMeldung] = useState<string | null>(null);
  const form = useForm({ resolver: zodResolver(richtwerteFormularSchema), defaultValues: alsText(richtwerte) });

  async function speichern({ werte }: z.output<typeof richtwerteFormularSchema>) {
    await richtwerteSpeichern(
      getDb(),
      richtwerte.map((r, i) => ({ ...r, grenzeMsv: werte[i].grenzeMsv })),
    );
    setMeldung("Gespeichert.");
  }

  async function zuruecksetzen() {
    await richtwerteSpeichern(getDb(), null);
    // Die Standardwerte kommen über `richtwerte` zurück; der Aufrufer baut das Formular dann neu auf.
    form.clearErrors();
    setMeldung("Standardwerte wiederhergestellt.");
  }

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit(speichern, () => setMeldung(null))}
      className="flex flex-col gap-3"
      aria-label="Richtwerte"
    >
      <Table>
        <TableHeader className="text-muted-foreground">
          <TableRow className="border-b">
            <TableHead className="py-2 pr-3 font-medium">Einsatzanlass</TableHead>
            <TableHead className="py-2 pr-3 font-medium">Richtwert (mSv)</TableHead>
            <TableHead className="py-2 font-medium">Hinweis</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {richtwerte.map((r, i) => (
            <TableRow key={r.id} className="border-b align-top">
              <TableCell className="py-2 pr-3">{r.bezeichnung}</TableCell>
              <TableCell className="py-2 pr-3">
                <Controller
                  name={`werte.${i}.grenzeMsv`}
                  control={form.control}
                  render={({ field, fieldState }) => (
                    <div className="flex flex-col gap-1">
                      <Input
                        {...field}
                        aria-label={`Richtwert ${r.bezeichnung}`}
                        aria-invalid={fieldState.invalid}
                        inputMode="decimal"
                        readOnly={uebernommenFuer !== null}
                        className="h-11 w-24"
                      />
                      {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                    </div>
                  )}
                />
              </TableCell>
              <TableCell className="py-2 text-muted-foreground">{r.hinweis}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {uebernommenFuer === null ? (
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="secondary">
            Richtwerte speichern
          </Button>
          <Button type="button" variant="ghost" onClick={() => void zuruecksetzen()}>
            Standardwerte
          </Button>
        </div>
      ) : (
        <div className="flex flex-col items-start gap-2" data-testid="richtwerte-uebernommen">
          <p className="text-sm">
            {vomHost
              ? "In der gemeinsamen Sitzung gelten die Richtwerte des Hosts. Ändern lassen sie sich dort."
              : "Für diesen Einsatz gelten die Richtwerte aus der gemeinsamen Sitzung oder der importierten Sicherung."}
          </p>
          {!vomHost && (
            <Button type="button" variant="outline" onClick={() => void uebernommeneRichtwerteVerwerfen(getDb(), uebernommenFuer)}>
              Richtwerte dieses Geräts verwenden
            </Button>
          )}
        </div>
      )}
      {meldung && <p role="status">{meldung}</p>}
    </form>
  );
}
