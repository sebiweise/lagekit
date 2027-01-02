import { z } from "zod";
import { pflichtText, zeitpunktText } from "@/lib/formular";
import { staerkeLesen } from "./logic";

const zeitpunkt = z.iso.datetime({ offset: true });
const anzahl = z.number().int().nonnegative().max(9999);

/** Stärke nach Führung: Zugführer und höher, Gruppen- und Truppführer als Unterführer, Mannschaft. */
export const staerkeSchema = z.object({ fuehrer: anzahl, unterfuehrer: anzahl, mannschaft: anzahl });
export type Staerke = z.infer<typeof staerkeSchema>;

export const STATUS = ["anfahrt", "bereitstellung", "einsatz", "ruhe", "abgerueckt"] as const;
export const statusSchema = z.enum(STATUS);
export type Status = z.infer<typeof statusSchema>;

/** Ein Fahrzeug oder eine Einheit am Einsatz. */
export const einheitSchema = z
  .object({
    id: z.uuid(),
    einsatzId: z.uuid(),
    rufname: z.string().trim().min(1, "Funkrufname fehlt"),
    staerke: staerkeSchema,
    status: statusSchema,
    abschnitt: z.string().trim().default(""),
    bemerkung: z.string().trim().default(""),
    /** `null`, solange die Einheit noch nicht an der Einsatzstelle war. */
    angekommenAm: zeitpunkt.nullable(),
    abgeruecktAm: zeitpunkt.nullable(),
    erstelltAm: zeitpunkt,
  })
  .refine((e) => !e.angekommenAm || !e.abgeruecktAm || Date.parse(e.abgeruecktAm) >= Date.parse(e.angekommenAm), {
    message: "Abrücken liegt vor der Ankunft",
    path: ["abgeruecktAm"],
  });
export type Einheit = z.infer<typeof einheitSchema>;

const staerkeText = z.string().transform((text, ctx) => {
  const staerke = staerkeLesen(text);
  if (!staerke) {
    ctx.addIssue({ code: "custom", message: "Bitte als Führer/Unterführer/Mannschaft eingeben, z. B. 0/1/8." });
    return z.NEVER;
  }
  return staerke;
});

export const einheitFormularSchema = z.object({
  rufname: pflichtText("Bitte den Funkrufnamen angeben."),
  staerke: staerkeText,
  abschnitt: z.string().trim(),
  bemerkung: z.string().trim(),
  status: statusSchema,
});
export type EinheitFormularWerte = z.input<typeof einheitFormularSchema>;

/** Beim Bearbeiten lassen sich auch die Zeiten berichtigen, soweit es sie schon gibt. */
export function einheitBearbeitenSchema(einheit: Einheit) {
  const zeit = (vorhanden: string | null, meldung: string) => (vorhanden ? zeitpunktText(meldung) : z.string().transform(() => null));
  return einheitFormularSchema
    .omit({ status: true })
    .extend({
      angekommenAm: zeit(einheit.angekommenAm, "Bitte die Ankunft angeben."),
      abgeruecktAm: zeit(einheit.abgeruecktAm, "Bitte das Abrücken angeben."),
    })
    .refine((e) => !e.angekommenAm || !e.abgeruecktAm || Date.parse(e.abgeruecktAm) >= Date.parse(e.angekommenAm), {
      message: "Abrücken liegt vor der Ankunft.",
      path: ["abgeruecktAm"],
    });
}
export type EinheitBearbeitenWerte = z.input<ReturnType<typeof einheitBearbeitenSchema>>;
