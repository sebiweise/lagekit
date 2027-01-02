/**
 * Rechenlogik der Dosisüberwachung. Reine Funktionen ohne UI und ohne Datenbank,
 * damit sie vollständig getestet und fachlich geprüft werden können.
 *
 * Grundformel bei konstanter Ortsdosisleistung (ODL):
 *   D = Ḣ · t            Dosis = Ortsdosisleistung × Aufenthaltsdauer
 *   D_gesamt = Σ Ḣᵢ · tᵢ
 *   D_maßgeblich = Σ max(Ḣᵢ · tᵢ, Dosimeterᵢ)
 *   t_max = (D_Richtwert − D_maßgeblich) / Ḣ
 *
 * Intern wird immer in mSv und Stunden gerechnet.
 */
import type { Aufenthalt, OdlEinheit, Person } from "./schema";

const MS_PRO_STUNDE = 3_600_000;

/** Ab diesem Anteil am Richtwert zeigt die Ampel Gelb. */
export const WARN_ANTEIL = 0.8;

export type Ampel = "gruen" | "gelb" | "rot";

/** Rechnet eine ODL in mSv/h um. */
export function odlInMsvProStunde(odl: number, einheit: OdlEinheit): number {
  switch (einheit) {
    case "µSv/h":
      return odl / 1000;
    case "mSv/h":
      return odl;
    case "Sv/h":
      return odl * 1000;
  }
}

/** Dauer zwischen zwei Zeitpunkten in Stunden; nie negativ. */
export function dauerStunden(beginn: string | Date, ende: string | Date): number {
  const ms = new Date(ende).getTime() - new Date(beginn).getTime();
  return Math.max(0, ms / MS_PRO_STUNDE);
}

export interface Dosisberechnung {
  /** ODL in mSv/h */
  odlMsvH: number;
  /** Dauer in Stunden */
  dauerH: number;
  /** Dosis in mSv */
  dosisMsv: number;
  /** true, wenn der Aufenthalt noch läuft und bis `jetzt` gerechnet wurde */
  laufend: boolean;
}

/** Dosis eines Aufenthalts; laufende Aufenthalte werden bis `jetzt` gerechnet. */
export function aufenthaltDosis(
  aufenthalt: Pick<Aufenthalt, "beginn" | "ende" | "odl" | "odlEinheit">,
  jetzt: Date,
): Dosisberechnung {
  const laufend = aufenthalt.ende === null;
  const odlMsvH = odlInMsvProStunde(aufenthalt.odl, aufenthalt.odlEinheit);
  const dauerH = dauerStunden(aufenthalt.beginn, aufenthalt.ende ?? jetzt);
  return { odlMsvH, dauerH, dosisMsv: odlMsvH * dauerH, laufend };
}

/** Gesamtdosis über alle Aufenthalte in mSv. */
export function gesamtdosis(aufenthalte: Aufenthalt[], jetzt: Date): number {
  return aufenthalte.reduce((summe, a) => summe + aufenthaltDosis(a, jetzt).dosisMsv, 0);
}

/** Summe der abgelesenen Dosimeterwerte; `null`, wenn kein Wert erfasst ist. */
export function dosimeterSumme(aufenthalte: Aufenthalt[]): number | null {
  const werte = aufenthalte.map((a) => a.dosimeterMsv).filter((w): w is number => w !== null);
  return werte.length === 0 ? null : werte.reduce((a, b) => a + b, 0);
}

/**
 * Maßgebliche Dosis in mSv, für Ampel, Restdosis und Vorplanung: je Aufenthalt zählt der
 * höhere Wert aus Berechnung und Dosimeter, erst danach wird summiert. Die beiden Summen
 * zu vergleichen wäre falsch, weil Dosimeterwerte für einzelne Aufenthalte fehlen können.
 */
export function massgeblicheDosis(aufenthalte: Aufenthalt[], jetzt: Date): number {
  return aufenthalte.reduce((summe, a) => summe + Math.max(aufenthaltDosis(a, jetzt).dosisMsv, a.dosimeterMsv ?? 0), 0);
}

export interface Jahressumme {
  jahr: number;
  /** Maßgebliche Dosis im Kalenderjahr über alle Einsätze, in mSv. */
  gesamtMsv: number;
  /** Davon aus anderen Einsätzen. */
  andereMsv: number;
  /** Andere Einsätze mit Aufenthalten in diesem Jahr. */
  andereEinsaetze: string[];
}

const gleicherName = (name: string) => name.trim().replace(/\s+/g, " ").toLocaleLowerCase("de");

/**
 * Maßgebliche Dosis einer Person im Kalenderjahr (Ortszeit, nach Beginn des Aufenthalts) über alle
 * Einsätze, die auf dem Gerät gespeichert sind. Personen gibt es nur je Einsatz; über Einsätze hinweg
 * gehört zusammen, was denselben Namen trägt. Gleichnamige im selben Einsatz sind verschiedene Personen.
 */
export function jahressumme(
  person: Person,
  jahr: number,
  personen: readonly Person[],
  aufenthalte: readonly Aufenthalt[],
  jetzt: Date,
): Jahressumme {
  const name = gleicherName(person.name);
  const andereIds = new Set(
    personen.filter((p) => p.einsatzId !== person.einsatzId && gleicherName(p.name) === name).map((p) => p.id),
  );
  const imJahr = aufenthalte.filter((a) => new Date(a.beginn).getFullYear() === jahr);
  const andere = imJahr.filter((a) => andereIds.has(a.personId));
  const andereMsv = massgeblicheDosis(andere, jetzt);
  return {
    jahr,
    gesamtMsv: andereMsv + massgeblicheDosis(imJahr.filter((a) => a.personId === person.id), jetzt),
    andereMsv,
    andereEinsaetze: [...new Set(andere.map((a) => a.einsatzId))],
  };
}

/**
 * Aufenthalte, die sich zeitlich mit einem anderen derselben Person überschneiden, in der
 * Reihenfolge ihres Beginns. Die Zeit zählt dort doppelt; meist ist ein Nachtrag falsch.
 * Erwartet die Aufenthalte einer Person. Laufende Aufenthalte reichen bis `jetzt`.
 */
export function ueberschneidungen(aufenthalte: Aufenthalt[], jetzt: Date): Aufenthalt[] {
  const spannen = aufenthalte
    .map((a) => ({ a, von: new Date(a.beginn).getTime(), bis: a.ende ? new Date(a.ende).getTime() : jetzt.getTime() }))
    .sort((x, y) => x.von - y.von);
  return spannen.filter((x) => spannen.some((y) => y !== x && x.von < y.bis && y.von < x.bis)).map((x) => x.a);
}

/**
 * Ampel gegen einen Richtwert: Rot ab Erreichen des Richtwerts,
 * Gelb ab `WARN_ANTEIL` des Richtwerts, sonst Grün.
 * Erwartet die maßgebliche Dosis (`massgeblicheDosis`).
 */
export function ampel(massgeblichMsv: number, richtwertMsv: number): Ampel {
  if (massgeblichMsv >= richtwertMsv) return "rot";
  if (massgeblichMsv >= richtwertMsv * WARN_ANTEIL) return "gelb";
  return "gruen";
}

/** Noch verfügbare Dosis bis zum Richtwert in mSv; nie negativ. */
export function restdosis(dosisMsv: number, richtwertMsv: number): number {
  return Math.max(0, richtwertMsv - dosisMsv);
}

/**
 * Wie lange darf man bei gegebener ODL noch bleiben, bis der Richtwert erreicht ist?
 * Ergebnis in Stunden; `Infinity` bei ODL 0.
 */
export function maxAufenthaltStunden(restdosisMsv: number, odlMsvH: number): number {
  if (restdosisMsv <= 0) return 0;
  if (odlMsvH <= 0) return Number.POSITIVE_INFINITY;
  return restdosisMsv / odlMsvH;
}

/** Zeitpunkt, zu dem der Richtwert bei gleichbleibender ODL erreicht wird. */
export function richtwertErreichtUm(jetzt: Date, restdosisMsv: number, odlMsvH: number): Date | null {
  const stunden = maxAufenthaltStunden(restdosisMsv, odlMsvH);
  if (!Number.isFinite(stunden)) return null;
  return new Date(jetzt.getTime() + stunden * MS_PRO_STUNDE);
}

// ---------- Darstellung ----------

const zahl = (wert: number, stellen: number) =>
  wert.toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen });

/** Dosis in mSv mit drei Nachkommastellen (1 µSv Auflösung). */
export function formatDosis(mSv: number): string {
  return `${zahl(mSv, 3)} mSv`;
}

export function formatOdl(odl: number, einheit: OdlEinheit): string {
  return `${odl.toLocaleString("de-DE", { maximumFractionDigits: 3 })} ${einheit}`;
}

export function formatStunden(h: number): string {
  return `${zahl(h, 2)} h`;
}

/**
 * Rechenweg zum Nachprüfen, z. B. `D = 0,250 mSv/h × 1,5000 h = 0,375 mSv`.
 * Die Dauer hat vier Nachkommastellen (≈ 0,4 s), damit die Rechnung von Hand
 * auf das angezeigte Ergebnis führt.
 */
export function rechenweg(b: Dosisberechnung): string {
  return `D = ${zahl(b.odlMsvH, 3)} mSv/h × ${zahl(b.dauerH, 4)} h = ${formatDosis(b.dosisMsv)}`;
}

/** Rechenweg der Vorplanung, z. B. `t = (100 mSv − 2,000 mSv) / 5,000 mSv/h = 19,60 h`. */
export function rechenwegVorplanung(richtwertMsv: number, bisherMsv: number, odlMsvH: number): string {
  const t = maxAufenthaltStunden(restdosis(bisherMsv, richtwertMsv), odlMsvH);
  const ergebnis = Number.isFinite(t) ? formatStunden(t) : "unbegrenzt";
  return `t = (${zahl(richtwertMsv, 3)} mSv − ${zahl(bisherMsv, 3)} mSv) / ${zahl(odlMsvH, 3)} mSv/h = ${ergebnis}`;
}
