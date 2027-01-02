import type { ZodType } from "zod";
import type { LagekitDB } from "@/core/db/db";

/**
 * Werte, die für einen einzelnen Einsatz statt für das ganze Gerät gelten, z. B. die Richtwerte
 * des Hosts einer Sitzung oder aus einer Sicherung. Sie liegen in `einstellungen`; welche Tools
 * solche Werte haben, steht im Manifest (`einsatzWert`).
 */
const PRAEFIX = "einsatzwert.";
const schluessel = (einsatzId: string, toolId: string) => `${PRAEFIX}${einsatzId}.${toolId}`;

/** Gespeicherter Wert; `null`, wenn keiner vorhanden oder er ungültig ist. */
export async function einsatzWertLesen<T>(
  db: LagekitDB,
  einsatzId: string,
  toolId: string,
  schema: ZodType<T>,
): Promise<T | null> {
  const eintrag = await db.einstellungen.get(schluessel(einsatzId, toolId));
  const geprueft = schema.safeParse(eintrag?.wert);
  return geprueft.success ? geprueft.data : null;
}

/** Legt den Wert für einen Einsatz fest; `null` hebt ihn auf, dann gilt wieder der des Geräts. */
export async function einsatzWertSchreiben(db: LagekitDB, einsatzId: string, toolId: string, wert: unknown): Promise<void> {
  if (wert === null) await db.einstellungen.delete(schluessel(einsatzId, toolId));
  else await db.einstellungen.put({ schluessel: schluessel(einsatzId, toolId), wert });
}

export async function einsatzWerteLoeschen(db: LagekitDB, einsatzId: string): Promise<void> {
  await db.einstellungen.where("schluessel").startsWith(`${PRAEFIX}${einsatzId}.`).delete();
}
