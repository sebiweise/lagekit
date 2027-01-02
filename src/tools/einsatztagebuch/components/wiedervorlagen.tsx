"use client";

import { useRef, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { AlarmClock, AlarmClockOff, AlarmClockPlus, Check, NotebookPen, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useAnfrage } from "@/core/befehle/anfrage";
import { getDb } from "@/core/db/db";
import { fehlerText } from "@/lib/formular";
import { useJetzt } from "@/lib/use-jetzt";
import { cn } from "@/lib/utils";
import { useWiedervorlagen } from "../hooks";
import {
  wiedervorlageAnlegen,
  wiedervorlageBeenden,
  wiedervorlageErledigen,
  wiedervorlageVerschieben,
} from "../repository";
import {
  istFaellig,
  restText,
  SCHNELLWAHL,
  SPAETER_MIN,
  terminText,
  wiedervorlageFormularSchema,
  type Wiedervorlage,
  type WiedervorlageFormularWerte,
} from "../wiedervorlagen";

/** Offene Wiedervorlagen des Einsatzes mit Restzeit; ohne offene bleibt nur der Knopf zum Anlegen. */
export function Wiedervorlagen({ einsatzId, onEintragen }: { einsatzId: string; onEintragen: (text: string) => void }) {
  const liste = useWiedervorlagen(einsatzId);
  const jetzt = useJetzt();
  const [formular, setFormular] = useState(false);
  const textFeld = useRef<HTMLInputElement>(null);

  // Befehlspalette „Wiedervorlage anlegen“.
  useAnfrage("wiedervorlage-neu", () => {
    setFormular(true);
    requestAnimationFrame(() => {
      textFeld.current?.scrollIntoView({ block: "center" });
      textFeld.current?.focus();
    });
  });

  if (!liste || !jetzt) return null;
  return (
    <section aria-label="Wiedervorlagen" className="@container flex flex-col gap-3">
      {liste.length > 0 && (
        <ul className="flex flex-col divide-y overflow-hidden rounded-xl border bg-card" data-testid="wiedervorlagen">
          {liste.map((w) => (
            <Zeile key={w.id} wiedervorlage={w} jetzt={jetzt} onEintragen={onEintragen} />
          ))}
        </ul>
      )}
      {formular ? (
        <Card className="py-4">
          <CardContent>
            <WiedervorlageFormular einsatzId={einsatzId} textFeld={textFeld} onFertig={() => setFormular(false)} />
          </CardContent>
        </Card>
      ) : (
        <Button variant="outline" className="w-full sm:w-fit" onClick={() => setFormular(true)}>
          <AlarmClockPlus /> Wiedervorlage anlegen
        </Button>
      )}
    </section>
  );
}

function Zeile({
  wiedervorlage: w,
  jetzt,
  onEintragen,
}: {
  wiedervorlage: Wiedervorlage;
  jetzt: Date;
  onEintragen: (text: string) => void;
}) {
  const faellig = istFaellig(w, jetzt);
  const db = getDb();
  return (
    <li
      className={cn("flex flex-col gap-3 p-3 @xl:flex-row @xl:items-center", faellig && "bg-warn/15")}
      data-testid="wiedervorlage"
      data-faellig={faellig}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <AlarmClock className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="font-medium break-words">{w.text}</p>
          <p className="text-sm text-muted-foreground tabular-nums">{terminText(w, jetzt)}</p>
        </div>
        <Badge variant={faellig ? "warn" : "outline"} className="tabular-nums">
          {restText(w, jetzt)}
        </Badge>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant={faellig ? "default" : "outline"} onClick={() => void wiedervorlageErledigen(db, w.id)}>
          <Check /> Erledigt
        </Button>
        <Button size="sm" variant="outline" onClick={() => void wiedervorlageVerschieben(db, w.id)}>
          +{SPAETER_MIN} min
        </Button>
        <SymbolKnopf
          text="Erledigt, Eintrag dazu schreiben"
          onClick={() => {
            void wiedervorlageErledigen(db, w.id);
            onEintragen(w.text);
          }}
        >
          <NotebookPen />
        </SymbolKnopf>
        {w.intervallMin !== null && (
          <SymbolKnopf text="Nicht mehr wiederholen" onClick={() => void wiedervorlageBeenden(db, w.id)}>
            <AlarmClockOff />
          </SymbolKnopf>
        )}
      </div>
    </li>
  );
}

function SymbolKnopf({ text, onClick, children }: { text: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger render={<Button size="icon" variant="ghost" className="size-11" aria-label={text} onClick={onClick} />}>
        {children}
      </TooltipTrigger>
      <TooltipContent>{text}</TooltipContent>
    </Tooltip>
  );
}

function WiedervorlageFormular({
  einsatzId,
  textFeld,
  onFertig,
}: {
  einsatzId: string;
  textFeld: React.RefObject<HTMLInputElement | null>;
  onFertig: () => void;
}) {
  const [fehler, setFehler] = useState<string | null>(null);
  const form = useForm({
    resolver: zodResolver(wiedervorlageFormularSchema),
    defaultValues: { text: "", wann: "30", wiederholen: false } satisfies WiedervorlageFormularWerte,
  });
  const wann = useWatch({ control: form.control, name: "wann" });

  async function absenden(werte: z.output<typeof wiedervorlageFormularSchema>) {
    setFehler(null);
    try {
      await wiedervorlageAnlegen(getDb(), { einsatzId, ...werte });
      onFertig();
    } catch (e) {
      setFehler(fehlerText(e));
    }
  }

  return (
    <form
      noValidate
      onSubmit={(e) => void form.handleSubmit(absenden)(e)}
      onKeyDown={(e) => {
        if (e.key === "Escape") onFertig();
      }}
      className="flex flex-col gap-4"
      aria-label="Wiedervorlage anlegen"
    >
      <Controller
        name="text"
        control={form.control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor="wv-text">Woran erinnern?</FieldLabel>
            <Input
              {...field}
              ref={(el) => {
                field.ref(el);
                textFeld.current = el;
              }}
              id="wv-text"
              autoFocus
              autoComplete="off"
              aria-required
              aria-invalid={fieldState.invalid}
              placeholder="z. B. Lagemeldung an die Leitstelle"
            />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />
      <div className="grid gap-4 @xl:grid-cols-[14rem_1fr] @xl:items-end">
        <Controller
          name="wann"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="wv-wann">In Minuten oder um (Uhrzeit)</FieldLabel>
              <Input {...field} id="wv-wann" autoComplete="off" aria-required aria-invalid={fieldState.invalid} placeholder="30 oder 14:30" />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
        <ToggleGroup
          aria-label="Minuten wählen"
          variant="outline"
          className="grid w-full grid-cols-5 @xl:max-w-md"
          value={[wann]}
          onValueChange={(wert) => {
            if (wert[0]) form.setValue("wann", wert[0] as string, { shouldValidate: form.formState.isSubmitted });
          }}
        >
          {SCHNELLWAHL.map((m) => (
            <ToggleGroupItem key={m} value={String(m)} className="px-1" aria-label={`${m} Minuten`}>
              {m} min
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      <Controller
        name="wiederholen"
        control={form.control}
        render={({ field }) => (
          <label className="flex min-h-11 w-fit cursor-pointer items-center gap-3">
            <Switch checked={field.value} onCheckedChange={field.onChange} onBlur={field.onBlur} />
            In diesem Abstand wiederholen
          </label>
        )}
      />
      <p className="text-sm text-muted-foreground">
        Die Erinnerung erscheint auf allen Geräten der Sitzung, aber nur, solange Lagekit dort geöffnet und sichtbar ist.
      </p>
      {fehler && (
        <p role="alert" className="text-sm text-destructive">
          {fehler}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit">
          <AlarmClockPlus /> Anlegen
        </Button>
        <Button type="button" variant="ghost" onClick={onFertig}>
          <X /> Abbrechen
        </Button>
      </div>
    </form>
  );
}
