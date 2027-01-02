/**
 * Wiedervorlagen und Zeitgeber („Lagemeldung in 30 min“, „Trupp abfragen alle 10 min“).
 * Reine Funktionen und Datenmodell, ohne UI und ohne Datenbank.
 */
import { z } from "zod";
import { pflichtText } from "@/lib/formular";
import { formatDauer, formatZeitAmTag } from "@/lib/zeit";

const zeitpunkt = z.iso.datetime({ offset: true });
/** Längster Abstand: ein Tag. */
const MAX_MINUTEN = 24 * 60;

export const wiedervorlageSchema = z.object({
  id: z.uuid(),
  einsatzId: z.uuid(),
  text: z.string().trim().min(1, "Bitte angeben, woran erinnert werden soll."),
  faelligAm: zeitpunkt,
  /** Abstand in Minuten, wenn sich die Wiedervorlage wiederholt, sonst `null`. */
  intervallMin: z.number().int().positive().max(MAX_MINUTEN).nullable(),
  erstelltAm: zeitpunkt,
  /** `null`, solange sie offen ist. */
  erledigtAm: zeitpunkt.nullable(),
});
export type Wiedervorlage = z.infer<typeof wiedervorlageSchema>;

/** Auswahl im Formular, in Minuten. */
export const SCHNELLWAHL = [5, 10, 15, 30, 60] as const;
/** So lange schiebt „Später“ eine Wiedervorlage auf. */
export const SPAETER_MIN = 5;
/** Bleibt eine fällige Wiedervorlage liegen, erinnert die App in diesem Abstand erneut. */
export const NACHFASSEN_MIN = 5;

export type Wann = { art: "minuten"; minuten: number } | { art: "uhrzeit"; stunden: number; minuten: number };

/** Liest „30“ als Minuten und „14:30“, „14.30“ oder „1430“ als Uhrzeit; sonst `null`. */
export function wannLesen(eingabe: string): Wann | null {
  const text = eingabe.trim();
  if (/^\d{1,3}$/.test(text)) {
    const minuten = Number(text);
    return minuten > 0 ? { art: "minuten", minuten } : null;
  }
  const treffer = /^(\d{1,2})[:.](\d{2})$/.exec(text) ?? /^(\d{2})(\d{2})$/.exec(text);
  if (!treffer) return null;
  const [stunden, minuten] = [Number(treffer[1]), Number(treffer[2])];
  return stunden < 24 && minuten < 60 ? { art: "uhrzeit", stunden, minuten } : null;
}

/** Fälligkeit ab jetzt; eine Uhrzeit, die heute schon vorbei ist, meint den nächsten Tag. */
export function faelligkeit(jetzt: Date, wann: Wann): Date {
  if (wann.art === "minuten") return new Date(jetzt.getTime() + wann.minuten * 60_000);
  const ziel = new Date(jetzt);
  ziel.setHours(wann.stunden, wann.minuten, 0, 0);
  if (ziel <= jetzt) ziel.setDate(ziel.getDate() + 1);
  return ziel;
}

/** Offene Wiedervorlagen, die nächste zuerst. */
export function offene(liste: readonly Wiedervorlage[]): Wiedervorlage[] {
  return liste.filter((w) => w.erledigtAm === null).sort((a, b) => Date.parse(a.faelligAm) - Date.parse(b.faelligAm));
}

export function istFaellig(w: Pick<Wiedervorlage, "faelligAm">, jetzt: Date): boolean {
  return Date.parse(w.faelligAm) <= jetzt.getTime();
}

/** „in 12 min“, „jetzt fällig“ oder „seit 3 min fällig“. */
export function restText(w: Pick<Wiedervorlage, "faelligAm">, jetzt: Date): string {
  const sekunden = (Date.parse(w.faelligAm) - jetzt.getTime()) / 1000;
  if (sekunden > 0) return `in ${formatDauer(Math.ceil(sekunden / 60))}`;
  const minuten = Math.floor(-sekunden / 60);
  return minuten === 0 ? "jetzt fällig" : `seit ${formatDauer(minuten)} fällig`;
}

/** „14:30 Uhr, alle 10 min“. */
export function terminText(w: Pick<Wiedervorlage, "faelligAm" | "intervallMin">, jetzt: Date): string {
  return `${formatZeitAmTag(w.faelligAm, jetzt)} Uhr${w.intervallMin ? `, alle ${formatDauer(w.intervallMin)}` : ""}`;
}

/**
 * Merkt sich, woran schon erinnert wurde. Jede Fälligkeit zählt einmal, danach alle
 * `NACHFASSEN_MIN` Minuten erneut, bis sie erledigt oder verschoben ist.
 */
export class WiedervorlagenAbgleich {
  constructor(private gemeldet = new Map<string, string>()) {}

  faellige(liste: readonly Wiedervorlage[], jetzt: Date): Wiedervorlage[] {
    return offene(liste).filter((w) => {
      if (!istFaellig(w, jetzt)) return false;
      const stufe = Math.floor((jetzt.getTime() - Date.parse(w.faelligAm)) / (NACHFASSEN_MIN * 60_000));
      const kennung = `${w.faelligAm}#${stufe}`;
      if (this.gemeldet.get(w.id) === kennung) return false;
      this.gemeldet.set(w.id, kennung);
      return true;
    });
  }

  /** Ids, an die erinnert wurde und die inzwischen erledigt oder verschoben sind; jede nur einmal. */
  erledigte(liste: readonly Wiedervorlage[], jetzt: Date): string[] {
    const faellig = new Set(offene(liste).filter((w) => istFaellig(w, jetzt)).map((w) => w.id));
    const weg = [...this.gemeldet.keys()].filter((id) => !faellig.has(id));
    for (const id of weg) this.gemeldet.delete(id);
    return weg;
  }

  alsText(): string {
    return JSON.stringify([...this.gemeldet]);
  }

  static ausText(text: string | null): WiedervorlagenAbgleich {
    try {
      return new WiedervorlagenAbgleich(new Map(text ? (JSON.parse(text) as [string, string][]) : []));
    } catch {
      return new WiedervorlagenAbgleich();
    }
  }
}

export const wiedervorlageFormularSchema = z
  .object({
    text: pflichtText("Bitte angeben, woran erinnert werden soll."),
    wann: z.string().transform((text, ctx) => {
      const wann = wannLesen(text);
      if (!wann) {
        ctx.addIssue({ code: "custom", message: "Bitte Minuten (30) oder eine Uhrzeit (14:30) eingeben." });
        return z.NEVER;
      }
      return wann;
    }),
    wiederholen: z.boolean(),
  })
  .refine((w) => !w.wiederholen || w.wann.art === "minuten", {
    message: "Zum Wiederholen bitte den Abstand in Minuten eingeben.",
    path: ["wann"],
  });
export type WiedervorlageFormularWerte = z.input<typeof wiedervorlageFormularSchema>;
