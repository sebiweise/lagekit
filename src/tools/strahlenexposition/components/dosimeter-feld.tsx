"use client";

import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { getDb } from "@/core/db/db";
import { fehlerText } from "@/lib/formular";
import { cn } from "@/lib/utils";
import { dosimeterSetzen } from "../repository";
import { dosimeterText, type Aufenthalt } from "../schema";

const dosimeterFormularSchema = z.object({ dosimeterMsv: dosimeterText });

const alsText = (wertMsv: number | null) => (wertMsv === null ? "" : String(wertMsv).replace(".", ","));

/**
 * Abgelesener Dosimeterwert eines Aufenthalts; speichert beim Verlassen des Felds.
 * Trägt ein anderes Gerät der Sitzung einen Wert ein, übernimmt ihn das Feld, solange hier
 * nichts getippt wurde. Ein unverändertes Feld speichert nie, sonst käme der alte Wert zurück.
 */
export function DosimeterFeld({
  aufenthalt,
  className,
  ...props
}: { aufenthalt: Aufenthalt } & Omit<React.ComponentProps<typeof Input>, "value" | "onChange" | "onBlur">) {
  const [fehler, setFehler] = useState<string | null>(null);
  const gespeichert = alsText(aufenthalt.dosimeterMsv);
  const form = useForm({
    resolver: zodResolver(dosimeterFormularSchema),
    mode: "onBlur",
    defaultValues: { dosimeterMsv: gespeichert },
    values: { dosimeterMsv: gespeichert },
    resetOptions: { keepDirtyValues: true, keepErrors: true },
  });
  const { isDirty } = form.formState;

  const speichern = form.handleSubmit(async ({ dosimeterMsv }) => {
    setFehler(null);
    try {
      await dosimeterSetzen(getDb(), aufenthalt.id, dosimeterMsv);
      // Ab hier gilt der getippte Wert als gespeichert; spätere Änderungen anderer Geräte kommen wieder an.
      form.reset({ dosimeterMsv: alsText(dosimeterMsv) });
    } catch (e) {
      setFehler(fehlerText(e));
    }
  });

  return (
    <Controller
      name="dosimeterMsv"
      control={form.control}
      render={({ field, fieldState }) => (
        <span className="flex flex-col gap-1">
          <Input
            {...props}
            {...field}
            inputMode="decimal"
            autoComplete="off"
            aria-invalid={fieldState.invalid || fehler !== null}
            className={cn(className)}
            onBlur={() => {
              field.onBlur();
              if (isDirty) void speichern();
            }}
          />
          {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          {fehler && <FieldError>{fehler}</FieldError>}
        </span>
      )}
    />
  );
}
