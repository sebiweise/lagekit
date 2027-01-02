import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { LagekitDB } from "@/core/db/db";
import { aktivenEinsatzSetzen, einsatzAnlegen } from "@/core/einsatz/repository";
import { aenderungenAnwenden } from "@/core/sync/daten";
import type { Sitzung } from "@/core/sync/sitzung";
import { eintragHinzufuegen } from "@/tools/einsatztagebuch/repository";
import type { Eintrag } from "@/tools/einsatztagebuch/schema";
import type { Ampel } from "@/tools/strahlenexposition/logic";
import { aufenthaltStarten, personAnlegen } from "@/tools/strahlenexposition/repository";
import { DosisAbgleich, dosisBeobachten, SAMMEL_WARTEZEIT_MS, sitzungMeldungen, standLesen, TagebuchAbgleich, tagebuchBeobachten } from "./quellen";
import { dateienMeldung, dosisMeldung, type DosisStand, SAMMEL_AB, tagebuchMeldung } from "./texte";
import {
  _zuruecksetzen,
  alleGelesen,
  anzeigeSetzen,
  benachrichtigen,
  benachrichtigungen,
  einstellungenSetzen,
  MAX_VERLAUF,
  type BenachrichtigungEingabe,
} from "./verlauf";

function eintrag(nr: number, teil: Partial<Eintrag> = {}): Eintrag {
  return {
    id: crypto.randomUUID(),
    einsatzId: "e",
    nr,
    zeitpunkt: "2026-11-15T10:00:00.000Z",
    erfasstAm: "2026-11-15T10:00:00.000Z",
    art: "Meldung",
    von: "",
    an: "",
    inhalt: `Inhalt ${nr}`,
    verfasser: "",
    korrigiertEintragId: null,
    ...teil,
  };
}

describe("Verlauf", () => {
  beforeEach(_zuruecksetzen);

  it("sammelt neue Meldungen oben, zählt ungelesene und begrenzt die Länge", () => {
    for (let i = 0; i < MAX_VERLAUF + 5; i++) benachrichtigen({ art: "dateien", titel: `Nr ${i}` });
    const v = benachrichtigungen.verlauf();
    expect(v).toHaveLength(MAX_VERLAUF);
    expect(v[0].titel).toBe(`Nr ${MAX_VERLAUF + 4}`);
    expect(v.every((b) => !b.gelesen)).toBe(true);
    alleGelesen();
    expect(benachrichtigungen.verlauf().every((b) => b.gelesen)).toBe(true);
  });

  it("ersetzt Meldungen mit gleicher Kennung", () => {
    benachrichtigen({ art: "update", titel: "A", kennung: "update:1" });
    benachrichtigen({ art: "update", titel: "B", kennung: "update:1" });
    expect(benachrichtigungen.verlauf().map((b) => b.titel)).toEqual(["B"]);
  });

  it("blendet nur ein, wenn es eingeschaltet ist; der Verlauf füllt sich trotzdem", () => {
    const gezeigt: string[] = [];
    anzeigeSetzen((b) => gezeigt.push(b.titel));
    benachrichtigen({ art: "sitzung", titel: "eins" });
    einstellungenSetzen({ einblenden: false });
    benachrichtigen({ art: "sitzung", titel: "zwei" });
    expect(gezeigt).toEqual(["eins"]);
    expect(benachrichtigungen.verlauf()).toHaveLength(2);
  });
});

describe("Texte", () => {
  it("einzelner Eintrag mit Nummer, Art, von/an und gekürztem Inhalt", () => {
    const m = tagebuchMeldung([eintrag(7, { von: "ELW", an: "HLF", inhalt: "x".repeat(300) })])!;
    expect(m.titel).toBe("Tagebuch Nr. 7: Meldung von ELW an HLF");
    expect(m.text!.length).toBeLessThanOrEqual(140);
    expect(m.href).toBe("/app/tools/einsatztagebuch/");
  });

  it("viele Einträge auf einmal als Sammelmeldung", () => {
    const liste = Array.from({ length: SAMMEL_AB + 2 }, (_, i) => eintrag(i + 3));
    expect(tagebuchMeldung(liste)).toMatchObject({ titel: "6 neue Einträge im Tagebuch", text: "Nr. 3 bis 8" });
    expect(tagebuchMeldung([])).toBeNull();
  });

  it("Dateien je Ordner, ohne Meldung bei null", () => {
    expect(dateienMeldung([{ name: "Drohne", anzahl: 0 }])).toBeNull();
    expect(
      dateienMeldung([
        { name: "Drohne", anzahl: 2 },
        { name: "Fotos", anzahl: 1 },
      ]),
    ).toMatchObject({ titel: "3 neue Dateien", text: "2 in „Drohne“, 1 in „Fotos“" });
  });
});

describe("TagebuchAbgleich", () => {
  it("meldet beim ersten Stand und beim Einsatzwechsel nichts", () => {
    const a = new TagebuchAbgleich();
    const e1 = eintrag(1);
    expect(a.neue("e", [e1])).toEqual([]);
    const e2 = eintrag(2);
    expect(a.neue("e", [e1, e2])).toEqual([e2]);
    expect(a.neue("e", [e1, e2])).toEqual([]);
    expect(a.neue("f", [eintrag(1)])).toEqual([]);
  });
});

describe("Dosis", () => {
  const stand = (name: string, ampel: Ampel, teil: Partial<DosisStand> = {}): DosisStand => ({
    personId: name,
    name,
    ampel,
    massgeblichMsv: 80.5,
    grenzeMsv: 100,
    laufend: true,
    ...teil,
  });

  it("meldet jede Stufe einmal und nach einem Rückgang erneut", () => {
    const a = new DosisAbgleich();
    expect(a.gestiegen([stand("M", "gruen")])).toEqual([]);
    expect(a.gestiegen([stand("M", "gelb")])).toHaveLength(1);
    expect(a.gestiegen([stand("M", "gelb")])).toEqual([]);
    expect(a.gestiegen([stand("M", "rot")])).toHaveLength(1);
    expect(a.gestiegen([stand("M", "gruen")])).toEqual([]);
    expect(a.gestiegen([stand("M", "rot")])).toHaveLength(1);
  });

  it("meldet beim Öffnen nur, wer gerade im Bereich ist, und nach dem Neuladen nichts doppelt", () => {
    const a = new DosisAbgleich();
    const liste = [stand("M", "gelb"), stand("S", "rot", { laufend: false })];
    expect(a.gestiegen(liste).map((s) => s.name)).toEqual(["M"]);
    expect(DosisAbgleich.ausText(a.alsText()).gestiegen(liste)).toEqual([]);
    expect(DosisAbgleich.ausText("kaputt").gestiegen(liste)).toHaveLength(1);
  });

  it("nennt Werte und fasst einen Trupp zusammen", () => {
    expect(dosisMeldung([], "gelb")).toBeNull();
    expect(dosisMeldung([stand("Meier", "gelb")], "gelb")).toMatchObject({
      titel: "Meier: 80 % des Richtwerts erreicht",
      text: "80,500 mSv von 100 mSv.",
      wichtig: true,
    });
    const rot = dosisMeldung([stand("Meier", "rot"), stand("Schulz", "rot")], "rot")!;
    expect(rot.titel).toBe("2 Personen: Richtwert erreicht");
    expect(rot.text).toContain("Schulz: 80,500 mSv von 100 mSv. Bereich sofort verlassen.");
    expect(dosisMeldung([stand("Meier", "rot", { laufend: false })], "rot")!.text).not.toContain("verlassen");
  });

  it("beobachtet den aktiven Einsatz", async () => {
    const db = new LagekitDB(`test-${crypto.randomUUID()}`);
    const einsatz = await einsatzAnlegen(db, { stichwort: "Übung" });
    const person = await personAnlegen(db, { einsatzId: einsatz.id, name: "Meier" });
    const gemeldet: BenachrichtigungEingabe[] = [];
    const stopp = dosisBeobachten(db, (m) => gemeldet.push(m));
    // 90 mSv bei 100 mSv Richtwert: seit einer Stunde bei 90 mSv/h.
    await aufenthaltStarten(db, [person.id], { ort: "Halle", odl: 90, odlEinheit: "mSv/h" }, new Date(Date.now() - 3_600_000));
    await expect.poll(() => gemeldet.length).toBe(1);
    expect(gemeldet[0].titel).toBe("Meier: 80 % des Richtwerts erreicht");
    stopp();
    await db.delete();
  });
});

describe("Tagebuch beobachten", () => {
  const offen: LagekitDB[] = [];
  afterEach(async () => {
    await Promise.all(offen.splice(0).map((db) => db.delete()));
  });

  it("meldet Einträge von anderen Geräten, aber keine eigenen", async () => {
    const db = new LagekitDB(`test-${crypto.randomUUID()}`);
    offen.push(db);
    const einsatz = await einsatzAnlegen(db, { stichwort: "Übung" });
    await aktivenEinsatzSetzen(db, einsatz.id);
    await eintragHinzufuegen(db, { einsatzId: einsatz.id, art: "Notiz", inhalt: "vorher" });

    const gemeldet: BenachrichtigungEingabe[] = [];
    const stopp = tagebuchBeobachten(db, (m) => gemeldet.push(m));
    const warten = () => new Promise((r) => setTimeout(r, SAMMEL_WARTEZEIT_MS + 150));
    await warten();

    await eintragHinzufuegen(db, { einsatzId: einsatz.id, art: "Befehl", inhalt: "eigener" });
    await warten();
    expect(gemeldet).toEqual([]);

    const fremd = eintrag(3, { einsatzId: einsatz.id, inhalt: "vom anderen Gerät", von: "HLF" });
    await aenderungenAnwenden(db, einsatz.id, [{ art: "put", tabelle: "tagebuchEintraege", zeile: fremd }]);
    await warten();
    stopp();
    expect(gemeldet).toHaveLength(1);
    expect(gemeldet[0]).toMatchObject({ art: "tagebuch", titel: "Tagebuch Nr. 3: Meldung von HLF" });
  });
});

describe("Sitzung", () => {
  const ich = { geraetId: "x", name: "", funktion: "", fahrzeug: "", geraet: "iPhone · Safari" };

  it("Host: Gerät verbunden und getrennt", () => {
    const host = { rolle: "host", verbunden: [] as unknown[] } as unknown as Sitzung & { verbunden: unknown[] };
    const vorher = standLesen(host);
    host.verbunden = [{ anfrageId: "a", teilnehmer: { ...ich, name: "Meier", fahrzeug: "HLF" } }];
    const mitte = standLesen(host, vorher);
    expect(sitzungMeldungen(vorher, mitte)).toMatchObject([{ titel: "Gerät verbunden", text: "Meier (HLF)" }]);
    host.verbunden = [];
    expect(sitzungMeldungen(mitte, standLesen(host, mitte))).toMatchObject([{ titel: "Gerät getrennt" }]);
  });

  it("Gast: Verbindung verloren ist wichtig, Neuverbinden mit neuem Objekt heißt „Wieder verbunden“", () => {
    const gast = { rolle: "gast", status: "verbunden", meldung: null } as unknown as Sitzung & { status: string };
    const verbunden = standLesen(gast);
    gast.status = "getrennt";
    const getrennt = standLesen(gast, verbunden);
    expect(sitzungMeldungen(verbunden, getrennt)).toMatchObject([{ titel: "Verbindung zum Host verloren", wichtig: true }]);
    const neu = { rolle: "gast", status: "verbindet", meldung: null } as unknown as Sitzung & { status: string };
    const verbindet = standLesen(neu, getrennt);
    expect(sitzungMeldungen(getrennt, verbindet)).toEqual([]);
    neu.status = "verbunden";
    expect(sitzungMeldungen(verbindet, standLesen(neu, verbindet))).toMatchObject([{ titel: "Wieder verbunden" }]);
  });
});
