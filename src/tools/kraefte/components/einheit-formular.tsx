"use client";

import { useEffect, useState } from "react";
import { Controller, FormProvider, useForm, useFormContext, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Plus, Save, Trash2, X } from "lucide-react";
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
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { getDb } from "@/core/db/db";
import { fehlerText } from "@/lib/formular";
import { zuDatetimeLocal } from "@/lib/zeit";
import { VorschlagFeld } from "@/tools/einsatztagebuch/components/vorschlag-feld";
import { formatStaerke, GRUNDSTAERKEN, STATUS_TEXT } from "../logic";
import { einheitAendern, einheitAnlegen, einheitLoeschen } from "../repository";
import {
  einheitBearbeitenSchema,
  einheitFormularSchema,
  STATUS,
  type Einheit,
  type EinheitBearbeitenWerte,
  type EinheitFormularWerte,
} from "../schema";

const LEER: EinheitFormularWerte = { rufname: "", staerke: "0/1/8", abschnitt: "", bemerkung: "", status: "einsatz" };

/** Neue Einheit; Abschnitt und Status bleiben für die nächste stehen. */
export function EinheitNeu({
  einsatzId,
  abschnitte,
  onErfassen,
  onSchliessen,
}: {
  einsatzId: string;
  abschnitte: string[];
  /** Vor dem Speichern: hält das Formular offen, auch wenn es danach schon Einheiten gibt. */
  onErfassen: () => void;
  onSchliessen?: () => void;
}) {
  const [fehler, setFehler] = useState<string | null>(null);
  const form = useForm({ resolver: zodResolver(einheitFormularSchema), defaultValues: LEER });
  const { setFocus } = form;
  useEffect(() => setFocus("rufname"), [setFocus]);

  async function absenden(werte: z.output<typeof einheitFormularSchema>) {
    setFehler(null);
    onErfassen();
    const gesendet = form.getValues();
    form.reset({ ...LEER, abschnitt: gesendet.abschnitt, status: gesendet.status });
    form.setFocus("rufname");
    try {
      await einheitAnlegen(getDb(), { einsatzId, ...werte });
    } catch (e) {
      form.reset(gesendet);
      setFehler(fehlerText(e));
    }
  }

  return (
    <FormProvider {...form}>
      <form
        noValidate
        onSubmit={(e) => void form.handleSubmit(absenden)(e)}
        className="@container flex flex-col gap-4"
        aria-label="Einheit erfassen"
      >
        <Stammfelder id="einheit" abschnitte={abschnitte}>
          <Controller
            name="status"
            control={form.control}
            render={({ field }) => (
              <Field>
                <FieldLabel htmlFor="einheit-status">Status</FieldLabel>
                <NativeSelect {...field} id="einheit-status">
                  {STATUS.filter((s) => s !== "abgerueckt").map((s) => (
                    <NativeSelectOption key={s} value={s}>
                      {STATUS_TEXT[s]}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </Field>
            )}
          />
        </Stammfelder>
        {fehler && <Fehler text={fehler} />}
        <div className="flex flex-wrap gap-2">
          <Button type="submit">
            <Plus /> Einheit erfassen
          </Button>
          {onSchliessen && (
            <Button type="button" variant="ghost" onClick={onSchliessen}>
              <X /> Schließen
            </Button>
          )}
        </div>
      </form>
    </FormProvider>
  );
}

/** Angaben und Zeiten einer Einheit berichtigen oder sie löschen. */
export function EinheitBearbeiten({ einheit, abschnitte, onFertig }: { einheit: Einheit; abschnitte: string[]; onFertig: () => void }) {
  const [fehler, setFehler] = useState<string | null>(null);
  const zeit = (iso: string | null) => (iso ? zuDatetimeLocal(new Date(iso)) : "");
  const [schema] = useState(() => einheitBearbeitenSchema(einheit));
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      rufname: einheit.rufname,
      staerke: formatStaerke(einheit.staerke),
      abschnitt: einheit.abschnitt,
      bemerkung: einheit.bemerkung,
      angekommenAm: zeit(einheit.angekommenAm),
      abgeruecktAm: zeit(einheit.abgeruecktAm),
    } satisfies EinheitBearbeitenWerte,
  });
  const id = `einheit-${einheit.id}`;

  async function absenden(werte: z.output<typeof schema>) {
    setFehler(null);
    const { dirtyFields } = form.formState;
    const { angekommenAm, abgeruecktAm, ...rest } = werte;
    try {
      // Das Feld kennt nur volle Minuten: unberührte Zeiten behalten ihre Sekunden.
      await einheitAendern(getDb(), einheit.id, {
        ...rest,
        ...(dirtyFields.angekommenAm && { angekommenAm }),
        ...(dirtyFields.abgeruecktAm && { abgeruecktAm }),
      });
      onFertig();
    } catch (e) {
      setFehler(fehlerText(e));
    }
  }

  return (
    <FormProvider {...form}>
      <form
        noValidate
        onSubmit={(e) => void form.handleSubmit(absenden)(e)}
        className="@container flex flex-col gap-4"
        aria-label={`${einheit.rufname} bearbeiten`}
      >
        <Stammfelder id={id} abschnitte={abschnitte} />
        {einheit.angekommenAm || einheit.abgeruecktAm ? (
          <div className="grid gap-4 @xl:grid-cols-2">
            {(["angekommenAm", "abgeruecktAm"] as const)
              .filter((name) => einheit[name])
              .map((name) => (
                <Controller
                  key={name}
                  name={name}
                  control={form.control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel htmlFor={`${id}-${name}`}>{name === "angekommenAm" ? "Ankunft" : "Abgerückt"}</FieldLabel>
                      <Input {...field} id={`${id}-${name}`} type="datetime-local" aria-invalid={fieldState.invalid} />
                      {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                    </Field>
                  )}
                />
              ))}
          </div>
        ) : null}
        {fehler && <Fehler text={fehler} />}
        <div className="flex flex-wrap gap-2">
          <Button type="submit">
            <Save /> Speichern
          </Button>
          <Button type="button" variant="ghost" onClick={onFertig}>
            <X /> Abbrechen
          </Button>
          <AlertDialog>
            <AlertDialogTrigger render={<Button type="button" variant="outline" className="sm:ml-auto" />}>
              <Trash2 /> Einheit löschen
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{einheit.rufname} löschen?</AlertDialogTitle>
                <AlertDialogDescription>
                  Die Einheit verschwindet aus Übersicht und Bericht. Ist sie nur abgefahren, stattdessen den Status „Abgerückt“
                  wählen. Löschen lässt sich nicht rückgängig machen.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Abbrechen</AlertDialogCancel>
                <AlertDialogAction onClick={() => void einheitLoeschen(getDb(), einheit.id)}>
                  <Trash2 /> Löschen
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </form>
    </FormProvider>
  );
}

function Fehler({ text }: { text: string }) {
  return (
    <p role="alert" className="text-sm text-destructive">
      {text}
    </p>
  );
}

/** Rufname, Stärke, Abschnitt und Bemerkung; `children` steht neben dem Abschnitt. */
function Stammfelder({ id, abschnitte, children }: { id: string; abschnitte: string[]; children?: React.ReactNode }) {
  const { control, setValue, formState } = useFormContext<Omit<EinheitFormularWerte, "status">>();
  const staerke = useWatch({ control, name: "staerke" });
  return (
    <>
      <div className="grid gap-4 @xl:grid-cols-2 @xl:items-start">
        <Controller
          name="rufname"
          control={control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={`${id}-rufname`}>Funkrufname *</FieldLabel>
              <Input
                {...field}
                id={`${id}-rufname`}
                aria-required
                aria-invalid={fieldState.invalid}
                autoComplete="off"
                autoCorrect="off"
                placeholder="z. B. Florian Nord 1/46-1"
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
        <Controller
          name="staerke"
          control={control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={`${id}-staerke`}>Stärke (Führer/Unterführer/Mannschaft)</FieldLabel>
              <div className="flex flex-col gap-2">
                <Input {...field} id={`${id}-staerke`} aria-required aria-invalid={fieldState.invalid} autoComplete="off" className="font-mono" />
                <ToggleGroup
                  aria-label="Grundstärke übernehmen"
                  variant="outline"
                  className="grid w-full grid-cols-4"
                  value={[staerke]}
                  onValueChange={(wert) => {
                    if (wert[0]) setValue("staerke", wert[0] as string, { shouldDirty: true, shouldValidate: formState.isSubmitted });
                  }}
                >
                  {GRUNDSTAERKEN.map((g) => (
                    <ToggleGroupItem key={g.name} value={g.wert} className="px-1">
                      {g.name}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </div>
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
      </div>
      <div className={children ? "grid gap-4 @xl:grid-cols-3" : "grid gap-4 @xl:grid-cols-2"}>
        <Controller
          name="abschnitt"
          control={control}
          render={({ field }) => (
            <Field>
              <FieldLabel htmlFor={`${id}-abschnitt`}>Abschnitt</FieldLabel>
              <VorschlagFeld {...field} id={`${id}-abschnitt`} vorschlaege={abschnitte} placeholder="z. B. Nord" />
            </Field>
          )}
        />
        {children}
        <Controller
          name="bemerkung"
          control={control}
          render={({ field }) => (
            <Field>
              <FieldLabel htmlFor={`${id}-bemerkung`}>Bemerkung</FieldLabel>
              <Input {...field} id={`${id}-bemerkung`} autoComplete="off" placeholder="z. B. 4 Atemschutz" />
            </Field>
          )}
        />
      </div>
    </>
  );
}
