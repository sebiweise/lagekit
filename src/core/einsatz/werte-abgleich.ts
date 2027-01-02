import { z } from "zod";
import type { LagekitDB } from "@/core/db/db";
import { toolRegistry } from "@/tools/registry";
import { einsatzWertSchreiben } from "./werte";

/** Werte der Tools für einen Einsatz nach Tool-Id, wie sie in Sitzung und Sicherung stehen. */
export const einsatzWerteSchema = z.record(z.string(), z.unknown());
export type EinsatzWerte = z.infer<typeof einsatzWerteSchema>;

/** Was auf diesem Gerät für den Einsatz gilt, auch wenn es nur die Geräteeinstellung ist. */
export async function einsatzWerteSammeln(db: LagekitDB, einsatzId: string): Promise<EinsatzWerte> {
  const werte: EinsatzWerte = {};
  for (const tool of toolRegistry) {
    if (tool.einsatzWert) werte[tool.id] = await tool.einsatzWert.lesen(db, einsatzId);
  }
  return werte;
}

/**
 * Übernimmt Werte eines anderen Geräts nur für diesen Einsatz; die Geräteeinstellung bleibt.
 * Unbekannte Tools (neuere Version) werden übersprungen, Ungültiges auch: Es gilt dann die eigene
 * Einstellung. Mit `nurAbweichende` wird nichts festgelegt, was hier ohnehin gilt.
 */
export async function einsatzWerteUebernehmen(
  db: LagekitDB,
  einsatzId: string,
  werte: EinsatzWerte,
  optionen: { nurAbweichende?: boolean } = {},
): Promise<void> {
  for (const tool of toolRegistry) {
    if (!tool.einsatzWert || !(tool.id in werte)) continue;
    const geprueft = tool.einsatzWert.schema.safeParse(werte[tool.id]);
    if (!geprueft.success) continue;
    if (optionen.nurAbweichende) {
      const hier = await tool.einsatzWert.lesen(db, einsatzId);
      if (JSON.stringify(hier) === JSON.stringify(geprueft.data)) continue;
    }
    await einsatzWertSchreiben(db, einsatzId, tool.id, geprueft.data);
  }
}
