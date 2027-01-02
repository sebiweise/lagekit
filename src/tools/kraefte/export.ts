import type { Einsatz } from "@/core/einsatz/schema";
import { csvErstellen } from "@/core/export/csv";
import { dateinamenTeil } from "@/core/export/json";
import type { BerichtTabelle } from "@/core/export/tabelle";
import { datumOrtszeit, formatTabelle, formatTagZeit, formatZeit, mehrereTage } from "@/lib/zeit";
import { aufteilen, berichtText, formatStaerke, gesamt, STATUS_TEXT } from "./logic";
import type { Einheit } from "./schema";

/** Reihenfolge in Bericht und CSV: vor Ort, Anfahrt, abgerückt. */
function sortiert(einheiten: readonly Einheit[]): Einheit[] {
  const { vorOrt, anfahrt, abgerueckt } = aufteilen(einheiten);
  return [...vorOrt, ...anfahrt, ...abgerueckt];
}

export function kraefteCsv(einheiten: readonly Einheit[]): string {
  return csvErstellen(sortiert(einheiten), [
    { titel: "Funkrufname", wert: (e) => e.rufname },
    { titel: "Abschnitt", wert: (e) => e.abschnitt },
    { titel: "Führer", wert: (e) => e.staerke.fuehrer },
    { titel: "Unterführer", wert: (e) => e.staerke.unterfuehrer },
    { titel: "Mannschaft", wert: (e) => e.staerke.mannschaft },
    { titel: "Gesamt", wert: (e) => gesamt(e.staerke) },
    { titel: "Status", wert: (e) => STATUS_TEXT[e.status] },
    { titel: "Ankunft", wert: (e) => e.angekommenAm && formatTabelle(e.angekommenAm) },
    { titel: "Abgerückt", wert: (e) => e.abgeruecktAm && formatTabelle(e.abgeruecktAm) },
    { titel: "Bemerkung", wert: (e) => e.bemerkung },
  ]);
}

export function kraefteCsvDateiname(einsatz: Einsatz, jetzt: Date = new Date()): string {
  return `lagekit-${datumOrtszeit(jetzt)}-${dateinamenTeil(einsatz.stichwort)}-kraefte.csv`;
}

export function kraefteTabelle(einheiten: readonly Einheit[]): BerichtTabelle {
  const zeiten = einheiten.flatMap((e) => [e.angekommenAm, e.abgeruecktAm]).filter((z): z is string => z !== null);
  const format = mehrereTage(zeiten) ? formatTagZeit : formatZeit;
  return {
    titel: `Kräfte (${einheiten.length})`,
    spalten: [
      { titel: "Funkrufname", anteil: 24 },
      { titel: "Abschnitt", anteil: 15 },
      { titel: "Stärke", anteil: 12 },
      { titel: "Status", anteil: 13 },
      { titel: "Ankunft", anteil: 10 },
      { titel: "Abgerückt", anteil: 10 },
      { titel: "Bemerkung", anteil: 16 },
    ],
    zeilen: sortiert(einheiten).map((e) => [
      e.rufname,
      e.abschnitt,
      formatStaerke(e.staerke),
      STATUS_TEXT[e.status],
      e.angekommenAm ? format(e.angekommenAm) : "–",
      e.abgeruecktAm ? format(e.abgeruecktAm) : "–",
      e.bemerkung,
    ]),
    hinweis: `${berichtText(einheiten)} Stärke als Führer/Unterführer/Mannschaft/Gesamt.`,
  };
}
