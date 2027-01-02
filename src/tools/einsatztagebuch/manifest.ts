import { NotebookPen } from "lucide-react";
import type { ToolManifest } from "@/tools/types";
import { naechsteNummer } from "./logic";
import {
  eintraege,
  offeneWiedervorlagen,
  TABELLE_EINTRAEGE,
  TABELLE_WIEDERVORLAGEN,
  wiedervorlageBeenden,
} from "./repository";
import { eintragSchema, type Eintrag } from "./schema";
import { terminText, wiedervorlageSchema } from "./wiedervorlagen";

export const einsatztagebuchManifest: ToolManifest = {
  id: "einsatztagebuch",
  name: "Einsatztagebuch",
  beschreibung:
    "Fortlaufendes Tagebuch mit Schnellerfassung per Enter, Korrektur als neuer Eintrag, Wiedervorlagen, Filter, Suche und Druckfassung.",
  icon: NotebookPen,
  schemaVersion: 2,
  tabellen: {
    [TABELLE_EINTRAEGE]: eintragSchema,
    [TABELLE_WIEDERVORLAGEN]: wiedervorlageSchema,
  },
  // Einträge werden nie geändert oder gelöscht; eine Korrektur ist ein neuer Eintrag.
  unveraenderlich: [TABELLE_EINTRAEGE],
  abschluss: {
    offen: async (db, einsatzId) =>
      (await offeneWiedervorlagen(db, einsatzId)).map((w) => `Wiedervorlage: ${w.text} (${terminText(w, new Date())})`),
    beenden: async (db, einsatzId, jetzt) => {
      for (const w of await offeneWiedervorlagen(db, einsatzId)) await wiedervorlageBeenden(db, w.id, jetzt);
    },
  },
  abgleich: {
    // Zwei Geräte können offline dieselbe Nummer vergeben; der Host vergibt dann die nächste freie.
    [TABELLE_EINTRAEGE]: async (db, zeile) => {
      const eintrag = zeile as Eintrag;
      const vorhandene = await eintraege(db).where("einsatzId").equals(eintrag.einsatzId).toArray();
      const gleich = vorhandene.find((e) => e.id === eintrag.id);
      if (gleich) return { ...eintrag, nr: gleich.nr };
      if (!vorhandene.some((e) => e.nr === eintrag.nr)) return eintrag;
      return { ...eintrag, nr: naechsteNummer(vorhandene) };
    },
  },
};
