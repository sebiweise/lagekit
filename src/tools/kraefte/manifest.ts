import { Truck } from "lucide-react";
import type { ToolManifest } from "@/tools/types";
import { TABELLE_EINHEITEN } from "./repository";
import { einheitSchema } from "./schema";

export const kraefteManifest: ToolManifest = {
  id: "kraefte",
  name: "Kräfteübersicht",
  beschreibung: "Fahrzeuge und Einheiten mit Stärke, Status, Abschnitt, Ankunft und Abrücken. Gesamtstärke und Stärkemeldung fürs Tagebuch.",
  icon: Truck,
  schemaVersion: 1,
  tabellen: { [TABELLE_EINHEITEN]: einheitSchema },
};
