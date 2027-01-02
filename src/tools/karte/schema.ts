import { z } from "zod";
import { koordinatenSchema } from "@/core/standort/standort";
import { optionaleZahlText, pflichtText, zahlText, zeitpunktText } from "@/lib/formular";
import { odlEinheitSchema } from "@/tools/strahlenexposition/schema";

const zeitpunkt = z.iso.datetime({ offset: true });

export const MARKIERUNG_ARTEN = ["messpunkt", "absperrbereich", "bereitstellungsraum", "gefahrenstelle", "sonstiges"] as const;
export const markierungArtSchema = z.enum(MARKIERUNG_ARTEN);
export type MarkierungArt = z.infer<typeof markierungArtSchema>;

export const FORMEN = ["punkt", "kreis", "flaeche"] as const;
export const formSchema = z.enum(FORMEN);
export type Form = z.infer<typeof formSchema>;

const punktSchema = koordinatenSchema.pick({ lat: true, lon: true });
export type Punkt = z.infer<typeof punktSchema>;

/** Gemessene Ortsdosisleistung an einem Messpunkt. */
export const messungSchema = z.object({
  odl: z.number().nonnegative("ODL darf nicht negativ sein").finite(),
  odlEinheit: odlEinheitSchema,
  zeitpunkt,
});
export type Messung = z.infer<typeof messungSchema>;

const radius = z.number().positive("Radius muss größer als 0 sein").max(100_000, "Radius höchstens 100 km");

/** Eine eigene Markierung auf der Lagekarte. */
export const markierungSchema = z
  .object({
    id: z.uuid(),
    einsatzId: z.uuid(),
    art: markierungArtSchema,
    form: formSchema,
    bezeichnung: z.string().trim().min(1, "Bezeichnung fehlt"),
    bemerkung: z.string().trim().default(""),
    /** Punkt und Mittelpunkt des Kreises: genau einer. Fläche: die Ecken in Reihenfolge. */
    punkte: z.array(punktSchema).min(1, "Bitte auf die Karte tippen").max(200),
    /** Nur beim Kreis, in Metern. */
    radiusM: radius.nullable(),
    messung: messungSchema.nullable(),
    erstelltAm: zeitpunkt,
  })
  .refine((m) => (m.form === "flaeche" ? m.punkte.length >= 3 : m.punkte.length === 1), {
    message: "Eine Fläche braucht mindestens drei Ecken",
    path: ["punkte"],
  })
  .refine((m) => (m.form === "kreis") === (m.radiusM !== null), { message: "Radius fehlt", path: ["radiusM"] });
export type Markierung = z.infer<typeof markierungSchema>;

export const markierungFormularSchema = z
  .object({
    art: markierungArtSchema,
    form: formSchema,
    bezeichnung: pflichtText("Bitte eine Bezeichnung angeben."),
    bemerkung: z.string().trim(),
    radius: z.string(),
    odl: optionaleZahlText("Bitte die ODL als Zahl eingeben oder leer lassen.").pipe(messungSchema.shape.odl.nullable()),
    odlEinheit: odlEinheitSchema,
    gemessenAm: z.string(),
  })
  .transform(({ radius: radiusText, odl, odlEinheit, gemessenAm, ...rest }, ctx) => {
    let radiusM: number | null = null;
    if (rest.form === "kreis") {
      const r = zahlText("Bitte den Radius in Metern eingeben, z. B. 50.").pipe(radius).safeParse(radiusText);
      if (r.success) radiusM = r.data;
      else ctx.addIssue({ code: "custom", message: r.error.issues[0].message, path: ["radius"] });
    }
    let messung: Messung | null = null;
    if (rest.art === "messpunkt" && odl !== null) {
      const t = zeitpunktText("Bitte den Zeitpunkt der Messung angeben.").safeParse(gemessenAm);
      if (t.success) messung = { odl, odlEinheit, zeitpunkt: t.data };
      else ctx.addIssue({ code: "custom", message: t.error.issues[0].message, path: ["gemessenAm"] });
    }
    return { ...rest, radiusM, messung };
  });
export type MarkierungFormularWerte = z.input<typeof markierungFormularSchema>;
