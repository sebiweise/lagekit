import { afterEach, describe, expect, it } from "vitest";
import { LagekitDB } from "@/core/db/db";
import { einsatzAnlegen } from "@/core/einsatz/repository";
import { berichtHtml } from "@/core/export/bericht";
import { berichtPdf } from "@/core/export/bericht-pdf";
import { einsatzDatenLaden, einsatzSicherung, paketInhalt } from "@/core/export/einsatz-paket";
import { importieren } from "@/core/export/json";
import { aufenthaltStarten, aufenthaltNachtragen, personAnlegen, aufenthalte } from "@/tools/strahlenexposition/repository";
import { flaecheM2, groesseText, lageText, namensvorschlag, odlWerte } from "./logic";
import { markierungAendern, markierungAnlegen, markierungenDesEinsatzes, type MarkierungEingabe } from "./repository";
import { markierungFormularSchema, type MarkierungFormularWerte } from "./schema";

const KASSEL = { lat: 51.3127, lon: 9.4797 };
const jetzt = new Date(2026, 10, 14, 14, 0);
/** Rechteck mit etwa 111 m × 69,5 m. */
const RECHTECK = [
  KASSEL,
  { lat: KASSEL.lat + 0.001, lon: KASSEL.lon },
  { lat: KASSEL.lat + 0.001, lon: KASSEL.lon + 0.001 },
  { lat: KASSEL.lat, lon: KASSEL.lon + 0.001 },
];
const messpunkt: MarkierungEingabe = {
  art: "messpunkt",
  form: "punkt",
  bezeichnung: "Messpunkt 1",
  bemerkung: "",
  punkte: [KASSEL],
  radiusM: null,
  messung: { odl: 12.5, odlEinheit: "µSv/h", zeitpunkt: jetzt.toISOString() },
};

const offen: LagekitDB[] = [];
async function mitEinsatz() {
  const db = new LagekitDB(`test-${crypto.randomUUID()}`);
  offen.push(db);
  return { db, einsatz: await einsatzAnlegen(db, { stichwort: "ABC 2" }, jetzt) };
}
afterEach(async () => {
  await Promise.all(offen.splice(0).map((db) => db.delete()));
});

describe("Maße", () => {
  it("rechnet Flächen und beschreibt Größe und Lage", () => {
    // 111,19 m × 69,51 m, unabhängig vom Umlaufsinn.
    expect(flaecheM2(RECHTECK)).toBeCloseTo(7728, -2);
    expect(flaecheM2([...RECHTECK].reverse())).toBeCloseTo(flaecheM2(RECHTECK), 6);
    expect(groesseText({ form: "flaeche", punkte: RECHTECK, radiusM: null })).toMatch(/^Fläche 7\.7\d\d m²$/);
    expect(groesseText({ form: "kreis", punkte: [KASSEL], radiusM: 50 })).toBe("Radius 50 m");
    expect(lageText({ form: "punkt", punkte: [KASSEL] })).toBe("32U NB 33433 84708");
    expect(lageText({ form: "kreis", punkte: [KASSEL] })).toBe("Mitte 32U NB 33433 84708");
  });

  it("schlägt die nächste freie Nummer vor", () => {
    expect(namensvorschlag("messpunkt", [messpunkt, { bezeichnung: "Messpunkt 3" }])).toBe("Messpunkt 2");
  });
});

describe("Formular", () => {
  const werte: MarkierungFormularWerte = {
    art: "messpunkt", form: "punkt", bezeichnung: "Tor", bemerkung: "", radius: "50", odl: "", odlEinheit: "µSv/h", gemessenAm: "",
  };
  const fehlerAn = (w: Partial<MarkierungFormularWerte>) =>
    markierungFormularSchema.safeParse({ ...werte, ...w }).error?.issues.map((i) => i.path[0]);

  it("prüft Radius und Messung nur, wo sie gelten", () => {
    expect(markierungFormularSchema.parse(werte)).toMatchObject({ radiusM: null, messung: null });
    expect(markierungFormularSchema.parse({ ...werte, form: "kreis", radius: "12,5" }).radiusM).toBe(12.5);
    expect(fehlerAn({ form: "kreis", radius: "0" })).toEqual(["radius"]);
    expect(fehlerAn({ form: "punkt", radius: "x" })).toBeUndefined();
    expect(fehlerAn({ odl: "-1" })).toEqual(["odl"]);
    expect(fehlerAn({ odl: "3" })).toEqual(["gemessenAm"]);
    expect(markierungFormularSchema.parse({ ...werte, odl: "3", art: "gefahrenstelle" }).messung).toBeNull();
  });
});

describe("Markierungen speichern", () => {
  it("lehnt Flächen mit weniger als drei Ecken und Kreise ohne Radius ab", async () => {
    const { db, einsatz } = await mitEinsatz();
    await expect(markierungAnlegen(db, einsatz.id, { ...messpunkt, form: "flaeche", punkte: RECHTECK.slice(0, 2) })).rejects.toThrow();
    await expect(markierungAnlegen(db, einsatz.id, { ...messpunkt, form: "kreis" })).rejects.toThrow();
    const m = await markierungAnlegen(db, einsatz.id, messpunkt);
    await markierungAendern(db, m.id, { ...messpunkt, form: "kreis", radiusM: 20 });
    expect(await markierungenDesEinsatzes(db, einsatz.id)).toMatchObject([{ id: m.id, form: "kreis", radiusM: 20 }]);
  });

  it("bietet je Ort den jüngsten Messwert der Strahlenexposition an", async () => {
    const { db, einsatz } = await mitEinsatz();
    const person = await personAnlegen(db, { einsatzId: einsatz.id, name: "Meier" });
    const um = (h: number) => new Date(2026, 10, 14, h).toISOString();
    await aufenthaltNachtragen(db, person.id, { ort: "Halle 3", odl: 5, odlEinheit: "µSv/h", beginn: um(10), ende: um(11) });
    await aufenthaltNachtragen(db, person.id, { ort: "Tor", odl: 1, odlEinheit: "µSv/h", beginn: um(11), ende: um(12) });
    await aufenthaltStarten(db, [person.id], { ort: "halle 3", odl: 9, odlEinheit: "mSv/h" }, jetzt);
    expect(odlWerte(await aufenthalte(db).toArray()).map((w) => [w.ort, w.odl])).toEqual([["halle 3", 9], ["Tor", 1]]);
  });

  it("steht in Bericht, PDF, CSV und Sicherung", async () => {
    const { db, einsatz } = await mitEinsatz();
    await markierungAnlegen(db, einsatz.id, messpunkt);
    await markierungAnlegen(db, einsatz.id, {
      ...messpunkt, art: "bereitstellungsraum", form: "flaeche", bezeichnung: "Parkplatz <Süd>", punkte: RECHTECK, messung: null,
    });
    const daten = (await einsatzDatenLaden(db, einsatz.id))!;
    const html = berichtHtml(daten, { jetzt });
    expect(html).toContain("Lagekarte (2 Markierungen)");
    expect(html).toContain("Parkplatz &lt;Süd&gt;");
    expect(html).toContain("12,5 µSv/h (14.11. 14:00)");
    expect((await berichtPdf(daten, { jetzt })).length).toBeGreaterThan(1000);
    const sicherung = await einsatzSicherung(db, einsatz.id, jetzt);
    const csv = paketInhalt(daten, sicherung, [], jetzt).find((e) => e.pfad === "lagekarte.csv")?.inhalt as string;
    expect(csv).toContain("Messpunkt;Messpunkt 1;Punkt;32U NB 33433 84708;51,3127;9,4797;;;12,5;µSv/h;14.11.2026 14:00:00;;");
    const ziel = await mitEinsatz();
    await importieren(ziel.db, sicherung);
    expect(await markierungenDesEinsatzes(ziel.db, einsatz.id)).toHaveLength(2);
  });
});
