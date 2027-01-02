import type * as Leaflet from "leaflet";
import { ART } from "../logic";
import type { Form, MarkierungArt, Punkt } from "../schema";

/** Geladene Karte mit der Leaflet-Bibliothek, die erst im Browser da ist. */
export interface KartenObjekt {
  L: typeof Leaflet;
  m: Leaflet.Map;
}

/**
 * Text für Leaflet-Hinweise als Textknoten: Einen String setzt Leaflet als HTML ein,
 * Bezeichnungen kommen aber aus Eingaben, auch von anderen Geräten.
 */
export function hinweisText(text: string): HTMLElement {
  const element = document.createElement("span");
  element.textContent = text;
  return element;
}

const latLng = (p: Punkt): [number, number] => [p.lat, p.lon];

/** Punkt, Kreis oder Fläche in der Farbe der Art; `entwurf` gestrichelt mit sichtbaren Ecken. */
export function formZeichnen(
  L: typeof Leaflet,
  form: { art: MarkierungArt; form: Form; punkte: readonly Punkt[]; radiusM: number | null },
  entwurf = false,
): Leaflet.Path[] {
  const { farbe } = ART[form.art];
  const linie = { color: farbe, weight: 3, fillColor: farbe, fillOpacity: 0.15, dashArray: entwurf ? "6 6" : undefined };
  const knopf = (p: Punkt, radius: number) =>
    L.circleMarker(latLng(p), { radius, color: "#fff", weight: 2, fillColor: farbe, fillOpacity: 1 });
  if (form.punkte.length === 0) return [];
  if (form.form === "flaeche") {
    const ecken = form.punkte.map(latLng);
    const flaeche = ecken.length < 3 ? L.polyline(ecken, { ...linie, fill: false }) : L.polygon(ecken, linie);
    return entwurf ? [flaeche, ...form.punkte.map((p) => knopf(p, 6))] : [flaeche];
  }
  if (form.form === "kreis" && form.radiusM !== null && form.radiusM > 0) {
    const kreis = L.circle(latLng(form.punkte[0]), { ...linie, radius: form.radiusM });
    return entwurf ? [kreis, knopf(form.punkte[0], 6)] : [kreis];
  }
  return [knopf(form.punkte[0], entwurf ? 11 : 9)];
}
