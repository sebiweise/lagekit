"use client";

import { useEffect, useState } from "react";
import { Controller, FormProvider, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Save, Undo2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { getDb } from "@/core/db/db";
import { fehlerText } from "@/lib/formular";
import { zahlLesen } from "@/lib/zahl";
import { formatZeit, zuDatetimeLocal } from "@/lib/zeit";
import { formatOdl } from "@/tools/strahlenexposition/logic";
import { odlEinheitSchema } from "@/tools/strahlenexposition/schema";
import { useOdlWerte } from "../hooks";
import { ART, FORM_TEXT, groesseText, lageText, namensvorschlag } from "../logic";
import { markierungAendern, markierungAnlegen } from "../repository";
import {
  FORMEN,
  MARKIERUNG_ARTEN,
  markierungFormularSchema,
  type Form,
  type Markierung,
  type MarkierungArt,
  type MarkierungFormularWerte,
  type Punkt,
} from "../schema";
import { formZeichnen, type KartenObjekt } from "./zeichnen";

/**
 * Markierung anlegen oder ändern. Die Lage kommt vom Tippen auf die Karte (`punkte`);
 * der Entwurf erscheint dort gestrichelt, solange das Formular offen ist.
 */
export function MarkierungFormular({
  einsatzId,
  karte,
  markierung,
  vorhandene,
  punkte,
  onPunkte,
  onForm,
  onFertig,
}: {
  einsatzId: string;
  karte: KartenObjekt | null;
  /** Zu ändernde Markierung; ohne sie entsteht eine neue. */
  markierung: Markierung | null;
  vorhandene: readonly Markierung[];
  punkte: Punkt[];
  onPunkte: (punkte: Punkt[]) => void;
  onForm: (form: Form) => void;
  onFertig: () => void;
}) {
  const [fehler, setFehler] = useState<string | null>(null);
  const werte = useOdlWerte(einsatzId);
  const messung = markierung?.messung;
  const form = useForm({
    resolver: zodResolver(markierungFormularSchema),
    defaultValues: {
      art: markierung?.art ?? "messpunkt",
      form: markierung?.form ?? "punkt",
      bezeichnung: markierung?.bezeichnung ?? namensvorschlag("messpunkt", vorhandene),
      bemerkung: markierung?.bemerkung ?? "",
      radius: markierung?.radiusM?.toLocaleString("de-DE", { useGrouping: false }) ?? "50",
      odl: messung?.odl.toLocaleString("de-DE", { useGrouping: false, maximumFractionDigits: 6 }) ?? "",
      odlEinheit: messung?.odlEinheit ?? "µSv/h",
      gemessenAm: zuDatetimeLocal(messung ? new Date(messung.zeitpunkt) : new Date()),
    } satisfies MarkierungFormularWerte,
  });
  const { control, setValue, getValues } = form;
  const art = useWatch({ control, name: "art" });
  const gewaehlteForm = useWatch({ control, name: "form" });
  const radiusM = zahlLesen(useWatch({ control, name: "radius" }));

  useEffect(() => {
    if (!karte) return;
    const ebene = karte.L.layerGroup(formZeichnen(karte.L, { art, form: gewaehlteForm, punkte, radiusM }, true)).addTo(karte.m);
    return () => {
      ebene.remove();
    };
  }, [karte, art, gewaehlteForm, punkte, radiusM]);

  function formWaehlen(neu: Form) {
    setValue("form", neu);
    onForm(neu);
  }

  function artWaehlen(neu: MarkierungArt) {
    // Der Vorschlag wandert mit der Art mit, eigener Text bleibt.
    const eigenerName = getValues("bezeichnung") !== namensvorschlag(art, vorhandene);
    setValue("art", neu);
    if (!eigenerName) setValue("bezeichnung", namensvorschlag(neu, vorhandene));
    if (!markierung) formWaehlen(ART[neu].form);
  }

  async function absenden(ergebnis: z.output<typeof markierungFormularSchema>) {
    setFehler(null);
    const fehlend = ergebnis.form === "flaeche" ? 3 - punkte.length : 1 - punkte.length;
    if (fehlend > 0) {
      setFehler(
        ergebnis.form === "flaeche"
          ? `Bitte noch ${fehlend === 1 ? "eine Ecke" : `${fehlend} Ecken`} auf der Karte antippen.`
          : "Bitte den Ort auf der Karte antippen.",
      );
      return;
    }
    const eingabe = { ...ergebnis, punkte };
    try {
      if (markierung) await markierungAendern(getDb(), markierung.id, eingabe);
      else await markierungAnlegen(getDb(), einsatzId, eingabe);
      onFertig();
    } catch (e) {
      setFehler(fehlerText(e));
    }
  }

  const lage =
    punkte.length === 0
      ? gewaehlteForm === "flaeche"
        ? "Ecken der Fläche nacheinander auf der Karte antippen."
        : "Ort auf der Karte antippen."
      : gewaehlteForm === "flaeche" && punkte.length < 3
        ? `${punkte.length} von mindestens 3 Ecken gesetzt.`
        : [lageText({ form: gewaehlteForm, punkte }), groesseText({ form: gewaehlteForm, punkte, radiusM })].filter(Boolean).join(" · ");

  return (
    <FormProvider {...form}>
      <form
        noValidate
        onSubmit={(e) => void form.handleSubmit(absenden)(e)}
        className="@container flex flex-col gap-4 rounded-xl border bg-card p-4"
        aria-label={markierung ? `${markierung.bezeichnung} bearbeiten` : "Markierung setzen"}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p role="status" className="font-medium" data-testid="markierung-lage">
            {lage}
          </p>
          {gewaehlteForm === "flaeche" && punkte.length > 0 && (
            <Button type="button" size="sm" variant="outline" onClick={() => onPunkte(punkte.slice(0, -1))}>
              <Undo2 /> Letzte Ecke entfernen
            </Button>
          )}
        </div>
        <div className="grid gap-4 @xl:grid-cols-2 @4xl:grid-cols-3">
          <Controller
            name="art"
            control={control}
            render={({ field }) => (
              <Field>
                <FieldLabel htmlFor="mk-art">Art</FieldLabel>
                <NativeSelect {...field} id="mk-art" onChange={(e) => artWaehlen(e.target.value as MarkierungArt)}>
                  {MARKIERUNG_ARTEN.map((a) => (
                    <NativeSelectOption key={a} value={a}>
                      {ART[a].name}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </Field>
            )}
          />
          <div className="flex flex-col gap-1.5">
            <span id="mk-form" className="text-sm font-medium">
              Form
            </span>
            <ToggleGroup
              aria-labelledby="mk-form"
              variant="outline"
              className="grid w-full grid-cols-3"
              value={[gewaehlteForm]}
              onValueChange={(wert) => {
                if (wert[0]) formWaehlen(wert[0] as Form);
              }}
            >
              {FORMEN.map((f) => (
                <ToggleGroupItem key={f} value={f} className="px-2">
                  {FORM_TEXT[f]}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
          {gewaehlteForm === "kreis" && <TextFeld name="radius" label="Radius (m)" inputMode="decimal" />}
          <TextFeld name="bezeichnung" label="Bezeichnung *" />
          {art === "messpunkt" && (
            <>
              <Controller
                name="odl"
                control={control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="mk-odl">Ortsdosisleistung (ODL)</FieldLabel>
                    <div className="flex gap-2">
                      <Input {...field} id="mk-odl" inputMode="decimal" autoComplete="off" aria-invalid={fieldState.invalid} className="min-w-0 flex-1" placeholder="leer = nicht gemessen" />
                      <Controller
                        name="odlEinheit"
                        control={control}
                        render={({ field: einheit }) => (
                          <NativeSelect {...einheit} aria-label="Einheit der ODL" className="w-28">
                            {odlEinheitSchema.options.map((e) => (
                              <NativeSelectOption key={e} value={e}>
                                {e}
                              </NativeSelectOption>
                            ))}
                          </NativeSelect>
                        )}
                      />
                    </div>
                    {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                  </Field>
                )}
              />
              <TextFeld name="gemessenAm" label="Gemessen am" type="datetime-local" />
              {werte && werte.length > 0 && (
                <Field>
                  <FieldLabel htmlFor="mk-uebernehmen">Wert aus der Strahlenexposition</FieldLabel>
                  <NativeSelect
                    id="mk-uebernehmen"
                    value=""
                    onChange={(e) => {
                      const w = werte[Number(e.target.value)];
                      setValue("odl", w.odl.toLocaleString("de-DE", { useGrouping: false, maximumFractionDigits: 6 }));
                      setValue("odlEinheit", w.odlEinheit);
                      setValue("gemessenAm", zuDatetimeLocal(new Date(w.beginn)));
                      if (!markierung) setValue("bezeichnung", w.ort);
                    }}
                  >
                    <NativeSelectOption value="" disabled>
                      Übernehmen …
                    </NativeSelectOption>
                    {werte.map((w, i) => (
                      <NativeSelectOption key={w.ort} value={i}>
                        {w.ort}: {formatOdl(w.odl, w.odlEinheit)} ({formatZeit(w.beginn)})
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </Field>
              )}
            </>
          )}
          <TextFeld name="bemerkung" label="Bemerkung" />
        </div>
        {fehler && (
          <p role="alert" className="text-sm text-destructive">
            {fehler}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="submit">
            <Save /> {markierung ? "Änderung speichern" : "Markierung speichern"}
          </Button>
          <Button type="button" variant="ghost" onClick={onFertig}>
            <X /> Abbrechen
          </Button>
        </div>
      </form>
    </FormProvider>
  );
}

function TextFeld({
  name,
  label,
  ...rest
}: { name: "radius" | "bezeichnung" | "bemerkung" | "gemessenAm"; label: string } & Pick<React.ComponentProps<"input">, "inputMode" | "type">) {
  return (
    <Controller<MarkierungFormularWerte>
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={`mk-${name}`}>{label}</FieldLabel>
          <Input {...rest} {...field} id={`mk-${name}`} autoComplete="off" aria-invalid={fieldState.invalid} />
          {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
        </Field>
      )}
    />
  );
}
