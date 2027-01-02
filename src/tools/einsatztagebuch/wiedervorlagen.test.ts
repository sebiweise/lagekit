import { afterEach, describe, expect, it } from "vitest";
import { wiedervorlagenBeobachten } from "@/core/benachrichtigungen/quellen";
import type { BenachrichtigungEingabe } from "@/core/benachrichtigungen/verlauf";
import { LagekitDB } from "@/core/db/db";
import { einsatzAbschliessen, einsatzAnlegen, offeneVorgaenge } from "@/core/einsatz/repository";
import {
  offeneWiedervorlagen,
  wiedervorlageAnlegen,
  wiedervorlageBeenden,
  wiedervorlageErledigen,
  wiedervorlagen,
  wiedervorlageVerschieben,
} from "./repository";
import { faelligkeit, restText, wannLesen, wiedervorlageFormularSchema, WiedervorlagenAbgleich } from "./wiedervorlagen";

const jetzt = new Date(2026, 10, 14, 14, 0);
const spaeter = (minuten: number) => new Date(jetzt.getTime() + minuten * 60_000);

const offen: LagekitDB[] = [];
async function mitEinsatz() {
  const db = new LagekitDB(`test-${crypto.randomUUID()}`);
  offen.push(db);
  return { db, einsatz: await einsatzAnlegen(db, { stichwort: "ABC 2" }, jetzt) };
}
afterEach(async () => {
  await Promise.all(offen.splice(0).map((db) => db.delete()));
});

describe("Zeitangabe", () => {
  it("unterscheidet Minuten und Uhrzeit", () => {
    expect(wannLesen(" 30 ")).toEqual({ art: "minuten", minuten: 30 });
    for (const text of ["14:30", "14.30", "1430"]) {
      expect(wannLesen(text)).toEqual({ art: "uhrzeit", stunden: 14, minuten: 30 });
    }
    for (const text of ["", "0", "24:00", "12:60", "bald", "-5", "2560"]) expect(wannLesen(text)).toBeNull();
  });

  it("nimmt für eine vergangene Uhrzeit den nächsten Tag", () => {
    expect(faelligkeit(jetzt, { art: "uhrzeit", stunden: 14, minuten: 30 })).toEqual(new Date(2026, 10, 14, 14, 30));
    expect(faelligkeit(jetzt, { art: "uhrzeit", stunden: 0, minuten: 15 })).toEqual(new Date(2026, 10, 15, 0, 15));
  });

  it("wiederholt nur nach Minuten", () => {
    const werte = { text: "Trupp abfragen", wiederholen: true };
    expect(wiedervorlageFormularSchema.safeParse({ ...werte, wann: "10" }).success).toBe(true);
    expect(wiedervorlageFormularSchema.safeParse({ ...werte, wann: "14:30" }).success).toBe(false);
  });

  it("beschreibt die Restzeit", () => {
    const w = { faelligAm: spaeter(12).toISOString() };
    expect(restText(w, jetzt)).toBe("in 12 min");
    expect(restText(w, spaeter(12))).toBe("jetzt fällig");
    expect(restText(w, spaeter(15))).toBe("seit 3 min fällig");
  });
});

describe("Wiedervorlagen speichern", () => {
  it("erledigt einmalige und startet wiederkehrende neu", async () => {
    const { db, einsatz } = await mitEinsatz();
    const basis = { einsatzId: einsatz.id, wann: { art: "minuten", minuten: 10 } as const };
    const einmal = await wiedervorlageAnlegen(db, { ...basis, text: "Lagemeldung" }, jetzt);
    const immer = await wiedervorlageAnlegen(db, { ...basis, text: "Trupp abfragen", wiederholen: true }, jetzt);

    await wiedervorlageErledigen(db, einmal.id, spaeter(11));
    await wiedervorlageErledigen(db, immer.id, spaeter(11));
    const rest = await offeneWiedervorlagen(db, einsatz.id);
    expect(rest).toMatchObject([{ id: immer.id, faelligAm: spaeter(21).toISOString() }]);

    await wiedervorlageBeenden(db, immer.id, spaeter(12));
    expect(await offeneWiedervorlagen(db, einsatz.id)).toEqual([]);
    // Erledigtes bleibt erledigt, auch wenn ein zweites Gerät noch verschiebt.
    await wiedervorlageVerschieben(db, einmal.id, spaeter(13));
    expect((await wiedervorlagen(db).get(einmal.id))?.erledigtAm).toBe(spaeter(11).toISOString());
  });

  it("verschiebt ab jetzt, vor der Fälligkeit ab dem Termin", async () => {
    const { db, einsatz } = await mitEinsatz();
    const w = await wiedervorlageAnlegen(db, { einsatzId: einsatz.id, text: "x", wann: { art: "minuten", minuten: 10 } }, jetzt);
    await wiedervorlageVerschieben(db, w.id, spaeter(2));
    expect((await wiedervorlagen(db).get(w.id))?.faelligAm).toBe(spaeter(15).toISOString());
    await wiedervorlageVerschieben(db, w.id, spaeter(20));
    expect((await wiedervorlagen(db).get(w.id))?.faelligAm).toBe(spaeter(25).toISOString());
  });

  it("endet mit dem Einsatz und wird vorher genannt", async () => {
    const { db, einsatz } = await mitEinsatz();
    await wiedervorlageAnlegen(db, { einsatzId: einsatz.id, text: "Lagemeldung", wann: { art: "minuten", minuten: 30 } }, jetzt);
    expect(await offeneVorgaenge(db, einsatz.id)).toEqual([expect.stringContaining("Wiedervorlage: Lagemeldung (")]);
    await einsatzAbschliessen(db, einsatz.id, spaeter(5));
    expect(await offeneVorgaenge(db, einsatz.id)).toEqual([]);
  });
});

describe("Erinnern", () => {
  it("erinnert einmal je Fälligkeit und fasst nach 5 Minuten nach, auch über ein Neuladen", async () => {
    const { db, einsatz } = await mitEinsatz();
    const w = await wiedervorlageAnlegen(db, { einsatzId: einsatz.id, text: "x", wann: { art: "minuten", minuten: 10 } }, jetzt);
    const abgleich = new WiedervorlagenAbgleich();
    expect(abgleich.faellige([w], spaeter(9))).toEqual([]);
    expect(abgleich.faellige([w], spaeter(10))).toEqual([w]);
    const nachNeuladen = WiedervorlagenAbgleich.ausText(abgleich.alsText());
    expect(nachNeuladen.faellige([w], spaeter(14))).toEqual([]);
    expect(nachNeuladen.faellige([w], spaeter(15))).toEqual([w]);
    const verschoben = { ...w, faelligAm: spaeter(20).toISOString() };
    expect(nachNeuladen.erledigte([w], spaeter(16))).toEqual([]);
    expect(nachNeuladen.erledigte([verschoben], spaeter(16))).toEqual([w.id]);
    expect(nachNeuladen.erledigte([verschoben], spaeter(16))).toEqual([]);
    expect(nachNeuladen.faellige([verschoben], spaeter(16))).toEqual([]);
    expect(nachNeuladen.faellige([verschoben], spaeter(20))).toEqual([verschoben]);
  });

  it("meldet fällige Wiedervorlagen nur im laufenden Einsatz", async () => {
    const { db, einsatz } = await mitEinsatz();
    const gemeldet: BenachrichtigungEingabe[] = [];
    const stopp = wiedervorlagenBeobachten(db, (m) => gemeldet.push(m));
    const neu = (text: string) =>
      wiedervorlageAnlegen(db, { einsatzId: einsatz.id, text, wann: { art: "minuten", minuten: 1 } }, new Date(Date.now() - 60_000));
    await neu("Lagemeldung");
    await expect.poll(() => gemeldet.length).toBe(1);
    expect(gemeldet[0]).toMatchObject({ art: "wiedervorlage", titel: "Lagemeldung", wichtig: true });
    await einsatzAbschliessen(db, einsatz.id);
    await neu("danach");
    await new Promise((r) => setTimeout(r, 50));
    expect(gemeldet).toHaveLength(1);
    stopp();
  });
});
