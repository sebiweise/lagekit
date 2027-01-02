/** Reine Funktionen der Kräfteübersicht: Stärken lesen und summieren, gruppieren, Stärkemeldung. */
import type { Einheit, Staerke, Status } from "./schema";

export const STATUS_TEXT: Record<Status, string> = {
  anfahrt: "Anfahrt",
  bereitstellung: "Bereitstellung",
  einsatz: "Im Einsatz",
  ruhe: "Ruhe",
  abgerueckt: "Abgerückt",
};

/** Taktische Grundstärken (FwDV 3) zum schnellen Übernehmen. */
export const GRUNDSTAERKEN = [
  { name: "Trupp", wert: "0/1/2" },
  { name: "Staffel", wert: "0/1/5" },
  { name: "Gruppe", wert: "0/1/8" },
  { name: "Zug", wert: "1/3/18" },
] as const;

const LEER: Staerke = { fuehrer: 0, unterfuehrer: 0, mannschaft: 0 };

export function gesamt(s: Staerke): number {
  return s.fuehrer + s.unterfuehrer + s.mannschaft;
}

/** „1/2/6/9“: Führer, Unterführer, Mannschaft, Gesamt. */
export function formatStaerke(s: Staerke): string {
  return `${s.fuehrer}/${s.unterfuehrer}/${s.mannschaft}/${gesamt(s)}`;
}

/**
 * Liest „1/2/6“ oder mit Gesamtzahl „1/2/6/9“; als Trenner gehen auch Leerzeichen, Komma, Punkt
 * und Strich (Zahlentastatur am Handy). Eine falsche Gesamtzahl oder die Stärke 0 ist ungültig.
 */
export function staerkeLesen(text: string): Staerke | null {
  const teile = text.trim().split(/\s*[/,.\-\s]\s*/);
  if (teile.length < 3 || teile.length > 4 || teile.some((t) => !/^\d{1,4}$/.test(t))) return null;
  const [fuehrer, unterfuehrer, mannschaft, summe] = teile.map(Number);
  const staerke = { fuehrer, unterfuehrer, mannschaft };
  if (gesamt(staerke) === 0 || (summe !== undefined && summe !== gesamt(staerke))) return null;
  return staerke;
}

export function summe(einheiten: readonly Pick<Einheit, "staerke">[]): Staerke {
  return einheiten.reduce(
    (s, { staerke }) => ({
      fuehrer: s.fuehrer + staerke.fuehrer,
      unterfuehrer: s.unterfuehrer + staerke.unterfuehrer,
      mannschaft: s.mannschaft + staerke.mannschaft,
    }),
    LEER,
  );
}

/** An der Einsatzstelle: weder auf der Anfahrt noch abgerückt. */
export function istVorOrt(e: Pick<Einheit, "status">): boolean {
  return e.status !== "anfahrt" && e.status !== "abgerueckt";
}

/**
 * Was ein neuer Status an den Zeiten ändert: Die erste Meldung an der Einsatzstelle setzt die
 * Ankunft, „Abgerückt“ das Abrücken. Zurück auf „Anfahrt“ (vertippt) nimmt die Ankunft zurück.
 */
export function statusWechsel(
  alt: Pick<Einheit, "angekommenAm">,
  status: Status,
  jetzt: Date,
): Pick<Einheit, "status" | "angekommenAm" | "abgeruecktAm"> {
  const zeit = jetzt.toISOString();
  if (status === "anfahrt") return { status, angekommenAm: null, abgeruecktAm: null };
  // Auf der Anfahrt umgedreht: abgerückt, ohne je angekommen zu sein.
  if (status === "abgerueckt") return { status, angekommenAm: alt.angekommenAm, abgeruecktAm: zeit };
  return { status, angekommenAm: alt.angekommenAm ?? zeit, abgeruecktAm: null };
}

const nachRufname = (a: Einheit, b: Einheit) => a.rufname.localeCompare(b.rufname, "de", { numeric: true });

export interface Abschnitt {
  name: string;
  einheiten: Einheit[];
  /** Stärke an der Einsatzstelle, ohne Anfahrt. */
  vorOrt: Staerke;
}

/** Einheiten nach Abschnitt, ohne abgerückte; Einheiten ohne Abschnitt stehen am Ende. */
export function nachAbschnitt(einheiten: readonly Einheit[]): Abschnitt[] {
  const gruppen = new Map<string, Einheit[]>();
  for (const e of einheiten) {
    if (e.status === "abgerueckt") continue;
    gruppen.set(e.abschnitt, [...(gruppen.get(e.abschnitt) ?? []), e]);
  }
  return [...gruppen.entries()]
    .sort(([a], [b]) => Number(!a) - Number(!b) || a.localeCompare(b, "de", { numeric: true }))
    .map(([name, liste]) => ({ name, einheiten: liste.sort(nachRufname), vorOrt: summe(liste.filter(istVorOrt)) }));
}

export interface Kraefte {
  vorOrt: Einheit[];
  anfahrt: Einheit[];
  abgerueckt: Einheit[];
  /** Alle, die an der Einsatzstelle waren oder sind. */
  eingesetzt: Einheit[];
}

export function aufteilen(einheiten: readonly Einheit[]): Kraefte {
  const sortiert = [...einheiten].sort(nachRufname);
  return {
    vorOrt: sortiert.filter(istVorOrt),
    anfahrt: sortiert.filter((e) => e.status === "anfahrt"),
    abgerueckt: sortiert.filter((e) => e.status === "abgerueckt"),
    eingesetzt: sortiert.filter((e) => e.angekommenAm !== null),
  };
}

export function anzahlText(n: number): string {
  return n === 1 ? "1 Einheit" : `${n} Einheiten`;
}

const mitAnzahl = (liste: readonly Einheit[]) => `${formatStaerke(summe(liste))} (${anzahlText(liste.length)})`;

/** Stärkemeldung als Text, z. B. für das Tagebuch oder zum Vorlesen am Funk. */
export function staerkemeldung(einheiten: readonly Einheit[]): string {
  const { vorOrt, anfahrt } = aufteilen(einheiten);
  const abschnitte = nachAbschnitt(vorOrt);
  const teile = [`Stärkemeldung: vor Ort ${mitAnzahl(vorOrt)}`];
  if (abschnitte.some((a) => a.name)) {
    teile.push(abschnitte.map((a) => `${a.name || "ohne Abschnitt"} ${formatStaerke(a.vorOrt)}`).join(", "));
  }
  if (anfahrt.length > 0) teile.push(`in Anfahrt ${mitAnzahl(anfahrt)}`);
  return `${teile.join("; ")}.`;
}

/** Zusammenfassung für den Bericht: alle eingesetzten Kräfte und wer noch vor Ort ist. */
export function berichtText(einheiten: readonly Einheit[]): string {
  const { vorOrt, eingesetzt } = aufteilen(einheiten);
  return `Eingesetzt insgesamt ${mitAnzahl(eingesetzt)}, davon noch vor Ort ${mitAnzahl(vorOrt)}.`;
}
