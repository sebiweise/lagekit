import { afterEach, describe, expect, it } from "vitest";
import { LagekitDB } from "@/core/db/db";
import { einsatzAbschliessen, einsatzAnlegen } from "@/core/einsatz/repository";
import { eintraege, eintragHinzufuegen } from "@/tools/einsatztagebuch/repository";
import { richtwerteFuerEinsatz, richtwerteSpeichern } from "@/tools/strahlenexposition/repository";
import {
  dateinamenTeil,
  exportDateiLesen,
  exportDateiname,
  exportErstellen,
  ImportFehler,
  importieren,
} from "./json";

const offen: LagekitDB[] = [];
function testDb() {
  const db = new LagekitDB(`test-${crypto.randomUUID()}`);
  offen.push(db);
  return db;
}
afterEach(async () => {
  await Promise.all(offen.splice(0).map((db) => db.delete()));
});

describe("JSON-Export und -Import", () => {
  it("überträgt alle Einsätze auf ein anderes Gerät", async () => {
    const quelle = testDb();
    await einsatzAnlegen(quelle, { stichwort: "ABC 2", ort: "Werk Nord" });
    await einsatzAnlegen(quelle, { stichwort: "Übung" });

    const text = JSON.stringify(await exportErstellen(quelle));
    const ziel = testDb();
    const ergebnis = await importieren(ziel, exportDateiLesen(text));

    expect(ergebnis).toMatchObject({ einsaetzeNeu: 2, einsaetzeAktualisiert: 0 });
    expect(await ziel.einsaetze.toArray()).toEqual(await quelle.einsaetze.toArray());
  });

  it("nimmt abweichende Richtwerte mit, ohne vorhandene Einsätze oder das Gerät umzustellen", async () => {
    const quelle = testDb();
    const eigene = [{ id: "uebung", bezeichnung: "Übung", grenzeMsv: 0.5, hinweis: "" }];
    const einsatz = await einsatzAnlegen(quelle, { stichwort: "Übung" });
    const standard = await exportErstellen(quelle);
    await richtwerteSpeichern(quelle, eigene);
    const abweichend = exportDateiLesen(JSON.stringify(await exportErstellen(quelle)));

    const ziel = testDb();
    await importieren(ziel, abweichend);
    expect(await richtwerteFuerEinsatz(ziel, einsatz.id)).toEqual({ richtwerte: eigene, uebernommen: true });

    // Gleiche Werte werden nicht festgeschrieben, Dateien ohne Richtwerte bleiben lesbar.
    const gleich = testDb();
    await importieren(gleich, standard);
    await importieren(gleich, abweichend);
    expect((await richtwerteFuerEinsatz(gleich, einsatz.id)).uebernommen).toBe(false);
    const alt = testDb();
    await importieren(alt, exportDateiLesen(JSON.stringify({ ...abweichend, einsatzWerte: undefined })));
    expect((await richtwerteFuerEinsatz(alt, einsatz.id)).uebernommen).toBe(false);
  });

  it("exportiert auf Wunsch nur einen Einsatz", async () => {
    const db = testDb();
    const a = await einsatzAnlegen(db, { stichwort: "A" });
    await einsatzAnlegen(db, { stichwort: "B" });
    const datei = await exportErstellen(db, { einsatzIds: [a.id] });
    expect(datei.einsaetze.map((e) => e.stichwort)).toEqual(["A"]);
  });

  it("übernimmt bei doppelten Einsätzen die neuere Fassung", async () => {
    const geraet = testDb();
    const einsatz = await einsatzAnlegen(geraet, { stichwort: "Brand" }, new Date("2026-11-14T08:00:00Z"));
    const alteSicherung = await exportErstellen(geraet);
    await einsatzAbschliessen(geraet, einsatz.id, new Date("2026-11-14T12:00:00Z"));
    const neueSicherung = await exportErstellen(geraet);

    // Ältere Sicherung überschreibt den neueren Stand nicht.
    expect(await importieren(geraet, alteSicherung)).toMatchObject({ einsaetzeUnveraendert: 1 });
    expect((await geraet.einsaetze.get(einsatz.id))?.status).toBe("abgeschlossen");

    // Auf einem Gerät mit dem alten Stand gewinnt die neuere Sicherung.
    const anderes = testDb();
    await importieren(anderes, alteSicherung);
    expect(await importieren(anderes, neueSicherung)).toMatchObject({ einsaetzeAktualisiert: 1 });
    expect((await anderes.einsaetze.get(einsatz.id))?.status).toBe("abgeschlossen");
  });

  it("vergibt beim Zusammenführen zweier Geräte keine Tagebuchnummer doppelt", async () => {
    const a = testDb();
    const b = testDb();
    const einsatz = await einsatzAnlegen(a, { stichwort: "ABC 2" });
    const schreiben = (db: LagekitDB, inhalt: string, um: string) =>
      eintragHinzufuegen(db, { einsatzId: einsatz.id, art: "Notiz", inhalt }, new Date(`2026-11-14T${um}:00Z`));
    await schreiben(a, "gemeinsam", "08:00");
    await importieren(b, await exportErstellen(a));
    await schreiben(a, "A2", "09:00");
    for (const [inhalt, um] of [["B2", "09:10"], ["B3", "09:20"], ["B4", "09:30"]]) await schreiben(b, inhalt, um);

    const sicherung = await exportErstellen(b);
    expect(await importieren(a, sicherung)).toMatchObject({ zeilenNeu: 3, zeilenVorhanden: 1, zeilenAngepasst: 3 });
    const nummern = async () =>
      (await eintraege(a).toArray()).sort((x, y) => x.nr - y.nr).map((e) => `${e.nr} ${e.inhalt}`);
    expect(await nummern()).toEqual(["1 gemeinsam", "2 A2", "3 B2", "4 B3", "5 B4"]);

    // Ein zweiter Import derselben Datei ändert nichts mehr.
    expect(await importieren(a, sicherung)).toMatchObject({ zeilenNeu: 0, zeilenAngepasst: 0 });
    expect(await nummern()).toHaveLength(5);
  });

  it("lehnt kaputte und fremde Dateien ab", () => {
    expect(() => exportDateiLesen("{kein json")).toThrow(ImportFehler);
    expect(() => exportDateiLesen(JSON.stringify({ format: "anderes" }))).toThrow(
      /keine Lagekit-Sicherung/,
    );
  });

  it("meldet unbekannte Tool-Tabellen, statt sie still zu verwerfen", async () => {
    const db = testDb();
    const datei = await exportErstellen(db);
    datei.tabellen["zukunftsTool"] = [];
    expect((await importieren(db, datei)).unbekannteTabellen).toEqual(["zukunftsTool"]);
  });
});

describe("Dateinamen", () => {
  it("bildet lesbare, sichere Namen", () => {
    expect(dateinamenTeil("Übung Größe/ABC 2")).toBe("uebung-groesse-abc-2");
    const jetzt = new Date("2026-11-14T10:00:00Z");
    expect(exportDateiname([], jetzt)).toBe("lagekit-2026-11-14-leer.json");
  });
});
