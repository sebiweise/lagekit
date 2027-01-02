/** Reine Funktionen für Markierungen: Maße, Beschreibung, Werte aus der Strahlenexposition. */
import { utmref } from "@/core/standort/utmref";
import { formatOdl } from "@/tools/strahlenexposition/logic";
import type { Aufenthalt } from "@/tools/strahlenexposition/schema";
import type { Form, Markierung, MarkierungArt, Punkt } from "./schema";

/** Name und Farbe je Art; die Farbe steht auf dem Kartenbild, das immer hell ist. */
export const ART: Record<MarkierungArt, { name: string; farbe: string; form: Form }> = {
  messpunkt: { name: "Messpunkt", farbe: "#7c3aed", form: "punkt" },
  absperrbereich: { name: "Absperrbereich", farbe: "#dc2626", form: "kreis" },
  bereitstellungsraum: { name: "Bereitstellungsraum", farbe: "#15803d", form: "flaeche" },
  gefahrenstelle: { name: "Gefahrenstelle", farbe: "#c2410c", form: "punkt" },
  sonstiges: { name: "Sonstiges", farbe: "#334155", form: "punkt" },
};

export const FORM_TEXT: Record<Form, string> = { punkt: "Punkt", kreis: "Kreis", flaeche: "Fläche" };

/** „Messpunkt 3“: nächste freie Nummer der Art. */
export function namensvorschlag(art: MarkierungArt, vorhandene: readonly Pick<Markierung, "bezeichnung">[]): string {
  const namen = new Set(vorhandene.map((m) => m.bezeichnung));
  let n = 1;
  while (namen.has(`${ART[art].name} ${n}`)) n++;
  return `${ART[art].name} ${n}`;
}

/** Der Punkt selbst, der Mittelpunkt des Kreises oder die mittlere Lage der Ecken. */
export function mitte(punkte: readonly Punkt[]): Punkt {
  return {
    lat: punkte.reduce((s, p) => s + p.lat, 0) / punkte.length,
    lon: punkte.reduce((s, p) => s + p.lon, 0) / punkte.length,
  };
}

/** Flächeninhalt in m², eben gerechnet; für Einsatzstellen bis einige Kilometer genau genug. */
export function flaecheM2(punkte: readonly Punkt[]): number {
  const m = mitte(punkte);
  const jeGrad = (Math.PI / 180) * 6_371_000;
  const xy = punkte.map((p) => [(p.lon - m.lon) * jeGrad * Math.cos((m.lat * Math.PI) / 180), (p.lat - m.lat) * jeGrad]);
  return Math.abs(xy.reduce((s, [x, y], i) => s + x * xy[(i + 1) % xy.length][1] - xy[(i + 1) % xy.length][0] * y, 0)) / 2;
}

const zahl = (n: number, stellen = 0) => n.toLocaleString("de-DE", { maximumFractionDigits: stellen });

/** „Radius 50 m“, „Fläche 2.400 m²“, leer beim Punkt. */
export function groesseText(m: Pick<Markierung, "form" | "punkte" | "radiusM">): string {
  if (m.form === "kreis" && m.radiusM !== null) return `Radius ${zahl(m.radiusM, 1)} m`;
  if (m.form !== "flaeche") return "";
  const inhalt = flaecheM2(m.punkte);
  if (inhalt < 10_000) return `Fläche ${zahl(inhalt)} m²`;
  return inhalt < 1_000_000 ? `Fläche ${zahl(inhalt / 10_000, 1)} ha` : `Fläche ${zahl(inhalt / 1_000_000, 1)} km²`;
}

/** UTMREF des Punkts, bei Kreis und Fläche der Mitte. */
export function lageText(m: Pick<Markierung, "form" | "punkte">): string {
  const p = mitte(m.punkte);
  return `${m.form === "punkt" ? "" : "Mitte "}${utmref(p.lat, p.lon) ?? ""}`.trim();
}

/** Beschriftung auf der Karte, beim Messpunkt mit Wert. */
export function beschriftung(m: Pick<Markierung, "bezeichnung" | "messung">): string {
  return m.messung ? `${m.bezeichnung}: ${formatOdl(m.messung.odl, m.messung.odlEinheit)}` : m.bezeichnung;
}

export function markierungenSortieren(liste: readonly Markierung[]): Markierung[] {
  return [...liste].sort(
    (a, b) => ART[a.art].name.localeCompare(ART[b.art].name, "de") || a.bezeichnung.localeCompare(b.bezeichnung, "de", { numeric: true }),
  );
}

export type OdlWert = Pick<Aufenthalt, "ort" | "odl" | "odlEinheit" | "beginn">;

/** Je Ort der zuletzt in der Strahlenexposition genutzte Messwert, neueste zuerst. */
export function odlWerte(aufenthalte: readonly Aufenthalt[]): OdlWert[] {
  const jeOrt = new Map<string, OdlWert>();
  for (const a of [...aufenthalte].sort((x, y) => Date.parse(y.beginn) - Date.parse(x.beginn))) {
    const schluessel = a.ort.toLocaleLowerCase("de");
    if (!jeOrt.has(schluessel)) jeOrt.set(schluessel, { ort: a.ort, odl: a.odl, odlEinheit: a.odlEinheit, beginn: a.beginn });
  }
  return [...jeOrt.values()];
}
