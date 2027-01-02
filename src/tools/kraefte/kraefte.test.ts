import { afterEach, describe, expect, it } from "vitest";
import { LagekitDB } from "@/core/db/db";
import { einsatzAnlegen } from "@/core/einsatz/repository";
import { berichtHtml } from "@/core/export/bericht";
import { berichtPdf } from "@/core/export/bericht-pdf";
import { einsatzDatenLaden, einsatzSicherung, kurzbericht, paketInhalt } from "@/core/export/einsatz-paket";
import { importieren } from "@/core/export/json";
import { kraefteCsv } from "./export";
import { aufteilen, berichtText, formatStaerke, nachAbschnitt, staerkeLesen, staerkemeldung, summe } from "./logic";
import { einheitAendern, einheitAnlegen, einheiten, einheitenDesEinsatzes, statusSetzen } from "./repository";
import { einheitBearbeitenSchema } from "./schema";

const jetzt = new Date(2026, 10, 14, 14, 0);
const spaeter = (minuten: number) => new Date(jetzt.getTime() + minuten * 60_000);

const offen: LagekitDB[] = [];
function testDb() {
  const db = new LagekitDB(`test-${crypto.randomUUID()}`);
  offen.push(db);
  return db;
}
afterEach(async () => {
  await Promise.all(offen.splice(0).map((db) => db.delete()));
});

async function beispiel() {
  const db = testDb();
  const einsatz = await einsatzAnlegen(db, { stichwort: "ABC 2" }, jetzt);
  const neu = (rufname: string, staerke: string, status: "einsatz" | "anfahrt" | "bereitstellung", abschnitt = "") =>
    einheitAnlegen(db, { einsatzId: einsatz.id, rufname, staerke: staerkeLesen(staerke)!, status, abschnitt }, jetzt);
  const hlf = await neu("Nord 1/46-1", "0/1/8", "einsatz", "Nord");
  const elw = await neu("Nord 1/11-1", "1/1/1", "bereitstellung");
  const gw = await neu("Süd <GW>", "0/1/5", "anfahrt", "Nord");
  return { db, einsatz, hlf, elw, gw };
}

describe("Stärke", () => {
  it("liest die üblichen Schreibweisen und prüft die Gesamtzahl", () => {
    const gruppe = { fuehrer: 0, unterfuehrer: 1, mannschaft: 8 };
    for (const text of ["0/1/8", "0/1/8/9", " 0 / 1 / 8 ", "0 1 8", "0,1,8", "0-1-8-9"]) expect(staerkeLesen(text)).toEqual(gruppe);
    for (const text of ["", "9", "1/8", "0/1/8/10", "0/0/0", "0/1/x", "0//1/8", "0/1/8/9/9"]) expect(staerkeLesen(text)).toBeNull();
    expect(formatStaerke(gruppe)).toBe("0/1/8/9");
  });
});

describe("Kräfte", () => {
  it("zählt nur Einheiten vor Ort und gruppiert nach Abschnitt", async () => {
    const { db, einsatz } = await beispiel();
    const liste = await einheitenDesEinsatzes(db, einsatz.id);
    const { vorOrt, anfahrt } = aufteilen(liste);
    expect(formatStaerke(summe(vorOrt))).toBe("1/2/9/12");
    expect(formatStaerke(summe(anfahrt))).toBe("0/1/5/6");
    expect(nachAbschnitt(liste).map((a) => [a.name, a.einheiten.length, formatStaerke(a.vorOrt)])).toEqual([
      ["Nord", 2, "0/1/8/9"],
      ["", 1, "1/1/1/3"],
    ]);
    expect(staerkemeldung(liste)).toBe(
      "Stärkemeldung: vor Ort 1/2/9/12 (2 Einheiten); Nord 0/1/8/9, ohne Abschnitt 1/1/1/3; in Anfahrt 0/1/5/6 (1 Einheit).",
    );
  });

  it("setzt Ankunft und Abrücken mit dem Status", async () => {
    const { db, hlf, gw } = await beispiel();
    const lesen = (id: string) => einheiten(db).get(id);
    await statusSetzen(db, gw.id, "einsatz", spaeter(10));
    await statusSetzen(db, gw.id, "ruhe", spaeter(60));
    expect(await lesen(gw.id)).toMatchObject({ angekommenAm: spaeter(10).toISOString(), abgeruecktAm: null });
    await statusSetzen(db, gw.id, "abgerueckt", spaeter(90));
    // Derselbe Status noch einmal (zweites Gerät) verschiebt die Zeit nicht.
    await statusSetzen(db, gw.id, "abgerueckt", spaeter(95));
    expect(await lesen(gw.id)).toMatchObject({ angekommenAm: spaeter(10).toISOString(), abgeruecktAm: spaeter(90).toISOString() });
    // Uhr dieses Geräts geht nach: Abrücken liegt nie vor der Ankunft.
    await statusSetzen(db, hlf.id, "abgerueckt", spaeter(-5));
    expect((await lesen(hlf.id))?.abgeruecktAm).toBe(jetzt.toISOString());
    await statusSetzen(db, hlf.id, "einsatz", spaeter(5));
    expect(await lesen(hlf.id)).toMatchObject({ angekommenAm: jetzt.toISOString(), abgeruecktAm: null });
  });

  it("zählt im Bericht alle eingesetzten Kräfte, aber keine, die auf der Anfahrt umgedreht ist", async () => {
    const { db, einsatz, hlf, gw } = await beispiel();
    await statusSetzen(db, hlf.id, "abgerueckt", spaeter(30));
    await statusSetzen(db, gw.id, "abgerueckt", spaeter(5));
    expect(berichtText(await einheitenDesEinsatzes(db, einsatz.id))).toBe(
      "Eingesetzt insgesamt 1/2/9/12 (2 Einheiten), davon noch vor Ort 1/1/1/3 (1 Einheit).",
    );
  });

  it("lehnt ein Abrücken vor der Ankunft ab", async () => {
    const { db, hlf } = await beispiel();
    await statusSetzen(db, hlf.id, "abgerueckt", spaeter(30));
    await expect(einheitAendern(db, hlf.id, { abgeruecktAm: spaeter(-1).toISOString() })).rejects.toThrow();
    const ergebnis = einheitBearbeitenSchema((await einheiten(db).get(hlf.id))!).safeParse({
      rufname: "x", staerke: "0/1/8", abschnitt: "", bemerkung: "", angekommenAm: "2026-11-14T14:00", abgeruecktAm: "2026-11-14T13:00",
    });
    expect(ergebnis.error?.issues[0].path).toEqual(["abgeruecktAm"]);
  });

  it("steht in Bericht, PDF, Mailtext, CSV und Sicherung", async () => {
    const { db, einsatz } = await beispiel();
    const daten = (await einsatzDatenLaden(db, einsatz.id))!;
    const html = berichtHtml(daten, { jetzt });
    expect(html).toContain("Kräfte (3)");
    expect(html).toContain("Süd &lt;GW&gt;");
    expect(kurzbericht(daten, jetzt)).toContain("Kräfte: Eingesetzt insgesamt 1/2/9/12");
    expect((await berichtPdf(daten, { jetzt })).length).toBeGreaterThan(1000);
    expect(kraefteCsv(daten.einheiten)).toContain("Nord 1/46-1;Nord;0;1;8;9;Im Einsatz;14.11.2026 14:00:00;;");
    const sicherung = await einsatzSicherung(db, einsatz.id, jetzt);
    expect(paketInhalt(daten, sicherung, [], jetzt).map((e) => e.pfad)).toContain("kraefte.csv");
    const ziel = testDb();
    await importieren(ziel, sicherung);
    expect(await einheitenDesEinsatzes(ziel, einsatz.id)).toHaveLength(3);
  });
});
