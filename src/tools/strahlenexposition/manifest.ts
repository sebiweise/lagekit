import { Radiation } from "lucide-react";
import type { ToolManifest } from "@/tools/types";
import { formatDatumZeit } from "@/lib/zeit";
import {
  aufenthaltBeenden,
  laufendeAufenthalte,
  richtwerteFuerEinsatz,
  richtwerteSchema,
  TABELLE_AUFENTHALTE,
  TABELLE_PERSONEN,
} from "./repository";
import { aufenthaltSchema, personSchema } from "./schema";

export const strahlenexpositionManifest: ToolManifest = {
  id: "strahlenexposition",
  name: "Strahlenexposition",
  beschreibung:
    "Dosisüberwachung je Person: Aufenthalte mit Ortsdosisleistung, Gesamtdosis mit Ampel, Vorplanung und Dosisnachweis.",
  icon: Radiation,
  schemaVersion: 1,
  tabellen: {
    [TABELLE_PERSONEN]: personSchema,
    [TABELLE_AUFENTHALTE]: aufenthaltSchema,
  },
  abschluss: {
    offen: async (db, einsatzId) =>
      (await laufendeAufenthalte(db, einsatzId)).map(
        ({ person, aufenthalt }) => `${person.name}: im Bereich „${aufenthalt.ort}“ seit ${formatDatumZeit(aufenthalt.beginn)}`,
      ),
    beenden: async (db, einsatzId, jetzt) => {
      await aufenthaltBeenden(db, (await laufendeAufenthalte(db, einsatzId)).map((l) => l.person.id), jetzt);
    },
  },
  einsatzWert: {
    schema: richtwerteSchema,
    lesen: async (db, einsatzId) => (await richtwerteFuerEinsatz(db, einsatzId)).richtwerte,
  },
};
