import { csvErstellen } from "@/core/export/csv";
import type { BerichtTabelle } from "@/core/export/tabelle";
import { koordinatenText } from "@/core/standort/standort";
import { formatTabelle, formatTagZeit } from "@/lib/zeit";
import { formatOdl } from "@/tools/strahlenexposition/logic";
import { ART, FORM_TEXT, flaecheM2, groesseText, lageText, markierungenSortieren, mitte } from "./logic";
import type { Markierung } from "./schema";

/** Eine Zeile je Markierung; bei Flächen stehen alle Ecken in der letzten Spalte. */
export function markierungenCsv(liste: readonly Markierung[]): string {
  return csvErstellen(markierungenSortieren(liste), [
    { titel: "Art", wert: (m) => ART[m.art].name },
    { titel: "Bezeichnung", wert: (m) => m.bezeichnung },
    { titel: "Form", wert: (m) => FORM_TEXT[m.form] },
    { titel: "UTMREF", wert: (m) => lageText(m) },
    { titel: "Breite", wert: (m) => mitte(m.punkte).lat },
    { titel: "Länge", wert: (m) => mitte(m.punkte).lon },
    { titel: "Radius (m)", wert: (m) => m.radiusM },
    { titel: "Fläche (m²)", wert: (m) => (m.form === "flaeche" ? Math.round(flaecheM2(m.punkte)) : null) },
    { titel: "ODL", wert: (m) => m.messung?.odl },
    { titel: "ODL-Einheit", wert: (m) => m.messung?.odlEinheit },
    { titel: "Gemessen am", wert: (m) => m.messung && formatTabelle(m.messung.zeitpunkt) },
    { titel: "Bemerkung", wert: (m) => m.bemerkung },
    { titel: "Ecken (Breite, Länge)", wert: (m) => (m.form === "flaeche" ? m.punkte.map(koordinatenText).join(" | ") : "") },
  ]);
}

export function markierungenTabelle(liste: readonly Markierung[]): BerichtTabelle {
  return {
    titel: `Lagekarte (${liste.length === 1 ? "1 Markierung" : `${liste.length} Markierungen`})`,
    spalten: [
      { titel: "Art", anteil: 17 },
      { titel: "Bezeichnung", anteil: 20 },
      { titel: "UTMREF", anteil: 21 },
      { titel: "Größe", anteil: 13 },
      { titel: "ODL", anteil: 14 },
      { titel: "Bemerkung", anteil: 15 },
    ],
    zeilen: markierungenSortieren(liste).map((m) => [
      ART[m.art].name,
      m.bezeichnung,
      lageText(m),
      groesseText(m).replace(/^Fläche /, ""),
      m.messung ? `${formatOdl(m.messung.odl, m.messung.odlEinheit)} (${formatTagZeit(m.messung.zeitpunkt)})` : "",
      m.bemerkung,
    ]),
  };
}
