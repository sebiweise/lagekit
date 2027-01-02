import { z } from "zod";

/** Große Nachrichten gehen in Teilen über den Datenkanal; so viele Zeichen hat ein Teil höchstens. */
export const TEIL_GROESSE = 16_000;
/** 64 Mio. Zeichen je Nachricht: weit über jedem Einsatz, aber nicht unbegrenzt. */
const MAX_TEILE = 4_000;
/** Ein Gerät sendet Nachrichten nacheinander; mehr als ein paar angefangene sind ein Fehler. */
const MAX_ANGEFANGEN = 8;

const teilSchema = z
  .object({
    teil: z.string().min(1).max(64),
    i: z.number().int().min(0),
    n: z.number().int().min(1).max(MAX_TEILE),
    d: z.string().max(TEIL_GROESSE),
  })
  .refine((t) => t.i < t.n);
export type Teil = z.infer<typeof teilSchema>;

/** Setzt Nachrichten aus ihren Teilen zusammen und verwirft, was nicht zusammenpasst. */
export class Teilsammler {
  private angefangen = new Map<string, { n: number; teile: Map<number, string> }>();

  /** Nimmt einen Teil auf; liefert den ganzen Text, sobald alle Teile da sind, sonst `null`. */
  annehmen(roh: unknown): string | null {
    const geprueft = teilSchema.safeParse(roh);
    if (!geprueft.success) return null;
    const { teil, i, n, d } = geprueft.data;
    let nachricht = this.angefangen.get(teil);
    if (!nachricht) {
      if (this.angefangen.size >= MAX_ANGEFANGEN) {
        // Die älteste weicht: Sie kommt nicht mehr vollständig an.
        this.angefangen.delete(this.angefangen.keys().next().value!);
      }
      nachricht = { n, teile: new Map() };
      this.angefangen.set(teil, nachricht);
    }
    if (nachricht.n !== n) return null;
    nachricht.teile.set(i, d);
    if (nachricht.teile.size < n) return null;
    this.angefangen.delete(teil);
    return Array.from({ length: n }, (_, k) => nachricht.teile.get(k)).join("");
  }
}
