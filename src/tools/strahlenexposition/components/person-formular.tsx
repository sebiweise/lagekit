"use client";

import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Save, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { getDb } from "@/core/db/db";
import { fehlerText } from "@/lib/formular";
import { personAendern, personAnlegen } from "../repository";
import { STANDARD_RICHTWERT_ID } from "../richtwerte";
import { personFormularSchema, type Person, type PersonFormularWerte, type Richtwert } from "../schema";

/** Person anlegen oder, mit `person`, Name, Trupp und Richtwert ändern. Die Aufenthalte bleiben dabei erhalten. */
export function PersonFormular({
  person,
  einsatzId,
  richtwerte,
  trupps,
}: {
  person?: Person;
  einsatzId: string;
  richtwerte: Richtwert[];
  trupps: string[];
}) {
  const [fehler, setFehler] = useState<string | null>(null);
  const p = person ? `person-${person.id}` : "person";
  const gespeichert: PersonFormularWerte = person
    ? { name: person.name, trupp: person.trupp, richtwertId: person.richtwertId }
    : { name: "", trupp: "", richtwertId: STANDARD_RICHTWERT_ID };
  const form = useForm({
    resolver: zodResolver(personFormularSchema),
    defaultValues: gespeichert,
    // Ändert ein anderes Gerät der Sitzung die Person, übernehmen unberührte Felder den neuen Stand.
    values: person ? gespeichert : undefined,
    resetOptions: { keepDirtyValues: true, keepErrors: true },
  });
  const { isDirty } = form.formState;

  async function absenden(werte: z.output<typeof personFormularSchema>) {
    setFehler(null);
    if (person) {
      try {
        await personAendern(getDb(), person.id, werte);
        form.reset(werte);
      } catch (e) {
        setFehler(fehlerText(e));
      }
      return;
    }
    // Feld sofort leeren, damit schon die nächste Person getippt werden kann, während gespeichert wird.
    form.resetField("name");
    form.setFocus("name");
    try {
      await personAnlegen(getDb(), { einsatzId, ...werte });
    } catch (e) {
      if (!form.getValues("name")) form.setValue("name", werte.name);
      setFehler(fehlerText(e));
    }
  }

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit(absenden)}
      className="grid grid-cols-1 gap-4 @xl:grid-cols-[2fr_1.5fr_2fr_auto] @xl:items-start"
      aria-label={person ? `${person.name} bearbeiten` : "Person anlegen"}
    >
      <Controller
        name="name"
        control={form.control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={`${p}-name`}>Name *</FieldLabel>
            <Input {...field} id={`${p}-name`} aria-required aria-invalid={fieldState.invalid} autoComplete="off" />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />
      <Controller
        name="trupp"
        control={form.control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={`${p}-trupp`}>Trupp</FieldLabel>
            <Input
              {...field}
              id={`${p}-trupp`}
              aria-invalid={fieldState.invalid}
              autoComplete="off"
              list={`${p}-trupps`}
              placeholder="z. B. AT 1"
            />
            <datalist id={`${p}-trupps`}>
              {trupps.map((t) => (
                <NativeSelectOption key={t} value={t} />
              ))}
            </datalist>
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />
      <Controller
        name="richtwertId"
        control={form.control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={`${p}-richtwert`}>Richtwert</FieldLabel>
            <NativeSelect {...field} id={`${p}-richtwert`} aria-invalid={fieldState.invalid}>
              {richtwerte.map((r) => (
                <NativeSelectOption key={r.id} value={r.id}>
                  {r.bezeichnung} ({r.grenzeMsv} mSv)
                </NativeSelectOption>
              ))}
            </NativeSelect>
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />
      {/* Abstand wie eine Feldbeschriftung, damit der Knopf auf Höhe der Felder steht. */}
      {person ? (
        <Button type="submit" variant="secondary" className="@xl:mt-[1.375rem]" disabled={!isDirty}>
          <Save /> Speichern
        </Button>
      ) : (
        <Button type="submit" className="@xl:mt-[1.375rem]">
          <UserPlus /> Person anlegen
        </Button>
      )}
      {fehler && (
        <p role="alert" className="text-sm text-destructive @xl:col-span-4">
          {fehler}
        </p>
      )}
    </form>
  );
}
